import Swiper from "swiper/bundle";
import { mountBehavior } from "./behavior-runtime.mjs";

/** Gói swiper@11.2.10. CSS lấy từ nguồn trước, bổ sung CSS của Swiper nếu bản nguồn cần. */
export function mountSwiper(element, options) {
  return mountBehavior(element, () => {
    const instance = new Swiper(element, options);
    return {
      freeze() {
        instance.autoplay?.stop();
        if (instance.params.loop) instance.slideToLoop(0, 0, false);
        else instance.slideTo(0, 0, false);
      },
      destroy() {
        instance.destroy(true, true);
      }
    };
  });
}
