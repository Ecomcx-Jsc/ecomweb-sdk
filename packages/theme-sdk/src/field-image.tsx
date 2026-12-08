import type { CSSProperties, ReactNode } from "react";
import { getMedia } from "./api";
import { BgImg, Img, type ImgProps } from "./image";
import type { Media } from "./types";

/**
 * Giá trị trường ảnh của bất kỳ nguồn nào (ACF, plugin, Customizer): số id, "123", `{ id, url }` hoặc chính `Media`.
 * Không biết plugin nào ghi giá trị — chỉ cần có id của thư viện media. Chỉ có URL (ảnh ngoài, nhập tay) → null.
 */
export function mediaId(value: unknown): number | null {
  if (typeof value === "number") return Number.isInteger(value) && value > 0 ? value : null;
  if (typeof value === "string") return /^\d{1,12}$/.test(value.trim()) && Number(value) > 0 ? Number(value) : null;
  if (value && typeof value === "object" && "id" in value) return mediaId((value as { id: unknown }).id);
  return null;
}

const isMedia = (v: unknown): v is Media => !!v && typeof v === "object" && typeof (v as Media).url === "string" && typeof (v as Media).sizes === "object" && (v as Media).sizes !== null;

/** Một giá trị trường → `Media` đầy đủ các cỡ (hoặc null). Đổi ảnh trong trường thì id đổi, lần render sau tự lấy ảnh và danh sách cỡ mới. */
export async function resolveMedia(value: unknown): Promise<Media | null> {
  if (isMedia(value)) return value;
  const id = mediaId(value);
  if (!id) return null;
  return (await getMedia({ include: [id], perPage: 1 })).items[0] ?? null;
}

/** Nhiều giá trị một lần gọi (gallery, repeater): kết quả theo đúng thứ tự đưa vào, giá trị không phân giải được → null. */
export async function resolveMediaList(values: readonly unknown[]): Promise<Array<Media | null>> {
  const ids = [...new Set(values.map((v) => (isMedia(v) ? null : mediaId(v))).filter((x): x is number => !!x))];
  const byId = new Map<number, Media>();
  for (let i = 0; i < ids.length; i += 100) for (const m of (await getMedia({ include: ids.slice(i, i + 100), perPage: 100 })).items) byId.set(m.id, m);
  return values.map((v) => (isMedia(v) ? v : byId.get(mediaId(v) ?? 0) ?? null));
}

/**
 * `<Img>` nhận thẳng giá trị trường (xem {@link mediaId}). Không có id (URL ngoài) thì vẫn hiện ảnh bằng `<img>` thường nếu có `url`.
 * Server Component: dùng trong template / component server, không dùng trong "use client".
 */
export async function FieldImg({ value, ...props }: { value: unknown } & Omit<ImgProps, "media">) {
  const media = await resolveMedia(value);
  if (media) return <Img media={media} {...props} />;
  const url = value && typeof value === "object" ? (value as { url?: unknown }).url : value;
  return typeof url === "string" && url.trim() ? <img src={url.trim()} alt={props.alt ?? ""} className={props.className} style={props.style} loading={props.priority ? "eager" : "lazy"} decoding="async" /> : null;
}

/** `<BgImg>` nhận thẳng giá trị trường. Không có id thì dùng một `background-image` từ `url`. */
export async function FieldBgImg({ value, size, className, style, children }: { value: unknown; size?: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const media = await resolveMedia(value);
  if (media) return <BgImg media={media} size={size} className={className} style={style}>{children}</BgImg>;
  const url = value && typeof value === "object" ? (value as { url?: unknown }).url : value;
  const u = typeof url === "string" ? url.trim() : "";
  return <div className={className} style={{ backgroundSize: "cover", backgroundPosition: "center", ...(u ? { backgroundImage: `url("${u.replace(/["\\()\s]/g, encodeURIComponent)}")` } : {}), ...style }}>{children}</div>;
}
