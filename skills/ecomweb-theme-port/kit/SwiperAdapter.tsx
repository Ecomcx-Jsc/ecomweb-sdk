"use client";

import { useEffect } from "react";
import { mountSwiper } from "./swiper-runtime.mjs";

type Props = {
  /** Selector của đúng một phần tử đã có trong markup, ví dụ [data-port-block~="home-hero"]. */
  selector: string;
  /** Cấu hình Swiper lấy từ nguồn. Chỉ truyền dữ liệu có thể tuần tự hóa từ Server Component. */
  options?: Record<string, unknown>;
};

/** Khởi tạo thư viện trên cây thẻ gốc, không chèn thẻ bao. */
export default function SwiperAdapter({ selector, options }: Props) {
  useEffect(() => {
    const matches = document.querySelectorAll<HTMLElement>(selector);
    if (matches.length !== 1) throw new Error(`SwiperAdapter cần đúng một phần tử: ${selector}`);
    return mountSwiper(matches[0], options);
  }, [selector, options]);
  return null;
}
