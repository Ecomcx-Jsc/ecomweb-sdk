# Làm plugin dùng được với AI

## 1. Vì sao
AI trong CMS đi qua **một cổng chung** (middleware của core): danh tính → lọc quyền → kiểm schema → giới hạn lượt → chạy → lọc đầu ra → nhật ký.
**Không khai gì cũng dùng được** (CMS ≥ 1.59): AI tự thấy các chức năng (endpoint) của plugin **có khai quyền**, xem theo đúng quyền người hỏi, còn thêm / sửa / xoá / gửi thì người bấm đồng ý mới chạy. Chức năng không khai quyền: AI không thấy. Khai thêm `ai.data` / việc riêng (mục 2, 3) khi muốn AI dịch hoặc hiểu rõ từng trường.

## Chức năng thường: quyền, giấu khỏi AI, menu

Cần CMS ≥ 1.60.0 cho `RequireAnyCapability`, `.NoAi()` và menu nhiều quyền — ghi `"requires": { "cms": ">=1.60.0" }`. CMS cũ hơn từ chối gói (không chạy sai lặng lẽ). Ví dụ chạy được, dán nguyên vào `plugin.cs`:

```csharp
using Cms.Plugin.Sdk;
using Cms.Plugin.Sdk.Registry;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

public sealed class Plugin : CmsPlugin
{
    public override void Register(IPluginContext ctx)
    {
        // Menu: có MỘT trong hai quyền là thấy
        ctx.Admin.AddMenu(new AdminMenuItem("bookings", "Lịch hẹn", "/bookings") { AnyCapability = ["manage_options", "moderate_comments"] });
        ctx.Endpoints.Map(r =>
        {
            // Có một trong hai quyền là gọi được, AI theo đúng luật đó. RequireCapability gọi nhiều lần vẫn là phải có ĐỦ.
            r.MapGet("/bookings", () => Results.Ok(new { items = Array.Empty<object>() }))
                .RequireAnyCapability("manage_options", "moderate_comments").WithSummary("List bookings");
            // Giấu khỏi AI: người dùng gọi như thường, tài liệu API vẫn hiện
            r.MapDelete("/bookings/{id:long}", (long id) => Results.NoContent())
                .RequireCapability("manage_options").NoAi();
        });
    }
}
```

Trong `plugin.json`, `capability` của menu nhận chuỗi (như cũ) hoặc mảng "có một là đủ":

```json
{
  "requires": { "cms": ">=1.60.0" },
  "menus": [{ "id": "bookings", "title": "Lịch hẹn", "path": "/bookings", "capability": ["manage_options", "moderate_comments"] }]
}
```

`create-ecomweb check` in thêm lời nhắc theo tên chức năng (chưa khai quyền, chưa có mô tả, dữ liệu tự do), đọc từ bản plugin đang cài và đang bật trên CMS đó. Chỉ nhắc, không chặn.

## Tên trường trên thẻ duyệt

AI đề xuất sửa dữ liệu của plugin thì người dùng thấy thẻ trước/sau. CMS lấy tên trường theo thứ tự (CMS ≥ 1.60.0):

1. `"label"` trong `ai.data`: `"max_uses": { "role": "config", "label": "Số lượt dùng tối đa" }` (nhận cả `%khoá%` trong tệp dịch).
2. `[Display(Name = "…")]`, hoặc `[Description("…")]` ngắn tối đa 60 ký tự, trên thuộc tính C# của thân yêu cầu.
3. Khoá `field.<tên trường>` trong tệp dịch của plugin, vd `"field.maxUses": "Số lượt dùng tối đa"`.

Không khai gì thì CMS chỉ tách chữ ("maxUses" thành "Max uses"), nên hãy khai ít nhất cách 3 cho mỗi ngôn ngữ.

## 2. Khai role
Role cho AI biết nên làm gì với một chuỗi:

| role | AI làm gì |
|---|---|
| `text` / `label` | dịch |
| `url` | giữ (link nội bộ đổi sang bản dịch) |
| `media` | giữ file, dịch alt |
| `code` / `config` | giữ nguyên |
| `secret` | **không bao giờ** đưa cho AI |

Trường không khai role bị coi là `config` và báo "chưa khai".

**Thuộc tính khối** và **cột dữ liệu**: chuỗi hiện cho người xem bắt buộc có `role` (`validate` báo đỏ nếu thiếu; thuộc tính nội bộ ghi `"visible": false`).

```json
{
  "blocks": [{ "name": "hero", "attributes": {
    "heading": { "type": "text", "role": "label" },
    "link": { "type": "text", "role": "url" },
    "internalNote": { "type": "text", "visible": false }
  } }],
  "collections": { "notes": { "fields": [
    { "key": "title", "type": "text", "public": true, "role": "label" },
    { "key": "body", "type": "textarea", "public": true, "role": "text" }
  ] } }
}
```

**`ai.data`** — loại dữ liệu để core tự sinh việc đọc / tìm. `read` chưa khai = không ai đọc được. `fields` lồng được.

```json
{
  "ai": {
    "aiContract": 1,
    "summary": "Ghi chú nội bộ",
    "data": {
      "note": {
        "label": "Ghi chú",
        "perLocale": true,
        "read": "notes.view",
        "write": "notes.edit",
        "fields": {
          "title": "label",
          "body": "text",
          "pin": "secret",
          "items": { "role": "text", "fields": { "title": "label" } }
        }
      }
    }
  }
}
```

**`ai.bindings`** — quyền cần có để AI dùng một nguồn dữ liệu đăng ký bằng `registerBindingSource`: `"bindings": { "cost": "notes.cost.view" }` (tên nguồn bỏ tiền tố slug). Không khai = AI dùng được như người đang mở trình soạn, nên nguồn có dữ liệu nhạy cảm **phải** khai.

**Trong trình soạn bài, không cần khai gì thêm**: khối (`registerBlock`), ô thêm vào khối có sẵn (`registerBlockPanel`), mục menu khối (`registerBlockAction`), hiệu ứng (`registerAnimation`), mẫu (`registerPattern`) và nguồn dữ liệu tự có mặt với AI. Đặt `label` rõ nghĩa: AI hiểu và gọi ô bằng đúng nhãn người dùng nhìn thấy.

**Lên phiên bản**: core giữ chạy mọi `aiContract` cũ còn hỗ trợ; plugin khai `1` không phải sửa khi core có số mới.

## 3. Việc riêng (C#)
Việc riêng **không** liệt kê trong `plugin.json` — đăng ký DI bằng code. `risk`: `Read` chỉ đọc · `Write` chỉ **đề xuất** bộ thay đổi chờ duyệt · `Money` AI chỉ dẫn tới màn hình · `Destructive` xoá (vào thùng rác). Người hỏi thiếu một quyền trong `Capabilities` thì AI không thấy việc.

```csharp
public sealed class RetitleNote : IAiAction
{
    public string Id => "notes.retitle";
    public string Description => "Đề xuất đổi tiêu đề ghi chú";
    public JsonObject InputSchema => JsonNode.Parse("""{"type":"object","properties":{"id":{"type":"integer"},"title":{"type":"string","maxLength":200}},"required":["id","title"]}""")!.AsObject();
    public JsonObject OutputSchema => JsonNode.Parse("""{"type":"object","properties":{}}""")!.AsObject();
    public AiRisk Risk => AiRisk.Write;
    public IReadOnlyList<string> Capabilities => ["notes.edit"];

    public Task<AiActionResult> RunAsync(AiActionCall call, CancellationToken ct)
    {
        // Không ghi ở đây: chỉ trả bộ thay đổi. call.User là người hỏi thật (core lấy từ phiên).
        var id = call.Input["id"]!.GetValue<long>().ToString();
        var item = new AiChangeItem("notes/title", id, null, JsonValue.Create(call.Input["title"]!.GetValue<string>()));
        return Task.FromResult(new AiActionResult(Changes: [item]));
    }
}
```

Mỗi `Kind` của việc `Write` cần một `IAiChangeKind` (tiền tố slug bắt buộc). Bấm Áp dụng → `ApplyAsync`; hoàn tác → `RevertAsync`; cả hai nhận người **đang bấm** và phải kiểm quyền. `ApplyAsync` trả giá trị cũ thật sự bị thay. Hoàn tác phải đưa dữ liệu về **y như cũ**.

```csharp
public sealed class NoteTitleKind(INoteStore store) : IAiChangeKind
{
    public string Kind => "notes/title";
    public bool Permits(AiChangeItem item, ICurrentUser user) => user.Can("notes.edit");
    public JsonNode Validate(string target, JsonNode? after) =>
        after is JsonValue v && v.TryGetValue<string>(out var s) && s.Length is > 0 and <= 200 ? after : throw new AiChangeRejectedException("title");
    public async Task<(JsonNode Before, string Label)> ReadAsync(string target, JsonNode after, ICurrentUser user, CancellationToken ct) =>
        (JsonValue.Create(await store.GetTitleAsync(target, ct))!, "Tiêu đề ghi chú");
    public async Task<JsonNode> ApplyAsync(AiChangeItem item, ICurrentUser user, CancellationToken ct)
    {
        if (!Permits(item, user)) throw new AiChangeForbiddenException();
        var old = await store.GetTitleAsync(item.Target, ct);
        await store.SetTitleAsync(item.Target, item.After!.GetValue<string>(), ct);
        return JsonValue.Create(old)!;
    }
    public async Task RevertAsync(AiChangeItem item, ICurrentUser user, CancellationToken ct)
    {
        if (!Permits(item, user)) throw new AiChangeForbiddenException();
        await store.SetTitleAsync(item.Target, item.Before!.GetValue<string>(), ct);
    }
}
```
(`INoteStore` là kho của plugin bạn — không thuộc SDK.) Dữ liệu đổi sau lúc AI đề xuất → ném `AiChangeConflictException` (409), không ghi đè. Xoá vĩnh viễn: `Permanent => true` bị sổ từ chối cho việc `Destructive`.

## 4. Gợi ý đúng lúc trong trình soạn bài
Đăng ký một việc `Read` có `Id` kết thúc `.post-hints`, đầu vào `{ postId }`, đầu ra `{ hints: [ { code, label, field, fix } ] }` (khai đủ trong `OutputSchema`).
`field` = ô cần sửa (`title` / `excerpt` / `featured` / tên taxonomy). `fix` (tuỳ chọn) = `Id` của việc `Write` có `Id` chứa `.hint-fix-`, đầu vào `{ postId }`, trả bộ thay đổi pending → nút "Sửa bằng AI". Việc phát hiện phải rẻ, không gọi AI.

## 5. Trình soạn trong form của plugin
`ContentEditor` của admin-sdk **đã có sẵn Trợ lý AI** (CMS ≥ 1.58): AI đọc, viết, sắp bố cục bằng mọi khối đang có. Không khai gì cũng chạy; chỉ nên đặt `label` để AI biết đang viết gì.

```tsx
<ContentEditor id={product.id} label="Mô tả sản phẩm" value={product.body} onChange={setBody}
  ai={{
    fields: [{ key: "name", label: "Tên sản phẩm", value: product.name, maxLength: 120 }],
    onField: (key, value) => update({ [key]: value }),
  }} />
```

AI chỉ sửa bản đang mở; form của bạn vẫn là nơi lưu. Người dùng gõ vào ô trong lúc AI làm thì chữ của họ được giữ.

Muốn AI biết thêm về tài liệu, hoặc đòi quyền riêng: cài `IAiDocument`, đăng ký DI, rồi khai `ai={{ type: "notes/newsletter", id: String(id) }}`.

```csharp
public sealed class NewsletterDocument(INoteStore store) : IAiDocument
{
    public string Plugin => "notes";
    public string Type => "newsletter";
    public IReadOnlyList<string> Capabilities => ["notes.edit"];   // để trống = không ai mở được
    public async Task<AiDocumentInfo?> OpenAsync(string? id, string? locale, ICurrentUser user, CancellationToken ct) =>
        id is null ? null : new(await store.GetTitleAsync(id, ct), Guide: "Dưới 200 từ, một lời kêu gọi ở cuối.", Facts: "Người nhận: hội viên");
}
```
`Guide` là lời dặn viết sẵn của plugin; dữ liệu người dùng nhập phải để ở `Facts`.

## 6. Không được
- Nhận id người dùng / danh tính qua tham số — dùng `call.User`.
- Trả `secret` ở đầu ra (trường `"role": "secret"` bị bỏ; tên giống `password`, `token`, `api_key`… mà role khác `secret` bị `validate` báo đỏ).
- Khai `"audience": "visitor"` — chưa hỗ trợ, `validate` báo đỏ.
- Khai `ai.actions` hay `aiContract` ở gốc `plugin.json` — sai chỗ.

## 7. Kiểm
```bash
npx @ecomcx/create-ecomweb validate    # luật AI: role thiếu, secret, visitor, tên loại…
npm test                               # trong repo SDK: gồm bộ kiểm chuẩn
```
Bộ kiểm chuẩn ở `packages/conformance` (không cần AI thật, không cần core): copy `example/harness.mjs` thành harness của bạn (`actions` với `risk`/`permission`/`kind`, `can`, `seed`, `propose`, `apply`, `revert`), rồi gọi `runKit(manifest, harness)` → mảng `{ name, errors }`, rỗng = đạt. Kiểm: role phủ đủ, không quyền → không thấy việc, `Write` áp → hoàn tác về y cũ. Chi tiết: [../conformance/README.md](../conformance/README.md).
