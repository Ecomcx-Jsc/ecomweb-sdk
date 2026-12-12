# Hợp đồng OpenAPI công khai

Core chụp tài liệu OpenAPI từ API chạy trong `WebApplicationFactory` ở môi trường Development. Ảnh chụp gồm 56 đường dẫn và 57 thao tác dưới `/api/public/` và `/api/auth/`, cùng các schema được chúng tham chiếu. Các route vẫn áp dụng xác thực hoặc khoá frontend theo từng endpoint. `/api/public/resolve/request` giữ cấu hình `ExcludeFromDescription` của giao thức giữa API và frontend. `/api/site-auth/` nằm ngoài hai tiền tố của hợp đồng.

Theme có thể tra schema và kiểu phản hồi trực tiếp từ entry chính của SDK.

```ts
import type { PublicApi } from "@ecomcx/ecomweb-theme-sdk";

type SiteResponse =
  PublicApi["paths"]["/api/public/site"]["get"]["responses"][200]["content"]["application/json"];
type PostDto = PublicApi["components"]["schemas"]["PostDto"];
```

## Đường dẫn có schema phản hồi

| Phạm vi | Đường dẫn tương đối theo tiền tố ở cột đầu |
| --- | --- |
| `GET /api/public` | `/site`, `/languages`, `/maintenance`, `/maintenance/bypass`, `/cache-vary`, `/csp`, `/resolve`, `/preview` |
| `GET /api/public` | `/posts`, `/posts/facets`, `/posts/{type}/{slug}`, `/posts/id/{id}`, `/terms`, `/terms/{taxonomy}`, `/authors`, `/media`, `/archives`, `/sitemap` |
| `GET /api/public` | `/menus/{location}`, `/menus/id/{id}`, `/widgets/{area}`, `/templates`, `/patterns/{id}`, `/comments/{postId}`, `/site-transfer/{id}`, `/site-transfer/{id}/download` (nhị phân) |
| `POST /api/public` | `/posts/{id}/unlock`, `/comments`, `/forms` |
| `GET /api/auth` | `/2fa`, `/login-extensions`, `/me`, `/options`, `/sessions`, `/tokens`, `/toolbar` |
| `POST /api/auth` | `/2fa/enable`, `/2fa/setup`, `/2fa/verify`, `/forgot-password`, `/login`, `/refresh`, `/register`, `/reset-password`, `/sessions/revoke-others`, `/ticket`, `/tokens` |

`GET /api/public/posts` có hai schema cho `200`. `items` là mảng bài hoặc mảng ID theo `fields=ids`. `POST /api/auth/login` có hai schema cho phiên đăng nhập và yêu cầu xác thực bước hai. `GET /api/auth/options` mô tả cả phản hồi đầy đủ và phản hồi đăng nhập ẩn. Menu chưa gắn hoặc đã mất trả `200` với thân rỗng. Các thao tác sau khai báo mã trạng thái cho phản hồi rỗng.

- Dưới `/api/public/` gồm `GET /editor-render-token`, `POST /not-found`, `POST /csp-report`.
- Dưới `/api/auth/` gồm `POST /logout`, `POST /2fa/disable`, `PUT /prefs/{key}`, `DELETE /sessions/{id}`, `DELETE /tokens/{id}`.

## Phần JSON mở

| Đường dẫn hoặc trường | Kiểu trong hợp đồng |
| --- | --- |
| `GET /api/public/editor-render-stash` | JSON bất kỳ từ bản nháp của công cụ thiết kế, sinh thành `unknown`. |
| `GET /api/auth/prefs`, body của `PUT /api/auth/prefs/{key}` | Đối tượng có khoá động cho tuỳ chọn giao diện, giá trị JSON bất kỳ. |
| `/api/public/templates`, `/api/public/patterns/{id}`, trường `post.content` | Template và part là map theo tên. Pattern có `version` và `blocks`. Dữ liệu bên trong mỗi khối theo `@ecomcx/ecomweb-content` hoặc hợp đồng của plugin. Các hàm SDK tiếp tục trả `PostContentDoc`. |
| `meta`, `extra`, `themeSettings`, `themeStyles`, `settings` của widget | JSON mở theo cấu hình và plugin. SDK tiếp tục dùng `JsonObject` và kiểu cài đặt hỗ trợ theme đang dùng. |

## Kiểu SDK đã lệch với phản hồi

| Kiểu cũ | Điều chỉnh theo backend |
| --- | --- |
| Kết quả `getLanguages()` ghi `flag?: string`. | Core gửi `flag: string \| null`. Hàm dùng schema sinh. Kiểu `Language` vẫn cho phép bỏ trường khi theme dựng dữ liệu mẫu. |
| `ResolveKind` thiếu `gone`, `ResolveResult` thiếu `statusCode`. | Bổ sung nhánh `gone` và trường trạng thái từ schema. Core dùng trường này cho kết quả 410/451. |
| `Site.showOnFront` giới hạn ở `"posts" \| "page"`; thiếu `icon` và hai nhóm preset. | Core đọc giá trị chế độ dưới dạng chuỗi. Kiểu site thêm `icon`; `themeStyles` nhận cả `gradients` và `shadows`. |
| `Post` và `Term` thiếu `translationGroup`. `Media` thiếu dữ liệu xử lý và lưu trữ. | Kiểu sinh đưa vào các trường bị bỏ sót. Media có `processing`, `processingError`, `videoAction`, `originalSize`, `folderId`, `uploadedBy`, `edited`, `trashedAt` và `private`. |
| `Menu` và `WidgetInstance` thiếu `locale`; `MenuItem` thiếu `meta`. | Các tên cũ dùng DTO sinh và nhận thêm các trường core gửi. |
| `Comment` thiếu `extra` và các trường được core trả về với giá trị `null`. | Kiểu SDK nhận dữ liệu plugin trong `extra`. Schema công khai cho biết `authorEmail`, `postTitle`, `postLink` và `meta` đều là `null` trong hai thao tác bình luận. |
| `PostQuery` thiếu `stickyFirst`. | Các tham số đơn giản lấy kiểu từ OpenAPI. SDK giữ lớp chuyển đổi CSV, JSON, `Date`, bộ lọc plugin và tên `withContent`. |

Các interface xuất sẵn giữ tên và cách dùng. Những trường từng được phép bỏ trống hoặc mới xuất hiện được giữ tuỳ chọn trong kiểu dựng dữ liệu của theme. `PublicApi` thể hiện độ bắt buộc của trường trong phản hồi core hiện tại.

## Sinh lại và kiểm tra

Trong `backend/` của core, sau khi sửa hợp đồng, chạy với PostgreSQL và Redis thử nghiệm đang hoạt động.

```sh
export CMS_TEST_PG="Host=127.0.0.1;Port=55432;Username=cms;Password=cms"
export CMS_TEST_REDIS="127.0.0.1:56379,defaultDatabase=15"
UPDATE_OPENAPI=1 dotnet test tests/Cms.Tests/Cms.Tests.csproj --filter FullyQualifiedName~PublicOpenApiTests
dotnet test tests/Cms.Tests/Cms.Tests.csproj --filter 'FullyQualifiedName~Public|FullyQualifiedName~Auth|FullyQualifiedName~ServiceApi'
```

Trong SDK, truyền đúng worktree hoặc file JSON của core. Đường dẫn mặc định của trình sinh là `../core/ecomweb/docs/api/openapi-public.json`, tính từ gốc SDK. Pipeline SDK độc lập kiểm tra từ bản sao ảnh chụp trong `scripts/fixtures/`. Khi có core bên cạnh hoặc truyền `--core`, runner đối chiếu cả bản sao với core.

```sh
core_worktree=/path/to/core-worktree
node scripts/gen-api-types.mjs "$core_worktree"
node scripts/gen-api-types.mjs --check "$core_worktree"
node scripts/test.mjs --core "$core_worktree"
node scripts/api-docs.mjs --check
```

Bộ kiểm tra core đạt 1.033 ca trên bộ lọc `Public|Auth|ServiceApi`, gồm test ảnh chụp. Một ca menu được đánh dấu bỏ qua sẵn với mã `BUG-TAXONOMY-5`. SDK đạt 404/404 ca, kiểm kiểu TypeScript, kiểm trình sinh và kiểm `API.md`. Trên sandbox macOS, core chạy với `DOTNET_USE_POLLING_FILE_WATCHER=1` và `DOTNET_hostBuilder__reloadConfigOnChange=false`. `openapi-typescript` được cài trong thư mục tạm để dùng khi kiểm tra SDK trong worktree có symlink `node_modules`.

## Cách chia commit

| Thứ tự | Repo và commit | File |
| --- | --- | --- |
| 1 | Core · `feat(api): describe and snapshot the public OpenAPI contract` | `backend/src/Cms.Api/Endpoints/AuthEndpoints.cs`, `backend/src/Cms.Api/Endpoints/PublicEndpoints.cs`, `backend/src/Cms.Api/Endpoints/TransferEndpoints.cs`, `backend/src/Cms.Api/Infrastructure/OpenApiResponses.cs`, `backend/src/Cms.Api/Program.cs`, `backend/src/Cms.Application/Auth/AccountService.cs`, `backend/tests/Cms.Tests/PublicOpenApiTests.cs`, `docs/api/openapi-public.json` |
| 2 | SDK · `build(sdk): generate and check public OpenAPI types` | `package.json`, `package-lock.json`, `scripts/gen-api-types.mjs`, `scripts/fixtures/openapi-public.json`, `scripts/test.mjs`, `packages/theme-sdk/src/generated/public-api.ts` |
| 3 | SDK · `feat(theme-sdk): use and export generated public API types` | `packages/theme-sdk/src/types.ts`, `packages/theme-sdk/src/api.ts`, `packages/theme-sdk/src/auth-shared.ts`, `packages/theme-sdk/src/auth-forms.tsx`, `packages/theme-sdk/src/client.tsx`, `packages/theme-sdk/API.md`, `packages/theme-sdk/OPENAPI.md` |
