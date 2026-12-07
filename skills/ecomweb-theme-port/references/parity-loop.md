# Vòng đo đạt/không đạt — làm sao để con số có nghĩa

Đọc khi verify báo lệch. `compare.mjs` so hai snapshot cùng một trạng thái; file này nói cách
giữ hai bên ở CÙNG trạng thái, vì phần lớn thời gian mất ở chỗ **đo sai** chứ không phải sửa sai.

Công cụ đi kèm: `scripts/compare-live.mjs` (chụp + đồng bộ slider + diff, in % và 5 dải lệch nặng nhất).

---

## 0. Thứ tự chuẩn khi một trang còn lệch

```bash
node $SKILL/scripts/compare-live.mjs --orig <url-gốc> --clone <url-theme> --widths 1440 --out port/cmp/<trang>
```
`compare-live.mjs` mặc định so từ đầu ảnh. `--skip-top` chỉ dùng để chẩn đoán một vùng. Nếu công cụ phụ gặp lỗi, lưu bằng chứng và dùng bản chụp từ `snapshot.mjs` với `compare.mjs`. Giữ đủ các kích thước và ngưỡng của `verify`.

1. Đọc **chiều cao hai bên** trước: lệch > 50px = thiếu/thừa khối, hoặc ảnh không có kích thước.
2. Rồi đọc 5 dải lệch nặng nhất (mỗi dải 200px). Dải nào cũng 90–100% thường là hai bên đang ở **trạng thái
   khác nhau** (slide khác, ảnh chưa tải, font chưa có) — không phải bố cục sai.
3. Sửa **một** nguyên nhân đứng đầu → đo lại; chạy hai lượt liền để biết biên độ nhiễu (thường ±1%).
4. Chạy **một** lượt đo tại một thời điểm: hai Chromium song song tranh CPU, số nhảy và dễ tưởng đã sửa hỏng.

## 1. Chọn bản chuẩn

Dùng site đang chạy nếu có thể. Đối với nguồn duy nhất là bản mirror, kiểm request lỗi và font trong
`meta.json`. Khôi phục tài nguyên còn thiếu rồi chụp lại để có ảnh và chuyển động làm căn cứ.

Trước khi so toàn trang, chuẩn bị trên CMS thử các slug, trạng thái giỏ, số lượng thẻ, menu, giá trị ACF và tỉ lệ ảnh tương ứng. Nếu đổi selector trong manifest sau khi chụp, chụp lại với selector đó trước khi chấm độ phủ khối. Ghi rõ chênh lệch dữ liệu và chênh lệch CSS trong báo cáo.

## 2. Đồng bộ slider theo TIÊU ĐỀ, không theo index

Carousel bản gốc tự chạy trong lúc trang tải, hai ảnh chụp rơi vào hai slide khác nhau. Cách đúng:
(1) tắt autoplay bản gốc (`$s.trigger("stop.owl.autoplay")`, `$s.data("owl.carousel").to(0,0)`);
(2) đọc **tiêu đề slide đang hiện**; (3) bên theme tìm slide cùng tiêu đề rồi bấm đúng chấm đó.

**Không dùng index**: owl/slick nhân bản item khi `loop: true` nên `.owl-item[4]` có thể là slide 2 — đo
bằng index từng cho “slide gốc = 4” trên carousel chỉ có 3 slide.

### Kiểm chuyển cảnh

Dùng một lượt riêng với autoplay bật để kiểm chu kỳ thật. Với điều khiển có trong nguồn, thử thêm nút, chấm điều hướng hoặc vuốt trên thiết bị tương ứng. Đặt hai bên ở cùng slide ban đầu, viewport và chế độ giảm chuyển động. Nếu carousel nguồn khởi tạo muộn, thử tương tác hoặc cuộn nhẹ rồi chờ instance của thư viện sẵn sàng trước khi kết luận thiếu bản chuẩn. Ghi mốc thao tác, thời điểm ảnh và chữ bắt đầu và kết thúc chuyển động, trạng thái hiển thị và chỉ báo đang chọn. Khi báo cáo JSON lấy mẫu thưa bỏ lỡ quá trình chuyển cảnh, đo thêm `opacity`, `transform` và thời lượng animation của từng lớp quanh mốc thao tác.

Khi cần cho người duyệt xem chênh lệch, đính kèm hai clip ngắn cùng vùng cắt của nguồn và CMS. Dùng GIF cho đoạn ngắn cần xem nhanh hoặc WebM cho đoạn dài hơn. Lưu đường dẫn bằng chứng trong báo cáo của khối và giữ kết quả đo trong báo cáo motion.

## 3. Chờ đúng thứ trước khi chụp

- `waitUntil: "load"`, đừng `networkidle` (trang demo có tracking/AJAX chạy mãi → treo 5–10 phút).
- chờ carousel khởi tạo: `window.jQuery && jQuery(".js-slider-carousel").data("owl.carousel")`.
- chờ ảnh hero: `img.complete && img.naturalWidth > 0`; thiếu bước này bên chậm hơn ra khung trống và dải
  0–1000px báo ~100% khác.
- mọi `Promise` chờ ảnh phải **có timeout**: `img.decode()` của một ảnh lỗi không bao giờ resolve
  (`Promise.race`) — thiếu timeout là treo cả lượt đo, không có thông báo.
- cuộn hết trang (lazyload) rồi về đầu trước khi chụp full page.

## 4. So khối theo `data-id`, không theo thứ tự DOM

Theme luôn có thêm khung bao của layout nên `querySelectorAll(".elementor-top-section")` hai bên lệch nhau
một phần tử → so theo index cho ra Δ hàng nghìn px vô nghĩa. Khớp theo `data-id` (giữ nguyên từ bản gốc)
rồi mới so `y`/`h`.

## 5. Ảnh: khớp đúng biến thể, đừng để CMS nén lại

- Bản gốc có `srcset` nên **paint bản nhỏ hơn** (`…-2048x1097.jpg` ở 1920, `…-1520x814.jpg` ở 1440,
  `…-460x920` ở 390). Dùng ảnh full-size cho theme → resample khác nhau, dải ảnh lệch 20–40% dù khung khớp
  tuyệt đối. Đọc `img.currentSrc` + `naturalWidth` của bản gốc, tải đúng biến thể đó, gắn `srcSet`/`sizes`.
- CMS mặc định **chuyển ảnh sang WebP quality 80** (`media_webp_only`, `media_webp_quality`). Ảnh chân
  dung/texture bị nén lại → band ảnh 20–30%. Theme cần khớp 1:1: đặt `media_webp_only=false`,
  `media_webp_quality=95` trên CMS thử nếu có quyền ghi cài đặt, rồi upload lại.
- Ảnh nền khai trong CSS cũng phải đổi sang media CMS; `url()` tương đối trỏ file không tồn tại làm
  **build 500 toàn site** (Next fail cả import graph) → quét `url(` trong `*.css` trước khi pack.

## 6. Phân loại trước khi cố sửa: bố cục hay nội dung

Trang danh sách thường lệch 50–65% chỉ vì **dữ liệu**: bản mẫu có 22 sản phẩm, CMS có 8; bản mẫu có 2 món
trong giỏ, theme trống; `/checkout/` của bản mẫu là trang chuyển hướng 797 byte. Trước khi sửa: so **khung**
(header, breadcrumb, page-header, sidebar, toolbar, phân trang) và `y`/`h` của section; nếu khung khớp và chỉ
khác phần tử lặp → ghi vào báo cáo là khác nội dung, đừng bóp CSS cho khớp ảnh chụp (sẽ hỏng khi chủ shop
nhập đủ sản phẩm). Dùng `--skip-top` để chẩn đoán một vùng. Verify luôn đo toàn trang ở ngưỡng cố định. Khi dữ liệu khác, nhập đúng dữ liệu mẫu và đo lại.

## 7. Template theo TỪNG trang — header/footer không phải lúc nào cũng một bản

Elementor có thể dùng **template khác nhau cho từng trang** (gặp thật: footer `elementor-57` nền đen cho mọi
trang, `elementor-1052` nền trắng cho riêng trang dịch vụ). Dấu hiệu: chữ footer giống hệt nhưng nền/màu khác
và cả dải cuối trang báo 99%. Cách sửa: đọc khung bao của section footer trong DOM **từng trang**, thấy
`elementor-<id>` khác nhau → port CSS của template đó (`post-<id>.css`) và cho component footer chọn khung
bao theo slug trang.

## 8. Kiểm tra bằng grep: `grep -c` đếm DÒNG, không đếm lần xuất hiện

HTML của Next nằm trên **một dòng**, nên `grep -c "c-product-grid__item"` trả `1` dù trang có 90 thẻ — và
`0` khi class chỉ được thêm bằng JS. Dùng `grep -o … | wc -l` hoặc đếm trong Python. Đã từng kết luận sai
“trang không có sản phẩm” chỉ vì lỗi đếm này.

## 9. Deploy theme rồi đo: 200 chưa phải là bản mới

Sau `pack` + upload, site **cũ** vẫn trả 200 trong lúc Next build lại (~40–60s). Chờ tới khi HTML phục vụ có
**marker của thay đổi vừa làm** (một URL ảnh mới, một chuỗi trong SSR) rồi mới chụp — đừng đo ngay sau upload
rồi kết luận “sửa không ăn”. Marker phải là chuỗi có trong SSR, không phải class do JS thêm.

## 10. Bốn dấu hiệu từ ca LUCHIANA

| Dấu hiệu | Nguyên nhân | Cách xử lý |
|---|---|---|
| Dải hero 0–1000px khác gần hết dù chiều cao khớp | Chụp hai slide do autoplay | So đồng bộ bằng `compare-live.mjs`, khớp tiêu đề, đợi `naturalWidth > 0` |
| Vùng ảnh lệch 20–40% dù khung khớp | Chọn sai biến thể ảnh hoặc CMS nén lại ảnh | Dùng `currentSrc` và `naturalWidth`, kiểm cấu hình WebP trên CMS thử |
| Chỉ một trang lệch cả footer | Elementor dùng template footer riêng cho trang đó | Lấy `post-<id>.css` tương ứng và chọn khung footer theo trang |
| Đếm class bằng `grep -c` chỉ ra 0 hoặc 1 | Next thường trả HTML trên một dòng | Dùng `rg -o` hoặc đếm DOM |

Verify chấm tối đa 5% điểm ảnh khác mỗi độ rộng, lệch chiều cao tối đa 2px, đủ font, không
cuộn ngang, và không lỗi request/console thuộc lượt đo. Chi tiết cách chấm nằm trong verify.json.
