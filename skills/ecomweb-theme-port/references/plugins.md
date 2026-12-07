# Plugin và quyết định của người dùng

`scripts/feature-map.json` dựa trên manifest, README và mã frontend/backend của plugin. FEATURES ghi thêm
phiên bản Store và trạng thái đang bật nếu đọc được API. `ecomcx-shop-extras` có ba tích hợp đang dùng được.

| Tính năng | Gọi từ theme |
|---|---|
| Wishlist | `[wishlist]` hoặc `window.ecomcx.wishlist` |
| So sánh | `[compare]` hoặc `window.ecomcx.compare` |
| Đánh giá | `[product-reviews]` hoặc `window.ecomcx.reviews` |
| Xem nhanh | Bản 1.2.3 có công tắc. Với `theme-only`, dùng dữ liệu sản phẩm CMS cho modal |
| Bán hàng | `ecomcx-ecommerce`, `getPlugin(...).getPaths()`, `window.ecomcx.cart`, `[cart]`, `[checkout]`, `[account]` |
| Form | `ecx-contact-form`, `[contact-form id="…"]` hoặc `getPlugin(...).ContactForm` |

## Hỏi và lưu câu trả lời

Gửi danh sách tính năng trong FEATURES cùng mức đáp ứng và slug plugin. Hỏi từng tính năng còn mơ hồ
và kiểu trang chủ. Nếu người dùng trả lời thiếu, hỏi phần còn thiếu. Chỉ ghi quyết định được xác nhận.
Mẫu `port/decisions.json` có ID bằng ID trong manifest.

```json
{
  "homepage": "locked",
  "confirmedAt": "2026-11-26T09:30:00+07:00",
  "features": {
    "custom-fields": { "action": "install", "plugin": "ecomcx-custom-fields", "at": "2026-11-26T09:30:00+07:00" },
    "quickview": { "action": "theme-only", "at": "2026-11-26T09:30:00+07:00" },
    "newsletter": { "action": "drop", "at": "2026-11-26T09:30:00+07:00" },
    "live-search": { "action": "new-plugin", "at": "2026-11-26T09:30:00+07:00" }
  },
  "scopeReviewed": true,
  "variants": {
    "shop": "https://demo.example.com/shop/"
  }
}
```

`scopeReviewed` bắt buộc khi manifest có `limited`, `samples` hoặc `skipped`: chỉ ghi `true` sau khi người dùng đồng ý phạm vi. `variants` chỉ cần khi manifest có biến thể (cùng đường dẫn, khác query như `?set=5`). Khoá là ID trang trong manifest, giá trị là URL người dùng chọn: URL của trang đang port thì giữ nguyên; URL biến thể thì chạy lại `inspect.mjs … --refresh --variant <URL>` rồi hỏi lại.

- `install` ghi phiên bản tương thích vào `theme.json` và bật plugin đã chọn trên CMS thử.
- `theme-only` dùng dữ liệu CMS sẵn có để thực hiện tính năng trong theme và cập nhật phương án dữ liệu trong manifest.
- `drop` bỏ markup và liên kết khối gốc với ID tính năng để verify kiểm phạm vi. Chênh ảnh của phần đã bỏ vẫn đi vào kết quả toàn trang. Muốn so một nguồn đã bỏ phần đó, dùng bản mẫu tương ứng và chụp lại.
- `new-plugin` cần đặc tả được duyệt và plugin được triển khai riêng. Để báo đạt, verify cần thấy slug đã khai trong theme và plugin đang bật.

## Mẫu đặc tả plugin mới: `port/PLUGIN-<tên>.md`

```markdown
# Plugin <Tên> (`ecx-<slug>`)

## Vì sao
Site gốc có <tính năng> ở <trang>; Store chưa có. Người dùng chọn (c) ngày <ngày>.

## Chức năng (bản đầu, nhỏ nhất đủ dùng)
- …
## Không làm ở bản đầu
- …
## Dữ liệu
- Bảng / meta: …  (migration không dùng '{}', dùng jsonb_build_object())
## Theme dùng thế nào
- Server: `getPlugin("ecx-<slug>")` → `{ … }`
- Trình duyệt: `window.ecomcx.<api>` + sự kiện `ecx:<sự kiện>`
- Markup gốc của theme giữ nguyên; plugin không tự vẽ giao diện trên site (hoặc có shortcode mặc định `[<tên>]`)
## Admin
- Trang …, quyền …
## Phụ thuộc
- ecomweb ≥ …, ecomcx-ecommerce ≥ … (nếu cần)
## Kiểm thử
- …
## Ước lượng
- … file, … ngày
```
Viết plugin: `npx @ecomcx/create-ecomweb plugin "<Tên>" --admin --frontend --tests`, theo skill `ecomweb-cms-extensions` (nếu có) và README của `@ecomcx/create-ecomweb`. Plugin là gói riêng, không đặt trong thư mục theme.
