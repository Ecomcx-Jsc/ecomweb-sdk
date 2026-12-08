import type { CSSProperties } from "react";
import { preload } from "react-dom";
import type { Media, MediaSize } from "./types";
import { bgImageSet } from "@ecomcx/ecomweb-content";
import { cx } from "./utils";

const ratio = (w?: number | null, h?: number | null) => (w && h ? w / h : 0);

/**
 * Các cỡ ảnh dùng cho srcset: cỡ được chọn + mọi cỡ cùng tỉ lệ (không bị cắt) nhỏ hơn,
 * để trình duyệt tự chọn file vừa đủ cho màn hình.
 */
export function imageCandidates(media: Media, size = "large"): MediaSize[] {
  const chosen = media.sizes[size];
  const full: MediaSize = { url: media.url, width: media.width ?? 0, height: media.height ?? 0, webpUrl: media.webpUrl ?? undefined };
  const target = chosen ?? full;
  const r = ratio(target.width, target.height);
  const all = [...Object.values(media.sizes), ...(chosen ? [] : [full])];
  const same = all.filter((s) => s.width <= target.width && Math.abs(ratio(s.width, s.height) - r) < 0.02);
  if (!same.includes(target)) same.push(target);
  return same.filter((s) => s.width > 0).sort((a, b) => a.width - b.width);
}

export interface ImgProps {
  media?: Media | null;
  /** Cỡ lớn nhất cần dùng: thumbnail, medium, medium_large, large, 1536x1536, 2048x2048 hoặc cỡ theme tự khai báo. */
  size?: string;
  /** Thuộc tính sizes của HTML, vd "(max-width: 768px) 100vw, 50vw". Mặc định: rộng tối đa bằng cỡ ảnh. */
  sizes?: string;
  className?: string;
  alt?: string;
  /** Ảnh đầu trang (LCP): tải ngay, ưu tiên cao. */
  priority?: boolean;
  style?: CSSProperties;
}

/**
 * Ảnh responsive: &lt;picture&gt; với WebP + ảnh gốc, srcset nhiều cỡ, width/height chống nhảy layout,
 * object-position theo điểm lấy nét chọn trong thư viện media.
 */
export function Img({ media, size = "large", sizes, className, alt, priority, style }: ImgProps) {
  if (!media) return null;
  const list = imageCandidates(media, size);
  const main = list[list.length - 1] ?? { url: media.url, width: media.width ?? 0, height: media.height ?? 0 };
  const srcSet = list.map((s) => `${s.url} ${s.width}w`).join(", ");
  const webp = media.mimeType !== "image/webp" && list.every((s) => s.webpUrl) ? list.map((s) => `${s.webpUrl} ${s.width}w`).join(", ") : null;
  const sz = sizes ?? (main.width ? `(max-width: ${main.width}px) 100vw, ${main.width}px` : undefined);
  const focal: CSSProperties | undefined = media.focalX != null && media.focalY != null
    ? { objectPosition: `${Math.round(media.focalX * 100)}% ${Math.round(media.focalY * 100)}%` } : undefined;
  // Ảnh đầu trang: báo trình duyệt tải ngay từ <head> (trước cả khi đọc tới thẻ <img>), đúng bản srcset sẽ dùng
  if (priority) preload(webp ? list[list.length - 1]?.webpUrl ?? main.url : main.url, { as: "image", imageSrcSet: (webp ?? srcSet) || undefined, imageSizes: list.length > 1 ? sz : undefined, fetchPriority: "high" });
  const img = (
    <img src={main.url} srcSet={list.length > 1 ? srcSet : undefined} sizes={list.length > 1 ? sz : undefined}
      width={main.width || undefined} height={main.height || undefined} alt={alt ?? media.alt ?? ""}
      loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : undefined}
      className={className} style={{ ...focal, ...style }} />
  );
  if (!webp) return img;
  return <picture className={cx("cms-picture")}><source type="image/webp" srcSet={webp} sizes={sz} />{img}</picture>;
}

/**
 * CSS ảnh nền responsive cho một bộ chọn: mốc @media sinh từ các cỡ THỰC của ảnh (không nhắc tên cỡ nào),
 * nên thêm / bớt cỡ trong thư viện media thì mốc tự đổi theo; ảnh gốc luôn là cỡ lớn nhất nên không bao giờ trống.
 * `size`: cỡ lớn nhất cần dùng (như `<Img size>`), mặc định large.
 */
export function bgImageCss(media: Media | null | undefined, selector: string, size = "large"): string {
  if (!media?.url) return "";
  const list = imageCandidates(media, size);
  const main = list[list.length - 1]?.url ?? media.url;
  const set = bgImageSet(list.map((s) => `${s.url} ${s.width}w`).join(", "), main);
  const q = (u: string) => `url("${u.replace(/["\\()\s]/g, encodeURIComponent)}")`;
  return `${selector}{background-image:${q(set.base)}}` + set.rules.map((r) => `@media ${r.query}{${selector}{background-image:${q(r.url)}}}`).join("");
}

export interface BgImgProps {
  media?: Media | null;
  size?: string;
  className?: string;
  style?: CSSProperties;
  children?: React.ReactNode;
}

/** Khối có ảnh nền responsive (xem bgImageCss). Chỉ chọn file ảnh theo màn hình; cách phủ, vị trí, kích thước do CSS của theme quyết định. */
export function BgImg({ media, size, className, style, children }: BgImgProps) {
  const id = media ? `cms-bg-${media.id}-${size ?? "large"}` : "";
  // Điểm lấy nét chọn trong thư viện media (như <Img>): chỉ có khi người dùng đã chọn; `style` truyền vào vẫn thắng
  const focal: CSSProperties | undefined = media?.focalX != null && media.focalY != null
    ? { backgroundPosition: `${Math.round(media.focalX * 100)}% ${Math.round(media.focalY * 100)}%` } : undefined;
  return (
    <div className={cx(id, className) || undefined} style={focal || style ? { ...focal, ...style } : undefined}>
      {media && <style>{bgImageCss(media, `.${id}`, size)}</style>}
      {children}
    </div>
  );
}
