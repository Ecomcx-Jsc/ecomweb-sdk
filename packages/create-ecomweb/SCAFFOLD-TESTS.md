# Kết quả kế hoạch 43

## File thay đổi và cách chia commit

| Commit đề xuất | File trong `packages/create-ecomweb/` | Nội dung |
| --- | --- | --- |
| `feat(create-ecomweb): scaffold tests and opt-in CI` | `lib/scaffold.mjs`, `lib/scaffold-tests.mjs`, `bin/ecomweb.mjs` | Sinh smoke test Playwright, test đơn vị xUnit và Node, workflow `--ci`. CLI chạy các bộ test có sẵn và giữ luồng đóng gói cho test tích hợp `tests/*.csproj`. |
| `test(create-ecomweb): cover scaffold and test dispatch` | `test/scaffold.test.ts` | Kiểm tra file sinh ra, JSON, csproj qua MSBuild, workflow có điều kiện và cách CLI gọi test mẫu lẫn test tích hợp cũ. |
| `docs(create-ecomweb): document scaffold tests and verification` | `README.md`, `SCAFFOLD-TESTS.md` | Hướng dẫn chạy test và dùng CI, ghi kết quả thử. |

## Kết quả thử

| Kiểm tra | Kết quả |
| --- | --- |
| Backend plugin mặc định và `--project` | `dotnet test` chạy thật, mỗi mẫu đạt 1/1 test với .NET 10.0.102 và `PackageReference` tới `Ecomweb.Plugin.Sdk` 1.51.0 đi kèm CLI. |
| Plugin có cả backend và admin | `create-ecomweb test <thư-mục>` chạy xUnit rồi `node --test`, mỗi bộ đạt 1/1. `npm test` trên plugin có admin cũng đạt 1/1. |
| Plugin có `--tests` | `dotnet build` dự án tích hợp ở `tests/*.csproj` thành công sau khi đã build test đơn vị. Test hồi quy xác nhận CLI đóng gói trước và truyền đường dẫn zip, slug, URL CMS cho `dotnet test`. |
| Theme | `npm install` và `npx tsc --noEmit` thành công cho theme mặc định và `--blocks`. `npm test -- --list` tìm được đủ 3 smoke test trên theme mặc định. |
| Workflow | YAML parse được cho theme, plugin backend có admin và plugin `--project`. Đã chạy các lệnh `validate`, `typecheck` và `pack` trên các mẫu đó. ZIP theme bỏ qua smoke spec và workflow theo `.ecomwebignore` sinh sẵn. |
| `node scripts/test.mjs create-ecomweb` | 51/51 đạt với Node 24.8.0. |
| `node scripts/test.mjs` với `npm ci` | 126 test đạt, 8 lỗi trong `theme-sdk` vì bản npm `@ecomcx/ecomweb-content@1.34.0` thiếu export `tableRowCss`. `HEAD` chưa sửa có cùng 8 lỗi. |
| `node scripts/test.mjs` với content build từ mã nguồn | 409/409 đạt với Node 24.8.0. Trong bản sao tạm, thay `dist` và `fixtures` của gói npm bằng bản build từ repo `ecomweb/content` tại `f458d9c`. |

Sandbox chặn `scripts/test.mjs` tạo cache qua symlink `node_modules` của worktree. Các lượt chạy suite dùng bản sao tạm với `node_modules` riêng. Playwright được kiểm tra ở mức tìm test, còn test tích hợp chỉ build và xác minh cách CLI gọi. Không dùng Docker, không sửa SDK core và không tạo commit.
