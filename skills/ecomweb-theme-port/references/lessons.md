# Bài học từ các lượt chuyển theme

## Cách cập nhật sau mỗi lượt

1. Lấy các route không đạt hoặc chưa kiểm từ báo cáo và đối chiếu DOM, ảnh, log HTTP hoặc kết quả chạy lại. Ghi ngày, loại nguồn, phiên bản CMS/SDK/plugin, lệnh và bằng chứng. Khi nhận kết luận từ agent khác, xác nhận lại trước khi đưa vào hướng dẫn dùng chung.
2. Ghi nguyên nhân và phạm vi ảnh hưởng trong `port/PROGRESS.md`. Dùng nhóm dữ liệu demo, theme/CSS, công cụ, nguồn hoặc môi trường để chọn chỗ sửa. Một route có thể có nhiều nguyên nhân.
3. Cập nhật hướng dẫn ở đúng bước. Nếu lỗi nằm trong script, giữ đầu vào tối thiểu để tái hiện, sửa công cụ và chạy ca hồi quy. Ghi trạng thái **đã áp dụng**, **chờ sửa** hoặc **cần xác minh** cùng kết quả kiểm. Hợp nhất bài học trùng ở các lượt sau. Sai lệch chỉ xảy ra ở một theme được giữ trong hồ sơ của theme đó.

## Brandstore và Classic Blog · 02/12/2026

| Bài học | Bằng chứng | Xử lý trong skill |
|---|---|---|
| Nhập đủ số bản ghi vẫn thiếu dữ liệu so hình | Classic Blog nhập 13 bài nhưng nội dung bài mẫu bị rút gọn, tìm kiếm đích trả 13 kết quả so với 3 của nguồn. Brandstore có 31 sản phẩm nhưng featured, thứ tự và ảnh trên các trang khác kỳ vọng. | **Đã áp dụng.** Bảng dữ liệu theo route, bộ nhập lại được và kiểm xuất bản/hiển thị trước khi đọc pixel diff. Xem [demo-data.md](demo-data.md). |
| Trang nguồn có thể trả nội dung của route khác | Checkout Brandstore chuyển 302 về giỏ. Classic Blog trả lặp danh sách ở trang 2. | **Đã áp dụng.** Ghi URL cuối và trạng thái, đánh dấu thiếu bản chuẩn khi nội dung không đại diện cho route cần so. |
| CSS inline có thể riêng theo template | Brandstore thiếu CSS Customizer từ `/store/`. Ở desktop, sidebar/thẻ lệch 600/115 px so với 330/245 px của nguồn. Nạp đúng inline CSS đã khôi phục kích thước này. | **Đã áp dụng.** Rà CSS theo từng template, so kích thước thật trước/sau ở ba breakpoint. Xem [sources.md](sources.md). |
| Kiểm tĩnh và kiểm trực tiếp cho kết luận khác nhau | Cả hai đạt kiểm tĩnh 21/21. Cả hai chưa đạt kiểm trực tiếp. | **Đã áp dụng.** Báo cáo riêng và kiểm dữ liệu/CSS theo từng route. Xem [parity-loop.md](parity-loop.md). |
| Endpoint kiểm CMS thay đổi theo phiên bản | Báo cáo Classic Blog ghi CMS 1.43 trả 405 với GET menu theo ID và 404 với đường options ACF mà verify gọi. Brandstore cũng báo lỗi đường options ACF. | **Chờ sửa công cụ.** Xác minh từ mã/API đúng phiên bản, thêm ca đọc, thay đổi và khôi phục trước khi coi đã tương thích. |
| Công cụ phụ có thể báo lỗi trước khi theme được đo | Classic Blog gặp `skipTop is not defined` trong compare-live và import ảnh sai khi `--name` khác basename của `--out`. | **Đã áp dụng.** Sửa hai công cụ, kiểm đường import bằng `html2jsx-test.mjs` và chạy compare-live với hai trang local khác nhau ở 100 px đầu. Xem [parity-loop.md](parity-loop.md) và [jsx.md](jsx.md). |

## Quy tắc clone theme áp dụng chung · 02/12/2026

Các quy tắc dưới đây áp dụng cho mọi theme clone. Ca audit dùng để phát hiện lỗi, còn tên route, selector, sản phẩm và layout cụ thể chỉ được giữ trong hồ sơ audit của theme.

| Bài học | Quy tắc dùng chung | Trạng thái |
|---|---|---|
| DOM ban đầu có thể tồn tại nhưng tương tác không hoạt động | Lập ma trận template × viewport × state, rồi bấm tab, slider, menu, filter, gallery và modal. Chụp trạng thái sau thao tác và kiểm dữ liệu đã đổi. | **Đã áp dụng** ở Inspect/Verify |
| Archive có thể trộn số trang và tải thêm | Xác định pagination contract theo từng route. So page 1/page 2, URL, số mục và hành vi cuối danh sách. Không tự thêm cơ chế khác với nguồn. | **Đã áp dụng** ở Port/Verify |
| Sidebar có thể trôi sai khi cuộn | Đo computed position và điểm dừng của sidebar từ đầu tới cuối ở desktop, rồi kiểm mobile drawer/filter riêng. | **Đã áp dụng** ở Port/Verify |
| Nguồn có nhiều biến thể shop, product và blog | Sinh ma trận variant → route/query → template/config. Chỉ đạt khi mọi biến thể trong phạm vi có lựa chọn và render đúng. | **Đã áp dụng** ở Inspect/Confirm/Verify |
| Dữ liệu tenant khác có thể lọt vào tab, filter hoặc sidebar | Gắn provenance cho seed và kiểm cả SSR lẫn hydration. Bản ghi ngoài phạm vi giữ trạng thái CHƯA ĐẠT. | **Đã áp dụng** ở demo-data/Verify |
| Hash/route có thể thay đổi sai khi click tab hoặc filter | Bản clone có `#tab-...` và nhảy vị trí dù nguồn chỉ đổi panel nội bộ; reload sau filter cũng bị bỏ sót nếu chỉ kiểm DOM cuối. | **Đã áp dụng** ở parity/Verify: lưu URL trước-sau, navigation count, scrollY, fingerprint panel/card và ảnh sau click; chỉ chấp nhận URL contract giống nguồn. |
| Có thể nhầm “có dots” với slider hoạt động | Clone có 3 nút slide nhưng chỉ render một slide trong DOM. | **Đã áp dụng** ở parity/Verify: kiểm từng slide bằng click dot/prev/next, text/ảnh/CTA và trạng thái active sau hydration. |
| Sai khoảng cách/kiểu chữ dù asset và DOM đều có | Hero và marquee có thể lệch chiều cao, vị trí text, line-height, letter-spacing, container và nhịp animation; kiểm bằng mắt ở một viewport bỏ sót. | **Đã áp dụng** ở parity/Verify: chụp cùng viewport, tắt overlay ngoài theme, lưu computed style + bounding-box từng section và diff ở 1440/390. |
| Menu mega và icon fallback thường bị giản lược | Xác định menu mặc định từ nguồn, nối cây thật từ CMS, kiểm hover/focus/click/Escape và asset icon ở hai viewport. Placeholder rỗng không đạt. | **Đã áp dụng** ở Inspect/Port/Verify |
