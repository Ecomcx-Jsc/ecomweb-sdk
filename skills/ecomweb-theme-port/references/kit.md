# Kit: hành vi dựng sẵn (thay JS gốc, không jQuery)

Chép một lần: `mkdir -p components/kit && cp $SKILL/kit/*.tsx components/kit/`. Không sửa file kit trong theme; thiếu tính năng thì ghi vào báo cáo.
Mọi component kit **giữ class gốc** và chỉ thêm/bớt đúng class mà thư viện gốc thêm/bớt, để CSS gốc (đã có trong `source.css`) lo phần hình và chuyển động.

## Lấy thông số (không đoán)

Theo thứ tự ưu tiên:
1. `port/orig/<trang>/motion-report.md › Thông số bản gốc`: chu kỳ autoplay, tên + thời lượng animation, số bản chạy cùng lúc, offset cuộn.
   Chưa có thì tạo: `node $SKILL/scripts/motion.mjs compare port/orig/<trang>/motion.json port/orig/<trang>/motion.json`.
2. `data-*` trên phần tử gốc (`data-autoplay`, `data-animation`, `data-animation-timeout`, `data-slides_to_show`, `data-settings` của Elementor…).
3. Cấu hình gọi plugin trong JS gốc: `grep -o "owlCarousel({[^}]*}" <file.js>`, `grep -o "slick({[^}]*}" <file.js>`. File JS: `meta.json › scripts`, tìm trong thư mục HTTrack bằng `map.json`.
4. Mặc định của thư viện (Owl: items 3, margin 0, smartSpeed 250, autoplayTimeout 5000; Slick: slidesToShow 1, speed 300, autoplaySpeed 3000).

Option trong JS gốc thường phụ thuộc class trên phần tử, ví dụ `nav: !$this.hasClass('h-carousel--nav-hide')`, `autoplay: $this.hasClass('h-carousel--autoplay')`. Đọc class của chính phần tử đó để ra giá trị.

## SwiperAdapter.tsx

Dùng `npm install --save-exact swiper@11.2.10` trong theme. [Bản phát hành Swiper](https://github.com/nolimits4web/swiper/releases/tag/v11.2.10). Chép bốn file
`SwiperAdapter.tsx`, `swiper-runtime.mjs`, `swiper-runtime.d.mts` và `behavior-runtime.mjs`.
Giữ các class và cây thẻ nguồn, gồm wrapper/slide/nút điều khiển. Bỏ class trạng thái,
style transform và slide nhân bản do phiên runtime nguồn đã tạo. Giữ CSS đúng từ nguồn.

```tsx
<section className="swiper hero" data-port-block="home-hero">
  <div className="swiper-wrapper">{slides.map((slide) =>
    <div className="swiper-slide" key={slide.id}>{slide.title}</div>)}</div>
</section>
<SwiperAdapter selector='[data-port-block~="home-hero"]'
  options={{ loop: true, speed: 450, autoplay: { delay: 3200 }, slidesPerView: 1 }} />
```

Dùng đúng options trong manifest, gồm hiệu ứng, speed, loop, autoplay, breakpoints,
selector pagination/navigation và class cấu hình. Kiểm `motion-1440.json` và
`motion-390.json` nếu cấu hình nguồn thiếu. Khi chuyển trang, adapter hủy instance và gỡ listener.
`ecx:freeze` dừng autoplay, đưa về slide đầu trong lúc chụp ảnh.

Chỉ adapter đăng ký trong `scripts/adapters.json` qua được verify. `behavior-runtime.mjs`
là hợp đồng chung của adapter với `freeze()` và `destroy()`. Splide, Glide, Flickity
và slider độc quyền hiện là `unsupported`.

## Carousel.tsx cho Owl và Slick

Chép `Carousel.tsx` vào `components/kit/`. Dùng named export `OwlCarousel` hoặc `SlickCarousel` theo BRIEF. Khi `html2jsx` đã bóc các khung do thư viện sinh, truyền slide gốc làm children, củng cố cấu hình theo options trong manifest và số đo nguồn. Ví dụ Owl dùng `<OwlCarousel items={1} loop autoplay autoplayTimeout={4200} speed={250}>…</OwlCarousel>` khi số đo và options nguồn khớp các giá trị đó. Carousel của kit chỉ dùng React.


## RunningLine.tsx — dải chữ chạy

```tsx
<RunningLine className="c-ip-running-line js-ip-running-line" activeClass="c-ip-running-line--active"
  contentAs="ul" contentClassName="c-ip-running-line__content">
  {items.map((it, i) => <li key={i} className="c-ip-running-line__item">…markup gốc của một mục…</li>)}
</RunningLine>
```
Nhân phần nội dung tới khi phủ kín bề rộng (`ceil(dải/nội dung) + 2`, như JS gốc), gắn `activeClass` để keyframes gốc chạy. Số bản đúng thì `motion compare` hết dòng `[số bản]`.

## Reveal.tsx — hiệu ứng xuất hiện khi cuộn

`<Reveal />` một lần trong `layout.tsx`. Tự nhận Elementor (`elementor-invisible` + `data-settings._animation`), AOS (`data-aos`), WOW (`.wow`), kiểu `data-reveal`. Giữ nguyên các thuộc tính đó trong markup (html2jsx giữ sẵn). Breakpoint khác Elementor mặc định: `<Reveal mobile={767} tablet={1024} />`.

## ScrollClass.tsx — header dính, nút lên đầu, thanh ẩn khi cuộn

```tsx
<ScrollClass rules={[
  { selector: ".c-header", offset: 250, steps: [{ add: "c-header--transition" }, { add: "c-header--sticky", delay: 10 }, { add: "c-header--active", delay: 300 }] },
  { selector: ".c-to-top-button", offset: 900, steps: [{ add: "c-to-top-button--active" }] },
]} />
```
Offset + class + thứ tự: `motion-report.md › cuộn …`. Header dính cần `top: var(--cms-admin-bar, 0px)` (thanh admin của CMS).

## Toggle.tsx — tab, accordion, menu mobile, popup, dropdown

```tsx
<Toggle groups={[
  { kind: "tabs", root: ".c-ip-product-tabs", trigger: ".c-ip-product-tabs__menu-item", target: ".c-ip-product-tabs__wrap", activeClass: "active" },
  { kind: "accordion", root: ".c-ip-accordion", trigger: ".c-ip-accordion__header", item: ".c-ip-accordion__item", activeClass: "active", single: true },
  { kind: "open", trigger: ".js-mobile-menu-open", target: ".c-header__menu", activeClass: "c-header__menu--active", bodyClass: "h-no-scroll", close: ".js-mobile-menu-close" },
]} />
```
Đóng khi bấm ra ngoài, Esc, chuyển trang. Class lấy bằng cách bấm thử ở bản gốc rồi xem `motion.json › blocks` (hoặc DevTools).

## CountUp.tsx — bộ đếm số

`<span className="elementor-counter-number"><CountUp to={250} duration={2000} /></span>`: giữ thẻ/class ngoài như bản gốc.

## Không có trong kit

Zoom ảnh sản phẩm, gallery lightbox (PhotoSwipe), so sánh ảnh trước/sau, video nền, parallax, đếm ngược: component `"use client"` riêng. Quy tắc giống kit: giữ markup + class gốc, chỉ đổi class/style như JS gốc, thông số từ motion/data/JS gốc, tôn trọng `prefers-reduced-motion`, dọn listener khi unmount, chạy lại theo `usePathname()`.
