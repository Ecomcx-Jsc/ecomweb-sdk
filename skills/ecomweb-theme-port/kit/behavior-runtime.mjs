// Hợp đồng vòng đời để bổ sung adapter Splide, Glide hoặc Flickity.
export function mountBehavior(element, create) {
  const window = element.ownerDocument.defaultView;
  const behavior = create();
  const freeze = () => behavior.freeze();
  window.addEventListener("ecx:freeze", freeze);
  return () => {
    window.removeEventListener("ecx:freeze", freeze);
    behavior.destroy();
  };
}
