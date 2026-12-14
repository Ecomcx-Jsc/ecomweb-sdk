# Bộ UI của admin cho plugin

Mọi thứ dưới đây lấy từ `@ecomcx/ecomweb-admin-sdk` — **không cài thêm gì** (không React, dnd-kit, thư viện ảnh…). Plugin dùng đúng bộ này để giao diện đồng nhất với admin và đổi theo chế độ sáng / tối.

Màu: dùng biến CSS của admin (`var(--app-fg)`, `--app-muted`, `--app-faint`, `--app-border`, `--app-panel`, `--app-subtle`, `--app-accent`, `--app-danger`, `--app-success`, `--app-warning`), không viết mã màu cứng.

## Quy tắc (8 quy tắc vàng của Shneiderman, áp cho admin)
1. **Nhất quán**: danh sách = tab + tìm + lọc + chọn nhiều (`ResourceList`); trang sửa = hai cột + nút ở chân.
2. **Dùng được cho mọi người**: phím tắt (⌘S lưu), nhãn đầy đủ, vùng chạm ≥ 44px trên điện thoại.
3. **Phản hồi**: nút `loading`, thông báo `notify`, ✓ khi dữ liệu hợp lệ.
4. **Có điểm kết**: tạo nhanh xong tự chọn vào ô và đóng ngăn (`Drawer`).
5. **Ngăn lỗi**: chọn thay vì gõ (`Combobox`, `TreeSelect`); báo lỗi ngay tại ô, nói cách sửa.
6. **Hoàn tác**: xoá có «Hoàn tác» (`notify` + hành động), xoá thật chỉ qua thùng rác.
7. **Người dùng nắm quyền**: khối kéo sắp xếp được, cảnh báo khi rời trang chưa lưu (`useUnsavedGuard`).
8. **Giảm gánh nặng trí nhớ**: thấy ngay ảnh, tồn kho; ô nhập luôn có `placeholder` là ví dụ thật.

## Quy ước API (mọi component mới và nâng cấp phải theo)
- **Tên prop thống nhất:** `size` (`sm` · `md` · `lg`), `variant`, `status` (`error` · `warning`), `disabled`, `loading`, `className`. Không đặt tên khác cho cùng ý (`invalid`, `isLoading`, `small`…).
- **Giá trị:** điều khiển bằng `value` + `onChange(value)` (nhận thẳng giá trị, không nhận sự kiện DOM). Riêng thành phần bọc thẻ gốc (`Input`, `Textarea`) giữ `onChange(event)` như React. `Select` còn `onChange` giả `<select>` chỉ để tương thích code cũ; viết mới dùng `onValueChange`.
- **Nhãn:** thành phần có chữ (nút, công tắc, ô chọn) nhận chữ qua `children`; `label` / `ariaLabel` chỉ là tên cho trình đọc màn hình khi không có chữ hiện ra.
- **Bàn phím và đọc màn hình là bắt buộc:** mọi thành phần tương tác có tên, thứ tự Tab hợp lý, phím mũi tên cho danh sách, Escape đóng lớp phủ, focus nhìn thấy được.
- **Chữ giao diện qua `t()`** (đa ngôn ngữ), không viết cứng — kể cả nhãn, tên màu, chữ mẫu của trang danh mục. Lõi có `node scripts/i18n-check.mjs` chặn chữ cứng trong `src/ui/` và `pages/UiKit*`. Nhãn của trình soạn văn bản nằm ở `rich.*` trong `locales/core/*.json` (thêm ngôn ngữ chỉ cần thả một file JSON).
- **Màu chỉ lấy từ token** (bảng dưới), kích thước theo thang 4px; không hardcode màu hay pixel lạ.
- **Mỗi component có mặt trong trang danh mục `/admin/ui-kit`** với đủ trạng thái, và có test (`e2e/ui-kit.spec.ts`).

## Trạng thái đang tải (`loading`)
Quy ước chung cho thành phần có trạng thái bận:
- Giữ nguyên **kích thước** (không giật bố cục), đặt `aria-busy="true"`, chặn bấm lặp.
- Nút đang `loading` nhìn **khác** nút `disabled` (không làm mờ như nhau): chữ vẫn rõ, có spinner.
- Spinner chỉ hiện sau ~150ms để tác vụ nhanh không nháy.
- Kiểu hiện đại cùng dùng được: `loading={mutation.isPending}` (react-query), `useTransition`, `<form action>` + `useFormStatus` (React 19), `Suspense` với `Skeleton` làm `fallback`.

| Có `loading` | Không cần (chỉ hiển thị) |
|---|---|
| `Button`, `IconButton`, `Select`/`Combobox`, `Table`/`ResourceList` (đã có) | `Badge`, `Tooltip`, `Tabs`, `Kbd`, `Divider` |
| `Input`, `Switch`, `Card`/`Stat`, `Dialog` (nút xác nhận), `DatePicker` (**chưa có, sẽ thêm**) | |

## Token màu và bảng màu (hợp đồng công khai)
Mọi màu của component đi qua biến CSS `--app-*`; lớp Tailwind tương ứng: `bg-bg` `bg-panel` `bg-subtle` `bg-hover` `bg-active` `border-line` (`--app-border`) `border-line-strong` `text-fg` `text-muted` `text-faint` · nhấn (chữ liên kết, icon, viền): `text-accent` `bg-accent-soft` `bg-accent-hover` · **nền đặc** (nút chính, công tắc, thanh tiến trình, ngày được chọn): `bg-solid` `bg-solid-hover` `text-solid-fg` — tách khỏi `accent` vì ở chế độ tối chữ liên kết phải SÁNG còn nền nút phải ĐẬM hơn để chữ trắng đọc được · thương hiệu: `text-brand` `text-brand-ink` · trạng thái: chữ / viền `text-danger` `text-success` `text-warning` `text-info` `text-purple`, nền đặc `bg-danger-solid` `bg-success-solid` `bg-warning-solid` `bg-info-solid` `bg-purple-solid` đi với `text-*-fg` · lớp phủ: `bg-scrim/40`. Chuyển động: `--ease-out`, `--dur-1/2/3`, tự tắt khi người dùng chọn giảm chuyển động.
- **Plugin và component không cần làm gì để theo bảng màu**: chỉ cần dùng token (hoặc component của kit). Nền đặc dùng `bg-solid` / `bg-*-solid` (không dùng `bg-accent` / `bg-danger` làm nền nút). Đừng viết màu cứng (`#fff`, `bg-green-500`…) — màu cứng sẽ không đổi khi admin đổi bảng màu hay chế độ tối. Ngoại lệ hợp lệ: màu nội dung do người dùng chọn (bảng màu chữ của trình soạn), núm công tắc, khung xem ảnh trên nền đen.
- **Bảng màu (scheme)**: một scheme là cả bộ token cho chế độ sáng và tối. `default` nằm trong `styles.css`; các scheme khác (Ocean, Forest, Sunset, Plum, Graphite) là dữ liệu — vài màu gốc (`seed`: màu nhấn, màu thương hiệu, tông nền trung tính) — và bộ máy `derivePalette` suy ra mọi token, **luôn đạt tương phản chữ WCAG AA (4.5:1)** dù màu gốc xấu (trắng, vàng chói…). Chọn bằng `setScheme(id)` (lưu theo trình duyệt, áp qua `<html data-scheme>`); chế độ sáng / tối độc lập với scheme.
- Đăng ký scheme mới lúc chạy (dành cho plugin, và cho bảng màu người dùng tự phối sau này): `registerScheme({ id, name, seed: { accent, brand?, neutral?: { hue, tint } }, tokens?: { light?, dark? } })` rồi `setScheme(id)`. `tokens` ghi đè riêng từng token sau khi suy ra. `auditPalette(tokens)` trả danh sách cặp chữ / nền kèm tỉ lệ tương phản để báo cho người dùng.
- Kiểm tra tự động: `e2e/palette.spec.ts` (mọi scheme và 10 màu gốc xấu, cả hai chế độ) và `e2e/scheme-audit.spec.ts` (quét mọi chữ đang hiển thị trên `/admin/ui-kit` bằng style tính toán của trình duyệt, cho từng scheme × chế độ).

## Form và phản hồi (CMS ≥ 1.42)
```tsx
import { Alert, Badge, Button, CheckboxGroup, Field, Input, Progress, SearchInput, Switch, Tabs, Textarea } from "@ecomcx/ecomweb-admin-sdk";

<Field label="Tên" required error={errors.name}><Input status={errors.name ? "error" : undefined} showCount maxLength={80} clearable /></Field>
<Field label="Giá"><Input suffix="₫" inputMode="numeric" /></Field>
<Field label="Mật khẩu"><Input type="password" revealable /></Field>
<Field label="Mô tả" optional><Textarea autosize={{ minRows: 3, maxRows: 8 }} showCount maxLength={500} /></Field>
<Field label="Kênh bán" layout="horizontal"><CheckboxGroup value={ch} onChange={setCh} options={[{ value: "web", label: "Website" }]} /></Field>
<SearchInput placeholder="Tìm đơn hàng…" onChange={(e) => setQ(e.target.value)} />

<Button variant="primary" onClick={async () => { await save(); }}>Lưu</Button>   {/* tự bận (spinner, khoá bấm) tới khi save() xong */}
<Button variant="soft" size="lg">…</Button>  <Button variant="link" href="/admin/orders">Xem đơn</Button>
<p className="text-xs">Mã giảm giá <Button variant="link" size="inline" onClick={edit}>Sửa</Button></p>   {/* size="inline": liên kết trong dòng chữ, kế thừa cỡ chữ */}  <Button size="icon" aria-label="Cài đặt"><Cog /></Button>
<Switch checked={on} onChange={toggle} loading={busy}>Cho phép đặt trước</Switch>   {/* có children thì hiện nhãn */}
<Badge tone="green" variant="solid" size="sm">Đang bán</Badge>  <Badge onRemove={() => remove(tag)}>{tag}</Badge>
<Tabs variant="pills" value={tab} onChange={setTab} items={[{ value: "all", label: "Tất cả", count: 12 }, { value: "x", label: "Đã huỷ", disabled: true }]} />
<Alert tone="warning" title="Sắp hết hàng" action={<Button size="sm">Nhập thêm</Button>}>3 sản phẩm dưới ngưỡng.</Alert>
<Progress value={64} label="Nhập dữ liệu" showValue />   <Progress indeterminate label="Đang chuẩn bị…" />
```
- Không dùng tính năng thêm thì `Input` / `Textarea` vẫn chỉ là một thẻ gốc (mọi thuộc tính HTML chạy tiếp).
- `status="error"` hoặc `<Field error>` đều đặt `aria-invalid`; `status="warning"` chỉ đổi viền (không chặn gửi).
- CMS cũ chưa có: `hasUi("Alert")`; SDK tự dựng bản đơn giản cho `Alert`, `Progress`, `SearchInput`, `CheckboxGroup`, `SkeletonText`. Biến thể và cỡ mới của `Button`, `Badge`, `Tabs`… sẽ không có tác dụng.

## Chữ nội bộ của bộ UI và cách đổi (CMS ≥ 1.42)
Có hai loại chữ, và chỉ một loại là việc của bạn:
- **Chữ của bạn** (nhãn, `children`, `placeholder`, `emptyText`, `loadingText`…): bạn tự dịch bằng i18n của plugin (`createT` + `locales/*.json`).
- **Chữ do bộ UI tự thêm** (nút xoá, "trang sau", "hôm nay", "chọn tất cả", "đang tải"…): lõi tự dịch theo ngôn ngữ admin, bạn không phải làm gì.

Muốn đổi chữ của bộ UI, ba tầng, ưu tiên từ trên xuống:
```tsx
import { Button, Input, Pagination, UiLabelsProvider } from "@ecomcx/ecomweb-admin-sdk";

<Input clearable labels={{ clear: "Gỡ giá trị" }} />                       {/* 1. prop `labels` — chỉ component này */}

<UiLabelsProvider labels={{ previous: "Quay lại", next: "Tiếp tục", items: "{total} đơn hàng" }}>
  <Pagination page={p} totalPages={9} total={87} onPage={setP} />           {/* 2. cả nhánh bên trong; lồng nhau thì nhánh trong thắng theo từng khoá */}
</UiLabelsProvider>

<Button loading={busy} loadingText={t("saving")}>{t("save")}</Button>      {/* chữ hiện lúc đang bận do bạn tự dịch */}
```
- Tầng 3 (mặc định) là khoá `ui.*` trong `locales/core/*.json` của lõi. Thêm ngôn ngữ cho lõi chỉ cần thả một file JSON.
- Khoá đổi được: `addTag` `clear` `close` `columns` `confirm` `confirmTitle` `density` `densityComfortable` `densityCompact` `dismiss` `hidePassword` `items` `loading` `month` `moreTags` `next` `nextMonth` `noData` `noMatches` `notifications` `now` `ok` `optional` `pageN` `pagination` `perPage` `pickDate` `previous` `previousMonth` `remove` `removeTag` `search` `selectAll` `selectRow` `showPassword` `tableSettings` `time` `today` `view` `year`. Chuỗi có `{tên}` được thay giá trị.
- `labels` có trên `Input`, `SearchInput`, `Field`, `Badge`, `Alert`, `Table`, `Pagination`, `DatePicker`, `Select`, `Combobox`, `TagInput`.
- **Không** dùng `registerMessages("core", …)` để đổi chữ: lõi bỏ qua (kèm cảnh báo) vì nó đổi chữ của cả admin. Dùng `labels` / `UiLabelsProvider`.
- CMS cũ: `UiLabelsProvider` chỉ hiện nội dung bên trong, `labels` không có tác dụng (dùng `hasUi("UiLabelsProvider")` để biết).

## Bảng nâng cao (CMS ≥ 1.42)
```tsx
<Table columns={cols} rows={rows} rowKey={(r) => r.id} ariaLabel="Sản phẩm"
  maxHeight={420}                                   // cuộn dọc bên trong, tiêu đề (và hàng chân) dính
  expandable renderExpanded={(r) => <Chi tiết={r} />}   // cột mũi tên mở / thu gọn từng dòng
  renderGroupHeader={(r, i, prev) => (r.group !== prev?.group ? r.group : null)}   // dòng phân nhóm
  cards />                                          // khung hẹp < 512px: mỗi dòng thành một thẻ
// cột: { key: "name", title: "Tên", pin: "left", footer: "Tổng" }  — `pin` ghim cột đầu / cuối khi cuộn ngang; `footer` là ô ở chân bảng
// khác: showHeader={false} (danh sách không tiêu đề), rowProps={(r) => ({ draggable: true, "data-id": r.id })}, rowClassName
```
- Tiêu đề dính **cần `maxHeight`** (bảng phải là vùng cuộn thì mới có cái để dính).
- `cards` dùng tiêu đề cột dạng chuỗi làm nhãn từng dòng; tiêu đề là `ReactNode` thì dòng đó không có nhãn.

### Bảng đọc dữ liệu từ máy chủ: lọc cột, chọn nhiều trang, tải lại, lỗi
```tsx
const t = useTableState({ url: "orders", pageSize: 25 });          // trang · sắp xếp · bộ lọc cột · tìm kiếm; url = ghi lên địa chỉ trang (?orders.page=2…)
const { data, isFetching, error, refetch } = useQuery({ queryKey: ["orders", t.query], queryFn: () => api.list(t.query) });   // t.query ổn định, dùng thẳng làm khoá

<SearchInput value={t.search} onChange={(e) => t.setSearch(e.target.value)} />
<Table {...t.tableProps} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} error={error && String(error)} onRetry={refetch}
  selectable selected={sel} onSelect={setSel} total={data?.total} allMatching={all} onAllMatching={setAll}     // "Chọn cả 243 mục"
  columns={[
    { key: "name", title: "Tên", sortable: true, filter: { type: "text" }, truncate: true },
    { key: "status", title: "Trạng thái", filter: { type: "select", multiple: true, options } },
    { key: "total", title: "Tổng", align: "right", sortable: true, filter: { type: "number", unit: "₫" } },
    { key: "created", title: "Ngày tạo", filter: { type: "date" } },
  ]} />
<Pagination {...t.paginationProps(data?.total ?? 0)} />
```
- Bảng **không tự lọc dữ liệu**: nó vẽ nút phễu, chip bộ lọc, và trả giá trị về `onFilterChange`; máy chủ (hoặc trang) lọc. Giá trị: chữ · `string[]` · `{ min, max }` · `{ from, to }`.
- Đổi bộ lọc / sắp xếp / tìm kiếm / cỡ trang thì về trang 1. `loading` khi đã có dòng = đang tải lại (giữ dòng cũ, mờ đi + thanh tiến trình), chưa có dòng = khung xương.
- Chọn tất cả theo bộ lọc: trang tự giữ `allMatching` và đặt lại khi bộ lọc đổi; bảng chỉ vẽ dòng "Chọn cả N mục". Khi `allMatching`, gửi `t.query` (không có `page`) lên máy chủ để áp dụng thao tác hàng loạt.
- Ghim X cột trái / Y cột phải: đặt `pin: "left"` cho một dải cột liên tiếp từ cột đầu và `pin: "right"` cho một dải liên tiếp tới cột cuối; bảng tự đo độ rộng nên không bắt buộc `width`.
- `rowExpandable={(r) => …}` chỉ cho một số dòng mở rộng; nút ở tiêu đề mở / thu gọn tất cả.

## Thông báo nổi, ngăn trượt, hộp thoại, xác nhận tại chỗ (CMS ≥ 1.42)
```tsx
notify.success("Đã lưu", { title: "Đơn #1024", description: "Email xác nhận đã gửi." });
notify.warning("Tồn kho thấp");                                        // CMS cũ: hiện như thông báo thường
notify.success("Đã xoá", { action: { label: "Hoàn tác", onClick: undo } });   // chữ ký cũ notify.success(msg, { label, onClick }) vẫn chạy
notify.info("Ở lại tới khi đóng", { duration: 0 });                    // duration = mili giây, 0 = không tự tắt
await notify.promise(importProducts(), { loading: "Đang nhập…", success: "Đã nhập xong", error: "Nhập thất bại" });   // một thông báo chuyển từ đang chạy → kết quả
const t = notify.loading("Đang tải lên…"); … t.success("Xong"); // hoặc t.error(…), t.update(…), t.dismiss(); notify.dismiss() đóng tất cả

<Drawer open={o} onClose={close} title="Chi tiết" size="lg" side="right" mobileSheet>…</Drawer>   // side: right · left · top · bottom; size: sm · md · lg · xl · full
<Dialog open={o} onClose={close} title="Sửa đơn" size="lg" fullscreenOnMobile>…</Dialog>         // size: sm 400 · md 520 · lg 720 · xl 960 · full

<Popconfirm title="Xoá sản phẩm này?" description="Không thể hoàn tác." danger confirmLabel="Xoá" onConfirm={async () => { await api.remove(id); }}>
  <Button variant="danger">Xoá</Button>
</Popconfirm>        // Xác nhận bận tới khi `onConfirm` xong rồi mới đóng; lỗi thì giữ mở. CMS cũ: dùng hộp thoại xác nhận.
```
- Thông báo rê chuột vào thì tạm dừng đếm giờ; lỗi đọc ngay (`role="alert"`), còn lại đọc khi rảnh. Trên điện thoại thông báo nằm ở **đầu** màn hình để không che tấm trượt phía dưới.
- Dùng `Popconfirm` cho xác nhận nhẹ (xoá một dòng); hộp thoại `confirmDialog` cho việc nặng hoặc cần câu giải thích dài.

## Menu nâng cao (CMS ≥ 1.42)
```tsx
<DropdownMenu trigger={<Button>Hành động</Button>}>
  <MenuGroup label="Đơn hàng"><MenuItem onClick={edit}>Sửa</MenuItem><MenuItem onClick={dup}>Nhân bản</MenuItem></MenuGroup>
  <MenuSeparator />
  <MenuCheckboxItem checked={showImages} onCheckedChange={setShowImages}>Hiện ảnh</MenuCheckboxItem>   {/* keepOpen: giữ menu mở để chọn tiếp */}
  <MenuRadioGroup label="Sắp xếp theo" value={sort} onValueChange={setSort}>
    <MenuRadioItem value="newest">Mới nhất</MenuRadioItem><MenuRadioItem value="oldest">Cũ nhất</MenuRadioItem>
  </MenuRadioGroup>
  <MenuSub label="Chia sẻ"><MenuItem onClick={copy}>Sao chép liên kết</MenuItem><MenuSub label="Thêm"><MenuItem>Xuất CSV</MenuItem></MenuSub></MenuSub>
  <MenuItem danger onClick={remove}>Xoá</MenuItem>
</DropdownMenu>

<ContextMenu menu={<><MenuItem onClick={edit}>Sửa</MenuItem><MenuItem danger onClick={remove}>Xoá</MenuItem></>}><Card>Bấm chuột phải vào đây</Card></ContextMenu>
```
- Phím: ↑ ↓ Home End di chuyển, gõ chữ đầu để nhảy; **→** hoặc Enter mở menu con và focus mục đầu, **←** đóng menu con và trả focus về mục, **Esc** chỉ đóng cấp trên cùng. Bấm ra ngoài đóng tất cả các cấp. Chọn một mục (kể cả mục ở menu con) đóng cả menu.
- Menu chuột phải mở bằng bấm phải, giữ ~0,5 giây trên cảm ứng, hoặc phím Menu / Shift+F10 khi vùng đang có focus.
- CMS cũ: `MenuSub` / `MenuGroup` hiện các mục liền trong menu cha, `ContextMenu` chỉ hiện nội dung bên trong (dùng `hasUi("MenuSub")` để biết).

## Ô chọn nâng cao (CMS ≥ 1.42)
```tsx
<Select value={v} onValueChange={setV} options={fiveThousandOptions} showSearch />           // từ 200 dòng chỉ dựng phần đang nhìn thấy (virtualizeAfter đổi ngưỡng)
<Select options={colors} value={c} onValueChange={setC}
  renderOption={(o) => <><Dot color={o.hex} /> {o.label}</>} renderValue={(o) => <><Dot color={o.hex} /> {o.label}</>} />   // vẽ riêng mục và giá trị đang chọn
<Select options={cats} value={cat} onValueChange={setCat} showSearch
  onCreate={async (text) => (await api.createCategory(text)).id} />                         // dòng "Tạo 'chữ vừa gõ'" ở cả chọn một lẫn chọn nhiều; trả id mới để tự chọn
<Select options={page.items} value={v} onValueChange={setV} loading={isFetching} hasMore={hasNext} onLoadMore={fetchNext} />   // tải thêm khi cuộn gần cuối
<Select variant="borderless" prefix={<Mail />} … />    // borderless (nhúng vào ô bảng) · filled (nền xám)
```
Chọn nhiều (`SelectBase mode="multiple"` ở lõi): `selectAll` thêm dòng "Chọn tất cả" (theo chữ đang lọc, tôn trọng `max`); `tagRender={(o, remove) => …}` vẽ riêng thẻ.
- Danh sách ảo hoá vẫn báo đúng cho trình đọc màn hình (`aria-setsize` / `aria-posinset`), phím Home / End / PageUp / PageDown nhảy qua cả những dòng chưa dựng.
- Chữ "Tạo …", "Chọn tất cả", "đang tải" đổi được bằng `createLabel`, `labels`, `UiLabelsProvider`.

## Ngày giờ nâng cao (CMS ≥ 1.42)
```tsx
<DatePicker value={d} onChange={setD} loading={isFetching}                        // spinner, làm mờ lịch và chặn chọn khi đang tải
  disabledDate={(day) => booked.has(isoDate(day))}                                // khoá ngày kín lịch / ngày nghỉ
  onMonthChange={(first) => fetchAvailability(first)} />                          // gọi khi mở lịch và mỗi lần đổi tháng
<TimePicker value={t} onChange={setT} step={15} min="08:00" max="18:00" />        // "HH:mm" 24 giờ; hiển thị theo ngôn ngữ (en 9:30 AM · vi 09:30)
<DateRangePicker value={range} onChange={setRange} presets min={today} />         // { from, to } "YYYY-MM-DD"; hai tháng, mốc nhanh (hôm nay · 7 / 30 ngày qua · tháng này / trước)
<DateRangePicker presets={[{ label: "Quý này", range: () => quarter() }]} … />    // tự đưa mốc nhanh
```
- `DateRangePicker`: bấm ngày bắt đầu rồi ngày kết thúc (rê chuột xem trước dải; bấm ngược thì tự đổi chỗ); Esc khi mới chọn một đầu thì giữ giá trị cũ. Bàn phím: ← → ↑ ↓ theo ngày / tuần, PageUp / PageDown theo tháng, Enter chọn. Điện thoại chỉ hiện một tháng.
- `TimePicker`: ↑ ↓ trong cột, ← → sang cột kia, Enter chọn; chọn phút thì đóng.
- CMS cũ: `TimePicker` là `<input type="time">`, `DateRangePicker` là hai ô `DatePicker`; `loading` / `disabledDate` / `onMonthChange` không có tác dụng.

## Hiển thị và tiện ích (CMS ≥ 1.42)
```tsx
<Avatar name="Nguyễn Văn An" src={user.avatar} size="lg" status="online" />   // ảnh lỗi / không có → chữ cái đầu "NA" trên nền màu cố định theo tên
<AvatarGroup items={members} max={4} />                                        // "+2" khi quá max
<Breadcrumb items={[{ label: "Sản phẩm", href: "/admin/products" }, { label: "Giày", onClick: goShoes }, { label: "Chi tiết" }]} />   // mục cuối = trang hiện tại; quá 5 mục thì gộp vào "…"
<Accordion items={[{ value: "ship", title: "Vận chuyển", content: "…" }]} type="multiple" defaultValue={["ship"]} />   // ↑ ↓ Home End giữa các tiêu đề; mục đóng không nhận focus
<Steps current={1} onChange={goto} items={[{ title: "Giỏ hàng" }, { title: "Giao hàng", description: "Chọn cách giao" }, { title: "Xem lại", status: "error" }]} />
<Divider label="hoặc" />   <Divider orientation="vertical" />
<CopyButton value={apiKey} size="sm" />   <CodeBlock code={curl} language="bash" lineNumbers maxHeight={240} />
<Slider ariaLabel="Âm lượng" value={v} onChange={setV} step={5} showValue marks={[{ value: 0, label: "0" }, { value: 100, label: "100" }]} />
<RangeSlider ariaLabel="Giá" value={[200, 800]} onChange={setRange} min={0} max={1000} step={50} format={(n) => `${n}k`} />
```
- Mọi component đọc màu từ token nên tự theo bảng màu và chế độ tối. `CodeBlock` không tô màu cú pháp.
- CMS cũ: `Avatar` rơi về chữ cái đầu, `Accordion` là `<details>`, `Slider` là `<input type="range">`, `Breadcrumb` / `Steps` là danh sách thường (dùng `hasUi("Avatar")` để biết).

## Ô nhập nâng cao 2 và hook tiện ích (CMS ≥ 1.42)
```tsx
<ColorPicker value={color} onChange={setColor} allowAlpha />                       // "#rrggbb" hoặc "#rrggbbaa"; mã sai không được ghi; có ống hút nếu trình duyệt hỗ trợ
<KeyValueEditor value={headers} onChange={setHeaders} keyPlaceholder="Tên" max={20} />   // khoá trùng báo lỗi; dán nhiều dòng KHOÁ=giá trị vào ô khoá thì tách dòng
const record = kvToRecord(headers);   const rows = kvFromRecord({ "X-Key": "1" });
<FileUpload accept="image/*,.pdf" maxSize={5 * 1024 * 1024} maxFiles={3} files={items} onFiles={startUpload} onRemove={drop} onRetry={retry} />
// files: [{ id, name, size, status: "uploading" | "done" | "error", progress?, error? }] — việc tải thật do trang làm; validateFiles(files, opts) dùng được ngoài component
<PinInput length={6} value={code} onChange={setCode} onComplete={verify} />       // tự nhảy ô, Backspace lùi, dán cả mã, autocomplete="one-time-code"
<Editable value={title} onCommit={async (v) => { await api.rename(v); }} validate={(v) => (v ? undefined : "Không được để trống")} />   // Enter lưu, Esc huỷ, rời ô cũng lưu; lỗi thì giữ ô sửa
```
Hook (viết trong SDK, chạy trên mọi CMS): `useDisclosure()` → `{ open, onOpen, onClose, toggle }` · `useClipboard()` → `{ copy, copied }` · `useDebouncedValue(value, ms)` · `useMediaQuery(query)` · `useBreakpoint()` (`base` · `sm` · `md` · `lg` · `xl` · `2xl` theo Tailwind) · `useHotkeys({ "mod+k": open, escape: close })` (mod = Ctrl / ⌘; mặc định bỏ qua khi đang gõ trong ô nhập trừ tổ hợp có mod / alt / Esc).
- CMS cũ: `ColorPicker` là `<input type="color">`, `KeyValueEditor` là ô văn bản nhiều dòng `khoá=giá trị`, `FileUpload` là `<input type="file">`, `PinInput` là một ô nhập, `Editable` là ô nhập thường.
- `Field` không còn xoá `aria-invalid` / `aria-required` mà ô nhập bên trong tự đặt (lỗi cũ: ô đầu tiên trong `Field` không có `error` bị mất trạng thái lỗi của chính nó).

## Biểu đồ, bảng lệnh, lịch, vùng cuộn, khung chia (CMS ≥ 1.42)
```tsx
<BarChart ariaLabel="Đơn theo ngày" labels={days} stacked series={[{ label: "Đơn", values: orders }, { label: "Hoàn", values: returns, color: "danger" }]} />
<LineChart ariaLabel="Doanh thu" labels={days} area series={[{ label: "Doanh thu", values: revenue }]} format={(n) => money(n)} />
<DonutChart ariaLabel="Theo kênh" centerLabel="Đơn" data={[{ label: "Website", value: 520 }, { label: "Cửa hàng", value: 310 }]} />
<Sparkline ariaLabel="Xu hướng" values={revenue} />
<CommandPalette open={open} onClose={() => setOpen(false)} commands={[{ id: "orders", label: "Đi tới Đơn hàng", group: "Điều hướng", shortcut: "G O", keywords: "sales", onSelect: go }]} />
<Calendar events={[{ id: "1", date: "2026-11-10", end: "2026-11-12", title: "Khuyến mãi", tone: "warning" }]} onDayClick={(d) => {}} onEventClick={(e) => {}} />
<ScrollArea maxHeight={240} onReachEnd={loadMore}>{rows}</ScrollArea>
<ResizablePanels defaultSizes={[30, 70]} storageKey="media-split"><Tree /><Detail /></ResizablePanels>
```
- Biểu đồ lấy màu từ token (`accent` `info` `success` `warning` `purple` `danger`) nên tự theo bảng màu và chế độ tối; rê chuột hoặc ← → để xem số, bấm chú giải để ẩn / hiện chuỗi, có bảng dữ liệu ẩn cho trình đọc màn hình. Prop `labels` của biểu đồ cột / đường là **nhãn trục X**; đổi chữ nội bộ qua `labels_` (hoặc `UiLabelsProvider`).
- `CommandPalette`: gõ không dấu vẫn khớp, ↑ ↓ Enter Esc, nhóm theo `group`; phím mở (Ctrl/⌘+K) trang tự gắn bằng `useHotkeys`. Truyền `onQueryChange` + `loading` để tìm từ máy chủ.
- `Calendar`: ngày dạng `YYYY-MM-DD`; khung dưới 512px thu sự kiện thành chấm màu; quá `maxPerDay` hiện "+N nữa".
- `ResizablePanels`: kéo, ← → (Shift ×5), Home / End, bấm đúp đặt lại; dưới 512px xếp chồng.
- CMS cũ: biểu đồ là bảng số liệu, bảng lệnh là danh sách nút, lịch là danh sách sự kiện, vùng cuộn là `div` cuộn, khung chia là chia đều.

## Layout: không tự viết `display:grid` hay media query
Bộ layout co giãn theo **bề rộng khung chứa** (không theo màn hình), nên đặt trong Drawer / Modal / cột hẹp vẫn đúng. Mốc khung chứa: `sm` ≥ 512px · `md` ≥ 672px · `lg` ≥ 896px; dưới 512px mọi lưới là 1 cột. Cần CMS ≥ 1.42 (`hasUi("Page")`); CMS cũ tự rơi về flex / lưới tự chia.
```tsx
import { Page, Toolbar, Grid, Col, Stat, SplitView, DefinitionList, Stack, Row, Card, Table, Button, Input } from "@ecomcx/ecomweb-admin-sdk";

<Page width="full" title="Đơn hàng" actions={<Button variant="primary">Tạo đơn</Button>}>   {/* full · container (≈1152px, mặc định) · narrow (≈768px) */}
  <Stack gap={4}>
    <Grid min={180}>{/* tự chia cột, mỗi ô ≥ 180px: 1 cột trên điện thoại */}
      <Stat label="Doanh thu" value="128 triệu" /><Stat label="Đơn hàng" value="342" />
    </Grid>
    <Toolbar start={<Input placeholder="Tìm đơn…" />} end={<Button>Xuất file</Button>} />
    <Table columns={cols} rows={rows} />
  </Stack>
</Page>

<Page title="Đơn #1024" aside={<Card title="Khách hàng">…</Card>}>…</Page>             {/* cột phụ dính khi cuộn */}
<Grid cols={{ base: 1, md: 2, lg: 3 }}><Col span={{ md: 2 }}>…</Col><Col>…</Col></Grid>   {/* chia theo mốc */}
<DefinitionList cols={{ sm: 2 }} items={[{ label: "Email", value: "an@example.com" }]} />
```
- `Page`: chọn độ rộng bằng `width`, đừng tự đặt `max-w-*`. Có `aside` thì tự chia `SplitView`: cột phụ cố định bề rộng, **đứng yên khi cuộn** và chỉ tự cuộn khi cao hơn khung nhìn; khung chứa < 768px xếp 1 cột.
- `Row` tự xuống dòng khi hết chỗ; `gap` là 0 · 1 · 2 · 3 · 4 · 6 · 8 (đơn vị 4px).
- `Table` có bề rộng tối thiểu theo số cột: màn hẹp thì cuộn ngang trong khung chứ không bóp cột thành dải khó đọc.

## Trang plugin rộng
```tsx
registerPage({ path: "/shop/products/edit", component: ProductEdit, width: "fluid" }); // "wide" 1600px · "fluid" gần hết chiều ngang
```

## Kéo thả
```tsx
import { SortableList, SortableBoard, SortableHandle } from "@ecomcx/ecomweb-admin-sdk";

// Danh sách / lưới kéo đổi thứ tự — chuột, cảm ứng (nhấn giữ), bàn phím (Space, ↑↓, Space, Esc)
<SortableList items={options} getId={(o) => o.id} onChange={setOptions} render={(o, s) => (
  <div style={{ display: "flex", gap: 8 }}><SortableHandle handle={s.handle} /> {o.name}</div>
)} />

// Hai cột khối, kéo khối trong cột hoặc sang cột kia; cột trống vẫn thả được; `fixed` = không kéo
<SortableBoard columns={{ main: ["info", "media"], side: ["status", "org"] }} onChange={saveLayout} fixed={["info"]}
  className="two-col" render={(id, s) => (
    <Card title={<><SortableHandle handle={s.handle} /> {titles[id]}</>}>{blocks[id]}</Card>
  )} />
```
Lưu bố cục: `localStorage` theo id người dùng (`currentUser().id`); khối mới của plugin khác tự rơi vào cuối cột mặc định.

## Ảnh và video
```tsx
<MediaGallery items={gallery} onChange={setGallery} accept="image/,video/" max={20} />
// items: { id, url, type?: "image"|"video", alt?, posterUrl? } — ảnh đầu là ảnh đại diện; thả tệp từ máy, bấm để xem phóng to, ✎ sửa alt
<DropZone accept=".csv" multiple={false} onFiles={([f]) => importCsv(f)} />
<Lightbox items={imgs} index={i} onIndex={setI} onClose={close} />
```

## Danh sách, lọc, hàng loạt
```tsx
<ResourceList columns={cols} rows={rows} rowKey={(r) => r.id} tabs={tabs} tab={tab} onTab={setTab}
  search={{ value: q, onChange: setQ, placeholder: "Tìm theo tên, SKU" }}
  bulkActions={[{ key: "draft", label: "Chuyển nháp", onRun: (ids) => … }, { key: "del", label: "Xoá", danger: true, onRun: … }]}
  onRowClick={openQuickView} page={{ page, totalPages, total, onPage }} />
```
Bấm dòng mở `Drawer` xem / sửa nhanh; bấm tên sang trang đầy đủ bằng `navigate("/shop/products/edit?id=1")` (không tải lại trang).

## Ngăn trượt tạo nhanh
```tsx
<Drawer open={open} onClose={close} title="Thêm thương hiệu" width={440}
  footer={<><Button onClick={close}>Huỷ</Button><Button variant="primary" onClick={saveAndPick}>Tạo và chọn</Button></>}>…</Drawer>
```

## Chọn có tìm kiếm
`Combobox` (một giá trị), `LinkInput` (một ô đường dẫn + gợi ý trang/bài, CMS ≥ 1.54), `TagInput` (nhiều giá trị / nhập thẻ), `TreeSelect` (cây danh mục), `MoneyInput`, `NumberInput`, `DatePicker`. Không trải cả danh sách dài ra trang.

## Ô nhập: luôn có placeholder
Mọi `Input` / `Textarea` / `Combobox` có `placeholder` là **ví dụ thật** ("Ví dụ: Áo thun cotton", "0901 234 567", "SKU-001"). Ô chọn: "Chọn danh mục…".
