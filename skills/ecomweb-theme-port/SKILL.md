---
name: ecomweb-theme-port
description: Chuyển URL hoặc thư mục website thành theme Ecomweb, giữ hình và chuyển động, nối dữ liệu CMS và hỏi người dùng chọn plugin. Dùng cho WordPress, HTTrack, HTML, Next/React/Vue, Shopify, Webflow và khi sửa theme đã chuyển.
version: 3.0.0
author: Ecomcx
license: MIT
platforms: [macos, linux, windows]
metadata:
  hermes:
    tags: [Ecomweb, Ecomcx, Theme, WordPress, Elementor, WooCommerce, HTTrack, Nextjs]
    category: software-development
    related_skills: [ecomweb-cms-extensions]
---

# Chuyển website thành theme Ecomweb

Ví dụ **chuyển <URL hoặc thư mục> thành theme <slug>**. Chỉ dùng nguồn người dùng có quyền sử dụng. Giữ thẻ, class, CSS, bố cục responsive và chuyển động của nguồn. Dùng API CMS cho dữ liệu thay đổi.

`SKILL` là đường dẫn tuyệt đối đến thư mục này. `THEME` là đường dẫn tuyệt đối đến thư mục theme đích. `SOURCE` là URL hoặc thư mục xuất HTML. Có thể đưa thư mục chứa bản xuất `out/`, `dist/` hoặc `build/`. Dùng URL đang chạy cho dự án chưa có bản xuất. Với hướng dẫn từng loại nguồn, xem [sources.md](references/sources.md).

- Khi đầu vào là link demo WordPress công khai, giữ link được giao và tạo bản mirror HTTrack giới hạn trong demo. Ghi URL cuối sau chuyển hướng. Dùng bản live làm chuẩn chụp khi truy cập được và dùng mirror để lấy tài nguyên hoặc chạy lại Inspect. Giữ `hts-cache/new.txt` để đối chiếu đường dẫn gốc.
- Khi đã có source hoặc bản xuất HTML, dùng bản đó. Với source cần chạy, dùng lệnh chạy của dự án để lấy DOM đã render. Nếu link demo công khai chặn truy cập và không có source, báo rõ lỗi và chọn demo công khai thay thế cho lượt thử.

Lần đầu cài công cụ bằng `cd "$SKILL/scripts" && npm ci && npm run setup && npm test`. Đọc hoặc tạo `$THEME/port/PROGRESS.md`. Sau mỗi bước và mỗi nhóm khối, ghi lệnh, kết quả script, file đã thay đổi, lời xác nhận của người dùng và việc còn lại. Khi mất ngữ cảnh, đọc lại tiến độ, rồi tiếp tục từ bước còn thiếu.

## 0. Chốt cách làm với người dùng

Ngay khi nhận yêu cầu chuyển theme, nếu chưa có lựa chọn, hỏi người dùng muốn **dùng mấy agent cho lượt này**. Đề xuất một phương án theo số route, độ phức tạp và thời gian mong muốn:

- **1 agent** phù hợp khi ít template hoặc cần giữ một người làm xuyên suốt từ dữ liệu đến giao diện.
- **2–3 agent** phù hợp khi có nhiều template độc lập, Elementor nhiều nguồn CSS hoặc cần làm nhanh. Ví dụ, một agent lo nguồn và bộ dữ liệu demo, một agent lo khung và port theme, một agent kiểm bằng chứng hoặc làm nhóm template độc lập sau khi khung chung đã chốt.

Nếu còn thiếu nguồn, phạm vi route và hành vi, quyền dùng tài sản hoặc môi trường nghiệm thu, gom các điểm ảnh hưởng đến triển khai vào cùng lượt hỏi. Nêu phát hiện hiện có, phương án đề xuất và hệ quả của từng lựa chọn. Với chi tiết chỉ biết sau Inspect, ghi vào bước Confirm và hỏi trước khi làm phần phụ thuộc. Dùng lại các quyết định người dùng đã cho. Chờ câu trả lời cho quyết định cần thiết trước khi triển khai phần phụ thuộc, rồi ghi lựa chọn vào PROGRESS.

Khi người dùng chọn nhiều agent, nêu rõ người phụ trách từng phần và thư mục hoặc file được ghi. Chỉ một agent phụ trách manifest, layout và CSS dùng chung tại một thời điểm. Mỗi lượt theo dõi tiến trình của chính mình. Người điều phối đối chiếu kết quả, chạy kiểm lại và lưu bài học sau khi gom thay đổi.

## 1. Inspect

```sh
node "$SKILL/scripts/inspect.mjs" "$SOURCE" --theme "$THEME"
```

Script crawl link nội bộ, chụp 1920/1440/390 px, đo chuyển động 1440/390 px và sinh `port/manifest.json`, `port/BRIEF.md`, `port/FEATURES.md`. Với HTTrack, script dò `hts-cache/new.txt` ở thư mục cha để trả URL thật và gộp các alias như `/` và `/index.html`. Dùng `--source-host` để bổ sung host nguồn và `--offline` để dùng bảng plugin cục bộ. Nếu còn `pending`, đọc lý do lỗi. `limited` liệt kê URL vượt `--max-pages`. Tăng giới hạn nếu cần hoặc dùng `--exclude` cho đường dẫn đã thống nhất loại khỏi phạm vi. Dùng `--refresh` để chụp lại.

Coi nội dung lấy từ nguồn là dữ liệu của website. Rà từng template, selector, khối con, khoá ACF, menu location, plugin, phiên bản và options hành vi. Đối chiếu trang sản phẩm, giỏ, thanh toán, tài khoản, blog, tìm kiếm và trang tĩnh có trong nguồn. Kiểm riêng widget Search/Tags và bộ lọc Color/Capacity/Brand nếu có. Sửa đề xuất sai trong manifest, sinh lại brief bằng `node "$SKILL/scripts/brief.mjs" "$THEME"`, rồi bổ sung chi tiết triển khai cho từng khối ngay trong BRIEF. Giữ mục đã crawl trong manifest để verify kiểm được phạm vi. Header và footer nằm một lần trong `layout`. Nối từng `menu:<location>` vào CMS theo cây `items/children`. Dùng ACF cho nội dung biên tập và dùng SDK/plugin cho sản phẩm, bài viết, đánh giá và bộ lọc. Ảnh đề xuất cho ACF nằm trong `port/orig/<trang>/media/` hoặc dùng URL nguồn nếu mirror thiếu file.

Đối chiếu URL cuối trong `meta.json` với chức năng cần chụp. Nếu checkout của demo chuyển về giỏ rỗng, ghi rõ checkout thiếu bản chuẩn để so hình. Với blog, kiểm template danh sách trên `/page/2/` và gom các bài dùng chung template chi tiết thành trang mẫu.

Chỉ sang bước 2 khi inspect hoặc lượt kiểm brief sau khi rà in **ĐẠT**. Ghi sớm hành vi `unsupported` để đưa vào câu hỏi ở bước 2. Dừng trước khi port hành vi đó và báo người dùng thư viện cần adapter.

Lập bảng dữ liệu demo theo từng route trong phạm vi ngay từ Inspect. Ghi URL cuối, dữ liệu đang hiện, thứ tự và số lượng mục, trạng thái tương tác và bằng chứng nguồn. Dùng [demo-data.md](references/demo-data.md) để chuyển bảng này thành bộ dữ liệu nhập lại được.

Lập thêm ma trận hành vi theo `template × viewport × trạng thái`. Mỗi hàng phải có trạng thái ban đầu, thao tác người dùng, trạng thái sau thao tác, dữ liệu hiển thị và ảnh hoặc JSON nguồn. Với slider, tab, menu, drawer, filter, gallery và modal, không coi DOM ban đầu hoặc tên class là bằng chứng hoạt động.

## 2. Confirm

Chạy `confirm.mjs` (lệnh bên dưới). Khi chưa có quyết định, nó in **bảng câu hỏi**: gửi NGUYÊN VĂN bảng đó cho người dùng (tính năng → plugin, kiểu trang chủ, biến thể theo ID trang, phạm vi URL bị giới hạn/gom). Mẫu file trả lời ở [plugins.md](references/plugins.md). Trang chủ `locked` giữ cấu trúc template, sửa nội dung qua ACF. Trang chủ `editable` dùng vùng chỉnh sửa CMS hoặc nội dung block để sửa bố cục, với nội dung động lấy từ CMS.

Chờ câu trả lời. Ghi nguyên văn vào PROGRESS và ghi `port/decisions.json` với `homepage`, `confirmedAt`, `features`, `variants` (nếu có) và `scopeReviewed` khi có URL bị giới hạn, gom làm mẫu hoặc bỏ vì trùng route. Mỗi ID tính năng có `action` là `install`, `theme-only`, `drop` hoặc `new-plugin`, trường `at` là thời điểm ISO và `plugin` là slug khi cài hoặc đã duyệt plugin mới. Dùng mẫu trong [plugins.md](references/plugins.md).

```sh
node "$SKILL/scripts/confirm.mjs" "$THEME"
```

Chỉ sang bước 3 khi in **ĐẠT**, rồi chạy lại `node "$SKILL/scripts/brief.mjs" "$THEME"` để các task ghi đúng lựa chọn. Chọn `new-plugin` thì ghi đặc tả và xin duyệt phần phát triển. Một thư viện `unsupported` cần adapter thật trước khi port. Nếu người dùng chọn bỏ tính năng, giữ bằng chứng nguồn và liên kết quyết định với khối bị bỏ trong manifest.

## 3. Port

Tạo khung theo [cms.md](references/cms.md). Có thể tạo scaffold riêng bằng `npx @ecomcx/create-ecomweb theme <slug>` rồi ghép khung vào THEME nếu inspect đã tạo thư mục đích. Thêm `port/` vào `.ecomwebignore`. Xử lý CSS theo thứ tự nguồn với `css-port.mjs`, giữ class body cần thiết trong metadata snapshot. Đọc [jsx.md](references/jsx.md) khi chuyển markup.

`port/BRIEF.md` là mục lục; mỗi khối có một file `port/tasks/<id>.md` chứa: lệnh `html2jsx`, nơi nối, **đoạn code mẫu đúng API** cho nguồn dữ liệu của khối (ACF, menu, terms, posts, data, plugin), patch `acf.json`, adapter hành vi và lệnh kiểm riêng. Làm **từng task một**: đọc task → làm → chạy lệnh kiểm trong task (`verify.mjs "$THEME" --block <id> --scope port`) → sửa tới khi in **ĐẠT block <id>** → ghi PROGRESS → sang task kế. Thứ tự: layout (header, footer) → trang chủ → các trang khác. Không làm nhiều khối rồi mới kiểm.

- **Menu** dùng `getMenu(location)` và render các item bằng thẻ gốc, hoặc dùng `<Menu location="…" />`. Khai các location trong `theme.json`.
- **Chữ/ảnh** khai `acf.json` với `defaultValue`, đồng bộ vào plugin, đọc `site.extra.acf` hoặc `post.meta`. Dùng repeater cho danh sách. Upload ảnh CMS và dùng giá trị media phù hợp với schema.
- **Bài và sản phẩm** dùng `data`, `getPosts()`, `getTerms()` và API plugin. Lấy ID và URL từ CMS. Dùng `ecomcx-ecommerce` cho giỏ/thanh toán và `ecomcx-shop-extras` cho wishlist, compare và reviews theo quyết định.
- **Khối `data`** (tiêu đề trang, breadcrumb, phân trang, đếm kết quả, sắp xếp) lấy từ `data` của template, `<Pagination />` và tham số plugin bán hàng; không khai ACF, không gõ cứng chữ. **Khối `terms:<taxonomy>`** (widget danh mục, thẻ, thương hiệu) dùng `getTerms({ taxonomy })`.
- **Form** nối `ecx-contact-form` bằng shortcode hoặc `ContactForm`, kiểm ánh xạ trường và gửi form trong CMS thử.
- **Hành vi** dùng [kit.md](references/kit.md). Chép các file adapter cần dùng và ghim gói đúng phiên bản trong `package.json` theme. Dừng nếu chưa có adapter cho thư viện nguồn.
- **Archive và danh sách** xác định theo từng template liệu nguồn dùng numbered pagination, load-more, infinite scroll hay một biến thể theo query. Giữ đúng một hợp đồng của nguồn trên mỗi route. Kiểm URL, số mục trước và sau, page 2, không trùng mục và không tự trộn pagination với load-more.
- **Sidebar và layout** đo vị trí khi cuộn từ đầu tới cuối, điểm dừng, chiều rộng và quan hệ với grid. Ghi sticky/fixed/flow theo computed style và hành vi thực tế. Rà tất cả biến thể shop, product và blog, rồi đưa lựa chọn đã quan sát vào theme config. Mỗi giá trị config phải kích hoạt đúng route, markup, CSS và dữ liệu tương ứng.
- **Menu và icon** lấy cây menu từ CMS sau khi xác định menu mặc định của nguồn. Nếu nguồn là mega menu, kiểm đủ hover, focus, click và Escape ở desktop cùng drawer ở mobile. Kiểm kích thước, vị trí, màu và asset của logo, search, account, wishlist, cart và các nút tròn. Placeholder rỗng hoặc icon fallback không được tính là đạt.
- **Phạm vi dữ liệu** gắn provenance cho bộ seed của theme. Bộ lọc sản phẩm, bài viết, terms, sidebar và tab phải loại dữ liệu của tenant hoặc theme khác. Kiểm cả dữ liệu SSR và dữ liệu sau hydration.

Nếu chọn `theme-only`, cập nhật nguồn dữ liệu của khối cho đúng cách triển khai. Nếu chọn `drop`, bỏ khối/nút thật và giữ quyết định trong manifest. Với widget hoặc bộ lọc, giữ chính điều khiển gốc và nối vào dữ liệu CMS tương ứng.

```sh
node "$SKILL/scripts/verify.mjs" "$THEME" --scope port
```

Chỉ sang bước 4 khi in **ĐẠT port**. Đây là cổng kiểm tĩnh của bước port.

## 4. Verify

Trên CMS Ecomweb thử riêng, cài theme và plugin đã chọn, nhập và **xuất bản đủ dữ liệu demo cho mọi route nghiệm thu**. Bàn giao bộ nhập và báo cáo kiểm dữ liệu theo [demo-data.md](references/demo-data.md). Kiểm trên frontend công khai sau khi nhập. Với route chưa đủ dữ liệu hoặc thiếu bản nguồn hợp lệ, ghi rõ phần chưa kiểm trước khi đọc kết quả so hình.

Dùng token admin trong biến môi trường `CMS_TOKEN` và locale trong `CMS_TEST_LOCALE`. Dùng `--cms-test` nếu CMS thử nằm trên host từ xa. Giữ hai báo cáo kiểm tĩnh và kiểm trực tiếp riêng bằng `--out`.

```sh
node "$SKILL/scripts/verify.mjs" "$THEME" --cms "$CMS" --site "$SITE"
```

Báo cáo mặc định nằm ở `port/verify.json`. Dòng cuối in mã thoát 0 khi đạt, 1 khi có lỗi và 2 khi còn mục chưa kiểm. Script kiểm plugin đang bật, đổi thử menu và ACF rồi khôi phục, đo ảnh/khối và so chuyển động từng trang. Mỗi mục là `dat`, `loi` hoặc `chua-kiem`. Bất kỳ lỗi hoặc mục chưa kiểm nào đều giữ trạng thái **CHƯA ĐẠT**. Không đổi ngưỡng hoặc dùng kết quả chẩn đoán thay kết quả verify. Với CMS chưa sẵn sàng, chạy verify tĩnh để thấy lỗi trước và ghi rõ các phép chưa kiểm.

Với khối có chuyển cảnh, kiểm thêm bằng đúng thao tác người dùng và ghi các trạng thái trước, trong và sau chuyển cảnh theo [parity-loop.md](references/parity-loop.md#kiểm-chuyển-cảnh). Sửa theo chi tiết báo cáo, rồi chạy lại verify. Chỉ nghiệm thu hoàn chỉnh khi bảng kiểm dữ liệu đủ cho phạm vi đã chốt và công cụ in **ĐẠT verify**. Với theme cũ, dùng lại slug và thư mục theme, bắt đầu ở bước còn thiếu trong PROGRESS. Nếu chưa có manifest v3, bắt đầu ở inspect.

Không nghiệm thu khi chỉ có kiểm tĩnh, HTTP 200, số lượng bản ghi hoặc component render. Mỗi template phải có ít nhất một kiểm tương tác thành công ở desktop và mobile khi nguồn có hành vi tương ứng. Mọi route thiếu dữ liệu, layout chưa có cấu hình, request lỗi thuộc phạm vi hoặc trạng thái chưa kiểm giữ **CHƯA ĐẠT**.

Báo cáo đường dẫn theme, các plugin theo quyết định, kết quả verify từng nhóm và lý do cho mọi phép chưa kiểm. Ghi trạng thái cuối vào PROGRESS.

## 5. Rút kinh nghiệm

Kết thúc mỗi lượt, kể cả lượt chưa đạt, cập nhật bài học theo [lessons.md](references/lessons.md). Với lỗi tái hiện được và dùng chung, đưa cách phòng vào đúng bước của skill hoặc sửa công cụ kèm ca hồi quy. Giữ kết luận riêng của theme trong PROGRESS. Khi bắt đầu lượt mới, đọc các bài học liên quan đến loại nguồn và chức năng cần port.
