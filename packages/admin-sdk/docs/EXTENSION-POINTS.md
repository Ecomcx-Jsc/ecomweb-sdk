# Điểm mở rộng trong trang quản trị

Dùng các hàm của `@ecomcx/ecomweb-admin-sdk` để thêm nội dung và thao tác vào trang quản trị.

## Vị trí trên trang

Mỗi khóa trang có `{key}.before` ở trên nội dung, `{key}.after` ở dưới nội dung và `{key}.header.actions` cạnh các nút ở đầu trang. Thành phần nhận `{ path, params }`. `path` là đường dẫn trong trang quản trị, còn `params` chứa các tham số như `type`, `id`, `taxonomy`, `plugin` và `table`. Nút ở đầu trang xuất hiện khi trang có phần đầu hiển thị, chẳng hạn khi trang plugin dùng `PageHeader` của bộ UI quản trị.

| Khóa trang | Trang quản trị |
| --- | --- |
| `dashboard` | Tổng quan |
| `content.list:{type}` | Danh sách theo loại nội dung. Ví dụ `content.list:post`. |
| `content.edit` | Thêm mới hoặc sửa nội dung. Tham số `id` có mặt khi sửa. |
| `terms` | Danh sách mục phân loại |
| `media` | Thư viện tệp |
| `media.detail` | Khung chi tiết tệp trong thư viện. `params.id` là mã tệp đang mở, đường dẫn vẫn là `/media`. |
| `users`, `user.profile`, `roles` | Danh sách người dùng, hồ sơ hoặc thêm người dùng, và vai trò |
| `comments`, `forms` | Bình luận và bài gửi biểu mẫu |
| `plugins`, `themes`, `store`, `builds` | Tiện ích, giao diện, kho và lịch sử dựng |
| `menus`, `widgets` | Menu và khối bên |
| `customize`, `builder`, `studio` | Thiết kế giao diện, trình dựng và Studio |
| `styles` | Đường dẫn Phong cách chuyển tiếp đến trình dựng hoặc trang thiết kế. Đặt nút ở đầu trang đích. |
| `plugin-data` | Bảng dữ liệu của tiện ích |
| `settings.{section}`, `settings.plugin` | Cài đặt theo mục (ví dụ `settings.general`, `settings.security`), và cài đặt tiện ích |
| `tools.transfer`, `tools.backup`, `tools.migrate-v3` | Xuất nhập, sao lưu và chuyển dữ liệu |
| `tools.health`, `tools.privacy`, `tools.maintenance`, `tools.jobs`, `tools.updates`, `audit` | Sức khỏe, quyền riêng tư, bảo trì, tác vụ nền, cập nhật và nhật ký |
| `site-tasks` | Việc cần làm trên website |
| `ai`, `ai.changes`, `ai.skills` | Tổng quan AI, thay đổi và kỹ năng |
| `ui-kit`, `ui-kit.select`, `ui-kit.commerce` | Các trang mẫu của bộ UI |
| `plugin.page` | Trang đã đăng ký bằng `registerPage`. Có thể dùng `path` để chọn trang cần hiển thị. |

```tsx
import { registerSlot } from "@ecomcx/ecomweb-admin-sdk";
const GhiChu = ({ path }: { path: string }) => <p>Trang đang mở {path}</p>;
registerSlot({ id: "vi-du/ghi-chu", slot: "dashboard.before", component: GhiChu });
```

## Vị trí riêng

| Tên | Nơi hiển thị và dữ liệu nhận được |
| --- | --- |
| `post.header.actions` | Đầu trình soạn. Nhận `{ post, type, draft, saving }`. |
| `post.editor.before`, `post.editor.after`, `post.sidebar.end` | Trước hoặc sau vùng soạn và cuối cột bên. Nhận `{ post, type, draft }`. |
| `post.editor.tab` | Thẻ ở cột trái trình soạn (CMS sau 1.58). Nhận `{ post, type, draft }`. Đăng ký với `id` và `title`. |
| `post_list.actions` | Đầu danh sách nội dung. Nhận `{ type }`. |
| `content.list.tabs`, `comments.tabs` | Bên phải hàng thẻ trạng thái (CMS sau 1.58). Nhận `{ type, status, setStatus }`; bình luận không có `type`. |
| `admin.topbar.start`, `admin.sidebar.top`, `admin.account.menu` | Bên trái thanh đầu trang, đầu thanh bên và menu tài khoản (CMS sau 1.58). Nhận `{ path, me, site }`; thanh bên có thêm `collapsed`. |
| `ai.chat.header.actions`, `ai.chat.composer.before` | Đầu khung và trên ô nhập của mọi khung chat AI (CMS sau 1.58). Nhận `{ target, conversationId, busy, draft, setDraft, close }`; `target.type` là `admin`, `post`, `template`, `email`, `theme` hoặc loại tài liệu của tiện ích. |
| `email.editor.toolbar` | Thanh nút của trang soạn mẫu email (CMS sau 1.58). Nhận `{ template, locale, dirty, saving }`. |
| `login.form.fields` | Trong ô đăng nhập, đăng ký hoặc quên mật khẩu. Nhận `{ form }` với giá trị `login`, `register` hoặc `forgot_password`. |
| `login.brand`, `login.form.before`, `login.form.after`, `login.footer` | Vùng nhận diện, trước hoặc sau biểu mẫu, và chân trang đăng nhập. Nhận `{ branding }`. |
| `login.page` | Thay toàn bộ trang đăng nhập. Nhận `{ branding, canRegister, CoreForm, Shell, auth }`. |
| `builder.tab` | Tab của tiện ích trong trình dựng. Nhận `{ kind, name, locale }`. Đăng ký tab với `id` và `title`. |
| `builder.toolbar`, `builder.panel` | Thanh nút của mẫu đang mở và cột bên của trình dựng. Nhận `{ theme, kind, name, locale, path, refresh }`. |
| `studio.toolbar`, `studio.panel` | Thanh nút và cột bên của Studio. Nhận `{ theme, page, refresh }`. Cột bên hiện khi giao diện hỗ trợ Studio. |
| `customize.panel` | Cột thiết kế. Nhận `{ theme, panel, path, refresh }`. |
| `seo.meta` | Tên dùng khi gửi yêu cầu AI viết mô tả SEO. Dùng với tác vụ AI, không đăng ký qua `registerSlot`. |

`theme` là tên định danh của giao diện, `path` hoặc `page` là đường dẫn đang xem trước, và `refresh()` tải lại dữ liệu hoặc khung xem trước của trang tương ứng.

```tsx
import { Button, registerSlot } from "@ecomcx/ecomweb-admin-sdk";
const TaiLai = ({ refresh }: { refresh: () => void }) => <Button onClick={refresh}>Tải lại bản xem trước</Button>;
registerSlot({ id: "vi-du/tai-lai", slot: "studio.toolbar", component: TaiLai });
```

## Danh sách

Dùng `registerListColumn`, `registerListRowAction` và `registerListBulkAction`. Cột và nút nhận `row` của bảng bên dưới. Cột trên giao diện thẻ hiện dưới dạng nhãn và giá trị. Các cột thêm vào chưa hỗ trợ sắp xếp bằng `sortKey`. Danh sách nội dung dùng các hàm riêng `registerPostListColumn`, `registerPostRowAction` và `registerPostBulkAction`.

| Tên danh sách | Dữ liệu `row` | Tham số của `run` |
| --- | --- | --- |
| `users` | Người dùng, gồm `id`, `userName`, `displayName`, `roles` | `ids: number[]` |
| `comments` | Bình luận, gồm `id`, `postId`, `authorName`, `content`, `status` | `ids: number[]` |
| `media` | Tệp, gồm `id`, `fileName`, `url`, `mimeType`, `sizes`. Cột thêm hiện trong chế độ danh sách và nút hiện ở khung chi tiết. | `ids: number[]` |
| `terms` | Mục phân loại, gồm `id`, `name`, `slug`, `taxonomy` | `ids: number[], { taxonomy }` |
| `plugins` | Tiện ích đã cài, gồm `slug`, `name`, `version`, `isActive` | `ids: string[]` gồm các slug |
| `themes` | Giao diện đã cài, gồm `slug`, `name`, `version`, `manifest`, `isActive` | `ids: string[]` gồm các slug |
| `menus` | Menu, gồm `id`, `name`, `slug`, `locale`, `items`, `locations` | `ids: number[]` |
| `forms` | Bài gửi biểu mẫu, gồm `id`, `formId`, `data`, `read`, `createdAt` | `ids: number[]` |
| `audit` | Mục nhật ký, gồm `id`, `action`, `userId`, `objectType`, `objectId`, `createdAt` | `ids: number[]` |
| `builds` | Lần dựng, gồm `id`, `trigger`, `status`, `createdAt` | `ids: number[]` |
| `store` | Gói trong kho, gồm `slug`, `kind`, `name`, `version`, `installedVersion` | `ids: string[], { kind }` với `kind` là `plugin` hoặc `theme` |
| `plugin-data` | Các trường dữ liệu từ API, có thêm `plugin` và `table` lấy từ đường dẫn. `record` giữ dòng gốc. | `ids: (number \| string)[], { plugin, table }` |

```tsx
import { registerListColumn } from "@ecomcx/ecomweb-admin-sdk";
const Loai = ({ row }: { row: { taxonomy: string } }) => <span>{row.taxonomy}</span>;
registerListColumn({ list: "terms", id: "phan-loai", title: "Loại phân loại", component: Loai });
```

## Bộ lọc và sự kiện

Bộ lọc chạy đồng bộ và trả về giá trị sẽ dùng tiếp. Khi một hàm phát sinh lỗi, hệ thống ghi lỗi và tiếp tục. Mỗi mục trong mảng nút có `{ id, element }`, trong đó `element` là phần tử React. Trả mảng theo thứ tự mong muốn hoặc bỏ mục theo `id`.

| Tên | Loại | Tham số |
| --- | --- | --- |
| `admin.nav` | Bộ lọc | `(groups, bootstrap, options)`. Mỗi nhóm có `key`, `label`, `icon` và `items`. |
| `admin.post.save` | Bộ lọc | `(payload, { type, id, isNew })` trước khi gửi yêu cầu tạo hoặc cập nhật trong trình soạn. |
| `admin.post.saved` | Sự kiện | `(post, { type, id, isNew })` sau khi máy chủ lưu thành công. Khi tạo mới, lấy mã vừa tạo từ `post.id`. |
| `admin.post_list.row_actions` | Bộ lọc | `(actions, row, type)` tại danh sách nội dung. Có các mục như `edit`, `quick`, `view`, `trash`, `restore` và `delete` tùy dòng. |
| `admin.list.row_actions` | Bộ lọc | `(actions, row, list)` tại vị trí nút của các danh sách trong bảng trên. Mảng gồm các nút có sẵn tại vị trí đó và nút đã đăng ký. |
| `admin.page.view` | Sự kiện | `(pageKey, path)` khi mở trang hoặc đổi đường dẫn trong trang quản trị, sau khi nạp các gói tiện ích. |

```ts
import { hooks } from "@ecomcx/ecomweb-admin-sdk";
hooks.addFilter("admin.post_list.row_actions", "vi-du/bo-sua-nhanh",
  (actions: Array<{ id: string }>) => actions.filter(({ id }) => id !== "quick"));
```


## Quyền (CMS ≥ 1.51)

Nút không dùng được thì **ẩn**, không để bấm rồi báo "Bạn không có quyền" (máy chủ vẫn là lớp chặn thật — vẫn `RequireCapability` ở endpoint).

- **Khai `capability`** trên điểm gắn: `MetaBox`, `EditorSidebar`, `DashboardWidget`, `PostRowAction`, `PostBulkAction`, `PostListColumn`, `TermMetaBox`, `ObjectMetaBox`, `UserProfileBox`. Một quyền hoặc danh sách (có bất kỳ quyền nào là đủ); thiếu quyền thì lõi tự ẩn. CMS cũ bỏ qua khoá này nên vẫn nên kiểm ở endpoint.
- **`<Can cap="delete_orders">…</Can>`** bọc nút / khối giao diện bên trong trang của plugin; `all` đòi đủ mọi quyền, `fallback` hiện khi thiếu quyền.
- **Đối tượng có chủ** ("của mình / của người khác"): `<Can cap="edit_orders" owner={order.ownerId} othersCap="edit_others_orders">` hoặc `canOwn(cap, ownerId, othersCap)`.
- **Điều kiện trong code:** `useCan(cap | cap[], "any" | "all")`, `canAny`, `canAll`, `can`.

## Chỗ chèn trong thẻ, bảng, tab và hộp thoại (CMS > 1.63)

`{page}` là khoá trang ở bảng trên, `{id}` là `slotId` cố định của thành phần.

| Tên | Vị trí | Nhận |
| --- | --- | --- |
| `{page}.card:{id}.before`, `.after`, `.actions`, `.footer` | Quanh thẻ, cạnh nút đầu thẻ, cuối thẻ | `{ path, params }` |
| `{page}.table.before`, `.after` | Trên và dưới bảng | `{ path, params }` |
| `{page}.table.row.after` | Dưới từng dòng | `{ row }` |
| `{page}.modal:{id}.body.after`, `.footer` | Trong hộp thoại | `{ path, params }` |
| `{page}.tabs:{id}` | Thêm một thẻ (cần `id` và `title`) | `{ path, params }` |

`registerListColumn`, `registerListRowAction`, `registerListBulkAction` nhận khoá trang làm `list`. Bảng phụ dùng `{page}.table:{id}`. Danh sách đủ mọi tên theo trang nằm ở `docs/slots.md` trong mã nguồn CMS.

```tsx
registerSlot({ id: "vi-du/duoi-dong", slot: "content.list:post.table.row.after", component: ({ row }) => <small>#{row.id}</small> });
```
