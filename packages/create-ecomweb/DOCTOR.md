# Báo cáo kế hoạch 41 — `ecomweb doctor`

## Các mục kiểm tra

| Mục | Cách kiểm tra |
|---|---|
| Node.js | So sánh phiên bản đang chạy với cận dưới trong `engines.node` của `package.json` của CLI. |
| Docker | Kiểm tra Docker CLI, kết nối daemon và phiên bản plugin `docker compose` từ v2 trở lên. CMS dùng Linux containers. |
| RAM | Đọc tổng RAM máy từ Node.js và RAM của máy ảo Docker Desktop từ `docker info`. Dưới 2 GB là lỗi với cấu hình chạy website. Từ 2 đến dưới 4 GB có cảnh báo. Dưới 3 GB áp dụng chế độ ít RAM và cấu hình tối thiểu cần ít nhất 3 GB swap. Trên Linux, `doctor` đọc swap từ `/proc/meminfo`. `install` cảnh báo khi thiếu swap vì các script Linux của core có bước cấp swap. `install` dùng ngưỡng 1 GB khi đặt `HEADLESS=1` để cài bản dựng sẵn. |
| Đĩa Docker | Đọc dung lượng trống trên hệ thống tệp chứa `DockerRootDir` của Docker Engine hoặc nơi chứa đĩa Docker Desktop. Ngưỡng khuyến nghị còn trống là 5 GB. Với Docker Desktop, số đo là dung lượng trống trên ổ máy chủ. Giới hạn đĩa bên trong VM xem trong Docker Desktop › Settings › Resources › Advanced. Khi không xác định được ổ hoặc daemon ở máy khác, lệnh đưa hướng dẫn kiểm tra thủ công. |
| Cổng TCP | Kiểm tra IPv4 và IPv6 cho 80, 443 và cổng mặc định của `env up` (8080, dùng chung giá trị từ `lib/env-ports.mjs`). |
| Dự án | Gọi lại `validate(dir)` khi có `theme.json` hoặc `plugin.json`. Chỉ kiểm tra .NET SDK khi plugin có `backend/*.csproj`. Đối chiếu các giá trị `TargetFramework` / `TargetFrameworks` khai báo trực tiếp với `dotnet --list-sdks`. Nếu framework lấy từ biến hoặc tệp MSBuild khác, lệnh báo cần đối chiếu thủ công. |
| Mạng | Kiểm tra hai dịch vụ song song, đợi tối đa 4,5 giây mỗi dịch vụ. Store lấy từ `OFFICIAL_STORE` trong `lib/store-cms.mjs`. Cả hai yêu cầu GET đều dùng endpoint công khai và không gửi thông tin chẩn đoán của máy, token hay dữ liệu dự án. |

Các mốc RAM và đĩa lấy từ `core/ecomweb/docs/system-requirements.md`, phần tóm tắt, chế độ ít RAM và đĩa. CLI giữ các mốc này trong mã để gói npm chạy được độc lập. Kết quả và trợ giúp dùng tiếng Việt theo các lệnh hiện có.

`install` tái sử dụng các mục RAM, Docker và cổng trước cả khi tra phiên bản trên Store. Cài Docker kiểm tra hai cổng công khai được chọn, kể cả khi dùng `--http-port` hay `--https-port`. Cài systemd kiểm tra cổng của Caddy theo chế độ cài, kể cả `--url` / `--port` và `--no-caddy`. Mục `!` cho phép tiếp tục, mục `✗` dừng lệnh và có hướng dẫn xử lý.

## Kiểm thử

Toàn bộ bộ test SDK đạt **404/404**, gồm 393 ca sẵn có và 11 ca mới. `node scripts/test.mjs` chạy với hai điều chỉnh môi trường của sandbox. Runner mặc định gặp `EPERM` khi đặt đầu ra esbuild qua symlink `node_modules`, nên một preload tạm chuyển riêng lời gọi `mkdtempSync` của runner sang worktree. NuGet gặp lỗi chứng chỉ khi truy cập nuget.org, nên test build plugin dùng gói SDK từ feed đi kèm và lấy các phụ thuộc còn lại từ kho NuGet cục bộ đã có. Runner, cấu hình NuGet của repo và kho cục bộ đều giữ nguyên.

```bash
NODE_OPTIONS=--require=/private/tmp/ecomweb-doctor-test-preload.cjs \
  RestoreSources=".ecomweb/nuget;$HOME/.nuget/packages" \
  node scripts/test.mjs
```

Các ca mới tiêm kết quả Docker, .NET và các phép kiểm máy. Chúng bao phủ Docker thiếu, daemon tắt, Compose cũ, RAM thiếu, swap, đĩa Docker Desktop, cổng bận, Node cũ, dự án plugin, lỗi mạng và việc `install` dừng trước Store. Nhánh Linux và Windows được kiểm tra bằng dữ liệu giả lập. Hai lệnh dưới đây chạy thực tế trên macOS 15.3.1 với Docker Desktop đã chạy sẵn.

### `node packages/create-ecomweb/bin/ecomweb.mjs doctor`

Mã thoát **1** do cổng 80 đang bận.

```text
✓ Node.js 20.19.5 (yêu cầu >=20)
✓ Docker CLI — Docker version 29.6.2, build dfc4efb
✓ Docker daemon đang chạy
✓ Docker Compose — 5.3.1
✓ RAM Docker — 5.8 GB
✓ Đĩa chứa dữ liệu Docker Desktop — còn 752.1 GB trên ổ lưu trữ
✓ RAM máy — 16.0 GB
✗ Cổng TCP 80 đang được dùng — Tìm dịch vụ bằng lsof -nP -iTCP:80 -sTCP:LISTEN, rồi dừng dịch vụ đó.
✓ Cổng TCP 443 đang trống
✓ Cổng TCP 8080 đang trống
✓ Kết nối Store — https://store.ecomcx.com
✓ Kết nối registry npm — https://registry.npmjs.org
```

### `node packages/create-ecomweb/bin/ecomweb.mjs doctor --json`

Mã thoát **1**. Kết quả JSON khớp toàn bộ các mục ở trên.

```json
{
  "checks": [
    {
      "id": "node",
      "status": "ok",
      "message": "Node.js 20.19.5 (yêu cầu >=20)"
    },
    {
      "id": "docker-cli",
      "status": "ok",
      "message": "Docker CLI — Docker version 29.6.2, build dfc4efb"
    },
    {
      "id": "docker-daemon",
      "status": "ok",
      "message": "Docker daemon đang chạy"
    },
    {
      "id": "docker-compose",
      "status": "ok",
      "message": "Docker Compose — 5.3.1"
    },
    {
      "id": "docker-ram",
      "status": "ok",
      "message": "RAM Docker — 5.8 GB"
    },
    {
      "id": "docker-disk",
      "status": "ok",
      "message": "Đĩa chứa dữ liệu Docker Desktop — còn 752.1 GB trên ổ lưu trữ"
    },
    {
      "id": "host-ram",
      "status": "ok",
      "message": "RAM máy — 16.0 GB"
    },
    {
      "id": "port-80",
      "status": "fail",
      "message": "Cổng TCP 80 đang được dùng",
      "fix": "Tìm dịch vụ bằng lsof -nP -iTCP:80 -sTCP:LISTEN, rồi dừng dịch vụ đó."
    },
    {
      "id": "port-443",
      "status": "ok",
      "message": "Cổng TCP 443 đang trống"
    },
    {
      "id": "port-8080",
      "status": "ok",
      "message": "Cổng TCP 8080 đang trống"
    },
    {
      "id": "store",
      "status": "ok",
      "message": "Kết nối Store — https://store.ecomcx.com"
    },
    {
      "id": "npm",
      "status": "ok",
      "message": "Kết nối registry npm — https://registry.npmjs.org"
    }
  ],
  "exitCode": 1
}
```

## Danh sách tệp và cách chia commit

| Commit đề xuất | Tệp trong `packages/create-ecomweb/` |
|---|---|
| `feat(create-ecomweb): add doctor command` | `bin/ecomweb.mjs`, `lib/doctor.mjs`, `lib/env-ports.mjs`, `lib/env.mjs`, `lib/npm.mjs`, `test/doctor.test.ts` |
| `feat(create-ecomweb): check installation prerequisites before download` | `lib/install.mjs`, `test/install.test.ts` |
| `docs(create-ecomweb): document doctor and verification` | `README.md`, `DOCTOR.md` |

Thay đổi để ở worktree `feat/doctor` theo yêu cầu. Repo core chỉ được đọc. Symlink `node_modules` được giữ nguyên và không có Docker stack nào được dựng.
