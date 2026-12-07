# Dữ liệu demo cho nghiệm thu theme

Mục tiêu là tái hiện dữ liệu và trạng thái hiển thị của từng route trong phạm vi đã chốt. Một bản demo đủ số bài hoặc sản phẩm vẫn có thể lệch nếu nhập sai thứ tự, ảnh, nội dung hoặc điều kiện lọc.

## Lập bảng từ nguồn

Ghi một dòng cho mỗi route và trạng thái được kiểm, kể cả truy vấn tìm kiếm, lọc, phân trang, giỏ rỗng và giỏ có hàng nếu thuộc phạm vi. Nguồn có thể là dữ liệu xuất sẵn hoặc DOM và ảnh đã chụp. Ghi URL cuối sau chuyển hướng và đường dẫn đến bằng chứng. Ghi rõ khi dữ liệu nguồn không quan sát được, bị lỗi hoặc tài sản cần thay vì quyền sử dụng.

| Loại | Dữ liệu cần đối chiếu |
|---|---|
| Dùng chung | Locale, logo, ảnh đúng tỉ lệ/crop, thứ tự và cấp con của menu, ACF theo trang cài đặt và locale, widget, form và plugin đang bật. |
| Danh sách blog | Slug, chuyên mục/thẻ/tác giả, tập bài xuất hiện và thứ tự, bài ghim nếu có, ảnh và đoạn trích, tổng kết quả, số bài mỗi trang, nội dung từng trang và truy vấn tìm kiếm đã chọn. |
| Chi tiết bài | Slug, ảnh đại diện, thời gian/tác giả, nội dung đầy đủ theo thứ tự khối, định dạng thực tế như trích dẫn, danh sách, gallery và phần bình luận thuộc phạm vi. |
| Danh sách sản phẩm | Sản phẩm và thứ tự ở từng trang, nhóm featured/best sellers, danh mục, ảnh, giá, trạng thái giảm giá, tồn kho, thuộc tính và kết quả của bộ lọc/sắp xếp/tìm kiếm đã chọn. |
| Chi tiết sản phẩm | Biến thể, thuộc tính, ảnh chính và ảnh phụ, giá và tồn kho từng biến thể, mô tả/tab, sản phẩm liên quan đã quan sát. |
| Archive và layout | Kiểu phân trang của từng route, tổng mục, số mục mỗi trang, query kích hoạt layout, số cột, sidebar, thứ tự và trạng thái sau scroll. |
| Giỏ và checkout | Sản phẩm/biến thể, số lượng, tiền tệ, trạng thái phiên và trường/thông báo cần kiểm. Dùng giao dịch thử trên CMS riêng. Nếu checkout nguồn chuyển sang giỏ, ghi thiếu bản chuẩn ảnh và kiểm chức năng đích riêng khi môi trường cho phép. |

## Chuẩn bị bộ nhập lại được

1. Tạo CMS Ecomweb thử riêng và xác định phiên bản CMS, theme, plugin, locale. Kiểm khả năng build và bật plugin trước khi nhập hàng loạt. Ghi lỗi hạ tầng như thiếu RAM riêng trong PROGRESS.
2. Lưu dưới `port/demo/` bảng đối chiếu và bộ dữ liệu hoặc lệnh nhập lại thực tế. Tận dụng dữ liệu xuất có sẵn, API hay trình nhập CMS tương ứng với phiên bản đang chạy. Lưu nguồn hoặc cách lấy lại tài sản. Giữ token và mật khẩu trong môi trường chạy. Dùng dữ liệu mẫu được phép sử dụng và tài khoản thử.
3. Nhập media, phân loại và bản ghi phụ thuộc trước, rồi nhập bài/sản phẩm, trang, menu, ACF và form. Giữ slug, liên kết quan hệ và trạng thái xuất bản. Khi có bộ nhập tự động, chạy lại trên cùng CMS thử theo khóa ổn định để cập nhật bản ghi mẫu hoặc dùng CMS thử mới. Kiểm tổng bản ghi sau khi nhập, tránh nhân đôi hoặc dùng nhầm dữ liệu mặc định.
4. Mở frontend với locale và trạng thái tương ứng, ưu tiên phiên khách. Kiểm HTTP, URL cuối, đúng template/khối, dữ liệu đã xuất bản, tác vụ tương tác và danh sách theo thứ tự. Đọc giá trị menu/ACF trên trang, kiểm request ảnh/font và kích thước cần giữ. Mã HTTP 200 và số lượng bản ghi chỉ là một phần của phép kiểm.
5. Kiểm tra dữ liệu theo provenance. Mọi sản phẩm, bài viết, term, menu item và media dùng cho route phải thuộc bộ seed hoặc nguồn đã xác định của theme. Gắn cờ khi bản ghi từ tenant khác lọt vào SSR, hydration, filter, tab hoặc sidebar.

## Ghi mức sẵn sàng trước khi so ảnh

Lưu `port/demo/checks.md` cùng bằng chứng trong cùng lượt. Với mỗi route, ghi nguồn/đích, điều kiện phiên và query, dữ liệu kỳ vọng, dữ liệu thực tế và một trong các kết quả sau:

- **Đủ dữ liệu** khi tập mục, thứ tự, nội dung ảnh/chữ, trạng thái và route quan trọng đã khớp kỳ vọng.
- **Lệch dữ liệu** khi số lượng, nội dung, ảnh, biến thể, thứ tự hoặc trạng thái khác. Sửa dữ liệu nhập hoặc nối dữ liệu của theme, rồi kiểm lại route trước khi điều chỉnh CSS vì chênh lệch đó.
- **Thiếu bản chuẩn** khi nguồn chuyển hướng, trả lỗi, lặp danh sách giữa các trang hoặc không quan sát được trạng thái cần so. Ghi bằng chứng và phần có thể kiểm chức năng trên đích. Giữ phép so ảnh tương ứng ở trạng thái chưa kiểm cho tới khi có bản chuẩn phù hợp.
- **Chặn bởi môi trường** khi CMS thử thiếu tài nguyên, plugin, quyền hoặc endpoint phù hợp. Ghi lỗi thực tế và phép đo bị ảnh hưởng. Giữ bằng chứng khác đã kiểm được.

Chạy lại bảng sau mỗi lần nhập lại hoặc đổi dữ liệu. Giữ ngưỡng verify chuẩn. Khi còn khác dữ liệu, dùng computed style và so từng vùng để khoanh lỗi CSS, ghi rõ đây là kết quả chẩn đoán. Lưu `verify-port.json` và `verify-live.json` riêng để lượt kiểm tĩnh sau cùng không ghi đè kết quả trực tiếp.

Với archive, lưu bằng chứng của page 1, page 2 và thao tác cuối danh sách. Nếu nguồn chỉ có pagination mà bản đích tự tải thêm, đánh dấu **Lệch hành vi** dù lưới sản phẩm ban đầu giống nhau. Với layout config, lưu bảng `variant → route/query → template → expected class/layout` và kiểm từng biến thể trước khi đạt.
