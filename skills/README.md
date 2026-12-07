# Skill cho agent

[ecomweb-theme-port v3](ecomweb-theme-port/SKILL.md) chuyển website thành theme Ecomweb theo bốn bước inspect, confirm, port và verify. Ví dụ **chuyển https://demo.example thành theme my-shop**. Người dùng chọn plugin và kiểu trang chủ ở bước confirm. Kết quả cuối lấy từ script verify.

## Cài bằng symlink

Chạy từ thư mục gốc repo SDK. Repo giữ bản nguồn của skill cho cả hai agent. Nếu đã có thư mục cài riêng, chuyển bản cũ ra ngoài thư mục tra cứu skill trước khi tạo symlink.

```sh
skill_dir="$(pwd -P)/skills/ecomweb-theme-port"

mkdir -p ~/.claude/skills ~/.hermes/skills/software-development
ln -s "$skill_dir" ~/.claude/skills/ecomweb-theme-port
ln -s "$skill_dir" ~/.hermes/skills/software-development/ecomweb-theme-port

cd "$skill_dir/scripts"
npm ci
npm run setup
npm test
```

Claude Code cũng có thể dùng symlink ở `<dự án>/.claude/skills/ecomweb-theme-port` nếu chỉ muốn bật cho một dự án. Kiểm tra skill được nạp sau khi mở phiên mới. Với Hermes phiên bản bỏ qua symlink thư mục, thêm đường dẫn `<repo>/skills` vào `skills.external_dirs` trong cấu hình Hermes để đọc cùng bản nguồn. Cần Node.js 20 trở lên. [Cấu hình thư mục skill ngoài của Hermes](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills#external-skill-directories).

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `SKILL.md` | Luồng công việc và lệnh qua từng bước |
| `references/` | CMS, plugin, HTML→JSX, nguồn, adapter và cách chẩn đoán độ lệch |
| `kit/` | Adapter Swiper, khung vòng đời và component hiệu ứng |
| `scripts/` | Inspect, brief, confirm, verify, thao tác ảnh/CSS/JSX và phép đo |
| `scripts/fixtures/` | Ca hồi quy tối giản của verify |

Mỗi theme lưu manifest, brief, lựa chọn plugin, tiến độ và báo cáo trong `port/`. Chạy các test công cụ không cần Chromium bằng `npm run test:static` trong `scripts/`. Kiểm tĩnh một theme cũ bằng `node skills/ecomweb-theme-port/scripts/verify.mjs <theme>`. Báo cáo mặc định là `<theme>/port/verify.json`. Dùng `--out <report.json>` khi cần đổi đường dẫn. Thêm `--cms <url> --site <url>` để đo trên CMS thử. Cách chuẩn bị token, locale và dữ liệu mẫu nằm trong SKILL.md.
