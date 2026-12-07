// Chạy trong trang nguồn sau khi JS và lazyload khởi tạo.
export function inspectDom() {
  const selector = (el) => {
    const chain = [];
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      if (node.id && document.querySelectorAll('#' + CSS.escape(node.id)).length === 1) {
        chain.unshift('#' + CSS.escape(node.id));
        return chain.join(' > ');
      }
      const peers = [...node.parentElement.children].filter((peer) => peer.tagName === node.tagName);
      chain.unshift(node.localName + ':nth-of-type(' + (peers.indexOf(node) + 1) + ')');
    }
    return ['body', ...chain].join(' > ');
  };
  const libraries = {
    swiper: '.swiper,.swiper-container,.swiper-initialized',
    owl: '.owl-carousel,.owl-loaded',
    slick: '.slick-slider,.slick-initialized,[data-slick]',
    splide: '.splide',
    glide: '.glide,.glide__track',
    flickity: '.flickity-enabled,[data-flickity]',
    flexslider: '.flexslider',
    revolution: '.rev_slider,rs-module,.n2-ss-slider,.ls-wp-container'
  };
  const scripts = [...document.scripts].map((script) => script.src).filter(Boolean);
  const inline = [...document.scripts].filter((script) => !script.src).map((script) => script.textContent);
  const clean = (input, depth = 0) => {
    if (input == null || ['string', 'boolean', 'number'].includes(typeof input)) return input;
    if (depth > 5 || typeof input !== 'object' || input instanceof Node || input === window) return undefined;
    if (Array.isArray(input)) return input.map((value) => clean(value, depth + 1)).filter((value) => value !== undefined);
    if (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null) return undefined;
    return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, clean(value, depth + 1)]).filter(([, value]) => value !== undefined));
  };
  const behavior = (element, library) => {
    const jq = window.jQuery;
    const instance = {
      swiper: () => element.swiper,
      owl: () => jq?.(element).data('owl.carousel'),
      slick: () => element.slick,
      splide: () => element.splide,
      flickity: () => window.Flickity?.data(element),
      flexslider: () => jq?.(element).data('flexslider')
    }[library]?.();
    const asset = scripts.find((url) => new RegExp(library, 'i').test(url));
    const version = instance?.version ?? instance?.constructor?.version ?? null;
    const data = Object.fromEntries([...element.attributes].filter(({ name }) => name.startsWith('data-')).map(({ name, value }) => {
      try { return [name, JSON.parse(value)]; } catch { return [name, value]; }
    }));
    const id = element.id && '#' + element.id;
    const classes = [...element.classList].filter((cls) => !/^(swiper|owl|slick|splide)(?:$|-)/.test(cls));
    const config = inline.flatMap((script) => script.split(/\r?\n/)).filter((line) =>
      (id && line.includes(id) || classes.some((cls) => line.includes('.' + cls))) &&
      /swiper|owlCarousel|slick|splide|flickity|glide/i.test(line)).slice(0, 4);
    return {
      library, version, selector: selector(element), asset: asset ?? null,
      options: clean(instance?.passedParams ?? instance?.options ?? instance?.vars ??
        data['data-owl-options'] ?? data['data-owl-carousel'] ?? data['data-swiper-options'] ?? data['data-swiper'] ?? data['data-slick'] ?? data['data-flickity']) ?? null,
      data, inline: config.map((line) => line.trim().slice(0, 1200))
    };
  };
  const header = document.querySelector('.elementor-location-header,header[role=banner],[role=banner],body > header') ??
    [...document.querySelectorAll('header')].find((el) => !el.closest('main,article,section'));
  const footer = document.querySelector('.elementor-location-footer,[role=contentinfo],body > footer') ??
    [...document.querySelectorAll('footer')].find((el) => !el.closest('main,article,section'));
  const main = document.querySelector('main,[role=main],#main,#content') ?? document.body;
  const skip = 'script,style,link,template,noscript,[hidden],.owl-item.cloned,.slick-cloned,.swiper-slide-duplicate';
  const section = 'section,[data-element_type=section],[data-element_type=container],.e-con,.vc_row,.et_pb_section';
  const products = '.products,.product-grid,.c-product-grid__list,.c-product-grid__item,.wc-block-product-template,.woocommerce-loop-product__title,[class*="product-tabs"],[class*="product-carousel"],.product.type-product,.woocommerce-product-gallery,.summary.entry-summary';
  const filters = '.woocommerce-widget-layered-nav,.woocommerce-widget-layered-nav-list,.widget_price_filter,.wc-block-product-filters,.product-filter,[class*="filter-panel"],[class*="filter-sidebar"],.c-sidebar--shop,.c-filter';
  const reviews = '#reviews,.woocommerce-Reviews,[class*="product-reviews"],.comment-form-rating';
  const posts = '.wp-block-post-template,.posts,.post-grid,.c-post-list,[class*="news-carousel"],.blog-grid,article.post';
  const forms = 'form';
  const nav = 'nav,[role=navigation],.menu,[class*="__menu"],[class*="-inline-menu"],[class*="topbar-menu"],[class*="mobile-menu"],[class*="top-bar-menu"]';
  // Phần sinh từ dữ liệu của trang: không phải menu location, không đưa chữ vào ACF.
  const breadcrumb = '.woocommerce-breadcrumb,.c-breadcrumbs,.breadcrumb,.breadcrumbs,.rank-math-breadcrumb,#breadcrumbs,[aria-label*="breadcrumb" i]';
  // Chỉ nhận phân trang có ngữ cảnh rõ; .nav-links/.page-numbers đứng riêng có thể là link nội dung.
  const pagination = '.woocommerce-pagination,.navigation.pagination,nav.pagination,.posts-navigation,.post-navigation,ul.page-numbers,.c-pagination';
  const toolbar = '.woocommerce-result-count,.woocommerce-ordering,[class*="catalog-ordering"],.woocommerce-products-header__toolbar';
  const pageHeader = '.c-page-header,.page-header,.woocommerce-products-header,.archive-header';
  // Trong page header chỉ tiêu đề là dữ liệu trang; ảnh nền, slogan, nút vẫn là nội dung sửa được (ACF).
  const pageTitle = ['.c-page-header__title,.page-title,.entry-title,.woocommerce-products-header__title,.archive-title',
    ...pageHeader.split(',').map((query) => query + ' h1')].join(',');
  const dataDriven = [breadcrumb, pagination, toolbar].join(',');
  const dataText = [dataDriven, pageTitle].join(',');
  // Trang chi tiết sản phẩm: gallery + tóm tắt + tab + liên quan là một khối dữ liệu của sản phẩm (plugin bán hàng).
  const purchase = '.summary.entry-summary,form.cart';
  const productDetail = purchase + ',.woocommerce-product-gallery,.woocommerce-tabs,[class*="product-tabs"]';
  const searchForm = 'form[role="search"],form.search-form,form.woocommerce-product-search,form:has(input[name="s"])';
  const sidebar = 'aside,#sidebar,.sidebar,.widget-area,.c-sidebar';
  const blockBoundary = [section, filters, reviews, productDetail, products, posts, forms, '.widget', sidebar, dataDriven, pageHeader, nav].join(',');
  const meaningful = (el) => el.textContent.trim() || el.querySelector('img,video,svg,iframe,input,[data-settings]') || el.hasAttribute('data-settings');
  const candidates = new Set([header, footer].filter(Boolean));
  const collect = (node) => {
    for (const child of node.children) {
      if (child === header || child === footer || child.matches(skip) || !meaningful(child)) continue;
      // Sidebar nhiều widget: tách từng widget thành khối riêng (danh mục, tìm kiếm, thẻ…) thay vì gộp cả cột.
      if (child.matches(sidebar) && child.querySelectorAll('.widget').length >= 2) collect(child);
      else if (child.matches(blockBoundary)) candidates.add(child);
      else if (child.querySelector(blockBoundary) || [header, footer].some((layout) => layout && child.contains(layout))) collect(child);
      else candidates.add(child);
    }
  };
  collect(main);

  // Giữ form độc lập bên ngoài main, ví dụ form tìm kiếm trong overlay của layout.
  for (const el of document.querySelectorAll(forms)) {
    if (!el.closest(skip) && ![...candidates].some((block) => block.contains(el) || el.contains(block))) candidates.add(el);
  }
  const matches = Object.entries(libraries).flatMap(([library, query]) =>
    [...document.querySelectorAll(query)].filter((el) => !el.parentElement.closest(query) && !el.closest(skip))
      .map((element) => ({ element, library })));
  const hintsOf = (el) => [el.localName, el.id, el.getAttribute('class'), el.getAttribute('action')].filter(Boolean).join(' ');
  const linkLabel = (a) => (a.textContent || a.getAttribute('aria-label') || a.querySelector('img')?.alt || '').replace(/\s+/g, ' ').trim();
  const internalLink = (a) => {
    const href = a.getAttribute('href')?.trim();
    if (!href || href.startsWith('#')) return false;
    try {
      const url = new URL(href, location.href);
      return url.origin === location.origin && ![...url.searchParams.keys()].some((key) => /^(?:add-to-cart|remove_item|_wpnonce)$/i.test(key));
    } catch { return false; }
  };
  const menuItems = (root) => {
    const byLi = new Map();
    const used = new Set();
    const top = [];
    const add = (li, item) => {
      for (let parent = li; root.contains(parent); parent = parent.parentElement?.closest('li')) {
        if (byLi.has(parent)) { byLi.get(parent).children.push(item); return; }
      }
      top.push(item);
    };
    const valid = (a) => !a.closest(skip) && !a.closest(products) && !a.closest(dataText) && linkLabel(a) &&
      (internalLink(a) || a.getAttribute('href')?.startsWith('#') || /^https?:/i.test(a.href));
    const itemOf = (a) => ({
      title: linkLabel(a), url: a.getAttribute('href').startsWith('#') ? a.getAttribute('href') : a.href, children: []
    });
    for (const node of root.querySelectorAll('li,a[href]')) {
      if (node.closest(skip) || node.closest(products)) continue;
      const li = node.closest('li');
      if (node === li) {
        const label = [...node.children].find((child) => child.matches('span,button,[role=button]') &&
          !child.querySelector('a,ul,ol') && child.textContent.trim());
        const a = [...node.querySelectorAll('a[href]')].find((anchor) => anchor.closest('li') === node && valid(anchor));
        if (!label && !a) continue;
        if (!label) used.add(a);
        const item = label ? { title: label.textContent.replace(/\s+/g, ' ').trim(), url: '#', children: [] } : itemOf(a);
        add(node.parentElement?.closest('li'), item);
        byLi.set(node, item);
      } else if (!used.has(node) && valid(node)) add(li, itemOf(node));
    }
    return top;
  };
  const findMenus = (el, kind) => {
    const roots = [el, ...el.querySelectorAll(nav + (kind === 'header' || kind === 'footer' ? ',ul,ol' : ''))].filter((node) => {
      if (node.closest(skip) || node.closest([products, filters, reviews, dataText].join(','))) return false;
      // <nav> bọc breadcrumb/phân trang là vỏ của dữ liệu trang, không phải menu location.
      if (node.querySelector(dataDriven) && ![...node.querySelectorAll('a[href]')].some((a) => !a.closest(dataDriven) && internalLink(a))) return false;
      if (node.matches('nav,[role=navigation],.menu') ||
          [...node.classList].some((cls) => /(?:__menu|(?:inline|mobile|topbar|top-bar)-menu)$/.test(cls))) {
        return [...node.querySelectorAll('a[href]')].some(internalLink);
      }
      return node.matches('ul,ol') && [...node.querySelectorAll(':scope > li > a[href]')].filter(internalLink).length >= 2;
    });
    return roots.filter((node) => !roots.some((parent) => parent !== node && parent.contains(node))).map((node) => {
      const context = [node, node.parentElement, node.parentElement?.parentElement].filter(Boolean).map(hintsOf).join(' ');
      const location = kind === 'footer' ? 'footer' : /mobile|offcanvas/i.test(context) ? 'mobile' :
        /top[-_ ]?bar|utility[-_ ]?nav/i.test(context) ? 'topbar' : 'primary';
      return { node, data: 'menu:' + location, selector: selector(node), items: menuItems(node) };
    });
  };

  const roles = {
    phone: 'Số điện thoại', email: 'Email', address: 'Địa chỉ', copyright: 'Bản quyền', hours: 'Giờ mở cửa',
    logo: 'Logo', title: 'Tiêu đề', subtitle: 'Tiêu đề phụ', description: 'Mô tả', button_label: 'Chữ trên nút',
    image: 'Hình ảnh', background: 'Ảnh nền', text: 'Nội dung'
  };
  const textRole = (parent, value) => {
    const a = parent.closest('a[href]');
    if (a?.protocol === 'tel:') return 'phone';
    if (a?.protocol === 'mailto:') return 'email';
    if (parent.closest('address,[class*="address"]') || /(?:goo\.gl\/maps|google\.[^/]+\/maps)/i.test(a?.href ?? '')) return 'address';
    if (/©|copyright|all rights reserved/i.test(value) || parent.closest('[class*="copyright"]')) return 'copyright';
    if (/\b(?:mon|tue|wed|thu|fri|sat|sun)(?:day)?\s*[-–:]/i.test(value)) return 'hours';
    if (parent.closest('button,a,[role=button]')) return 'button_label';
    if (parent.closest('h1,h2,h3,h4,h5,h6,[class*="__title"],[class*="heading-title"],.c-ip-heading__inner')) return 'title';
    if (parent.closest('[class*="subtitle"],[class*="__caption"]')) return 'subtitle';
    return parent.closest('p,[class*="__description"],[class*="__text"]') ? 'description' : 'text';
  };
  const blockRole = (el, kind, fields) => {
    if (kind !== 'content' && kind !== 'form') return kind;
    const headings = fields.filter((f) => f.role === 'title' || f.role === 'subtitle').slice(0, 3).map((f) => f.value).join(' ');
    const sample = el.id + ' ' + el.className + ' ' + headings;
    if (/hero/i.test(sample) || el.querySelector('.c-ip-slider__list,[class*="hero-slider"]')) return 'hero';
    if (/newsletter|subscribe/i.test(sample)) return 'newsletter';
    if (/testimonial|customer reviews/i.test(sample)) return 'testimonials';
    if (/about|giới thiệu/i.test(sample)) return 'about';
    if (/instagram/i.test(sample) || el.querySelector('[class*=instagram]')) return 'instagram';
    if (el.querySelector('[class*="running-line"]')) return 'running-line';
    if (/banner/i.test(sample)) return 'banner';
    if (/free shipping|delivery|giao hàng/i.test(headings)) return 'benefits';
    if (/skin.?care|makeup/i.test(headings)) return 'categories';
    return fields.length && fields.every((f) => f.type === 'media') ? 'gallery' : kind;
  };

  return {
    finalUrl: location.href,
    links: [...new Set([...document.querySelectorAll('a[href]')].filter(internalLink).map((link) => link.href))],
    blocks: [...candidates].map((el) => {
      const layout = el === header ? 'header' : el === footer ? 'footer' : null;
      const has = (query) => el.matches(query) || el.querySelector(query);
      const menus = findMenus(el, layout);
      const form = has(forms);
      const wrapsOnly = (query) => el.matches(query) || el.matches('nav,[role=navigation]') &&
        el.children.length === 1 && el.firstElementChild.matches(query);
      const kind = layout ?? (wrapsOnly(breadcrumb) ? 'breadcrumb' : wrapsOnly(pagination) ? 'pagination'
        : el.matches(toolbar) ? 'toolbar' : el.matches(pageHeader) ? 'page-header'
        : has(productDetail) ? 'product-detail'
        : menus.some(({ node }) => node === el) ? 'menu'
        : el.matches(filters) || el.matches('aside') && has(filters) ? 'filter'
        : has(products) ? 'products' : has(reviews) ? 'reviews' : has(posts) ? 'posts'
        : has(searchForm) ? 'search' : form ? 'form' : el.matches('.widget,[class*="widget_"],aside') ? 'widget' : 'content');
      const filterAreas = [...el.querySelectorAll(filters)].filter((node) => !node.parentElement.closest(filters));
      const owned = (node, role) => !node.closest(skip) && !node.closest([productDetail, products, filters, reviews, posts, forms, dataText].join(',')) &&
        (['phone', 'email', 'address', 'copyright', 'hours', 'logo'].includes(role) || !menus.some((menu) => menu.node.contains(node)));
      const fields = [];
      const add = (role, type, value) => {
        if (value && !fields.some((f) => f.role === role && f.value === value)) fields.push({ role, label: roles[role], type, value });
      };
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const value = node.textContent.replace(/\s+/g, ' ').trim();
        if (/[\p{L}\p{N}©]/u.test(value)) {
          const role = textRole(node.parentElement, value);
          if (owned(node.parentElement, role)) add(role, 'text', value);
        }
      }
      for (const image of el.querySelectorAll('img')) {
        const role = /logo/i.test(hintsOf(image) + ' ' + image.alt) ? 'logo' : 'image';
        if (!owned(image, role)) continue;
        const src = image.currentSrc || image.src;
        add(role, 'media',
          src.startsWith('data:') ? image.getAttribute('data-src') || image.getAttribute('data-lazy-src') || src : src);
      }
      for (const node of [el, ...el.querySelectorAll('[style*="background"],.elementor-element')]) {
        if (!owned(node)) continue;
        for (const match of getComputedStyle(node).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g)) add('background', 'media', match[1]);
      }
      const allHints = [hintsOf(el), ...[...el.querySelectorAll('form, [data-widget_type]')].slice(0, 20).map(hintsOf)].join(' ');
      return {
        selector: selector(el), kind, purchase: Boolean(has(purchase)), role: blockRole(el, kind, fields), hints: allHints.slice(0, 1800), classes: [...el.classList],
        // Chữ mẫu sinh từ dữ liệu (breadcrumb, đếm kết quả, tiêu đề trang): verify báo lỗi nếu bị gõ cứng.
        dataSample: [...new Set([...(el.matches(dataText) ? [el] : []), ...el.querySelectorAll(dataText)]
          .map((node) => node.textContent.replace(/\s+/g, ' ').trim()).filter((text) => text.length >= 4))].slice(0, 10),
        fields: fields.slice(0, 50), menus: menus.map(({ node, ...menu }) => menu), filters: filterAreas.map(selector),
        behaviors: matches.filter(({ element }) => el.contains(element)).map(({ element, library }) => behavior(element, library))
      };
    })
  };
}
