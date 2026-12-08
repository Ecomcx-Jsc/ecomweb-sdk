import { Children, type CSSProperties, type ReactNode } from "react";
import { carouselConfig, embedInfo } from "@ecomcx/ecomweb-content";
import { CarouselClient } from "./client";
import { iconSvg } from "./icon-svg";

/**
 * Icon theo tên (bảng icon có sẵn, thư viện icon đã đăng ký, hoặc SVG riêng `svg:…`). Không có icon → null.
 * Chỉ ra thẻ `<svg>` (màu theo chữ xung quanh); kích thước / màu / vị trí do CSS của theme.
 */
export function Icon({ name, size, stroke, className, label }: { name: unknown; size?: number; stroke?: number; className?: string; label?: string }) {
  return <>{iconSvg(name, { size, stroke, className, label })}</>;
}

/**
 * Nhúng video / nội dung từ link YouTube, Vimeo… (danh sách nhà cung cấp của CMS). Link lạ → null (theme tự quyết hiện gì).
 * Chỉ ra khung giữ tỉ lệ (`aspect-ratio`) + `<iframe>` lười tải; giao diện còn lại do CSS của theme.
 */
export function Embed({ url, title, className, style }: { url: unknown; title?: string; className?: string; style?: CSSProperties }) {
  const e = embedInfo(url);
  if (!e) return null;
  return (
    <div className={className} style={{ position: "relative", ...(e.aspect ? { aspectRatio: String(e.aspect) } : { height: e.height }), ...(e.maxWidth ? { maxWidth: e.maxWidth } : {}), ...style }}>
      <iframe src={e.src} title={title || e.title} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
    </div>
  );
}

export interface CarouselProps {
  children: ReactNode;
  /** Số slide thấy cùng lúc (máy tính / máy tính bảng / điện thoại). */
  perView?: number; perViewTablet?: number; perViewMobile?: number;
  gap?: string; arrows?: boolean; dots?: boolean; autoplay?: boolean; interval?: number; loop?: boolean; effect?: "slide" | "fade";
  /** Tên cho trình đọc màn hình. */
  label?: string;
}

/**
 * Slider cho theme tự viết: mỗi phần tử con là một slide. Chuyển slide bằng nút, chấm, vuốt, bàn phím; tự chạy tuỳ chọn
 * (dừng khi rê chuột, tắt khi người xem chọn giảm chuyển động); slide không thấy bị `inert`. Kiểu mũi tên / chấm / khung do CSS của theme.
 */
export function Carousel({ children, perView, perViewTablet, perViewMobile, label, ...opts }: CarouselProps) {
  const count = Children.toArray(children).length;
  if (count === 0) return null;
  const config = carouselConfig({ slidesPerView: perView, slidesTablet: perViewTablet, slidesMobile: perViewMobile, ...opts });
  return <CarouselClient count={count} config={config} label={label}>{children}</CarouselClient>;
}
