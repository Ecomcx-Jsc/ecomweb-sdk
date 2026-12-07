export default function Hero({ site }) {
  const title = site.extra.acf.hero;
  return <section data-port-block="home-hero" className="ecx-carousel">
    <h1>{title}</h1>
    <p>Nội dung từ demo</p>
    <img src="http://localhost:5120/uploads/a.webp" />
    <form className="wpcf7-form" action="/woocommerce.php"><button data-product-id={438}>Gửi</button></form>
    <a href="/cart">Giỏ</a>
    <a href="https://nguon.example/old">Trang cũ</a>
  </section>;
}
