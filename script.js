'use strict';

/*
  Maga'z — Demo PWA (Vanilla JS)
  Requisitos cubiertos:
  - Array local de productos (ejemplo)
  - Render dinámico con búsqueda en tiempo real + filtro por categoría
  - Modal de vista rápida (click en tarjeta)
  - Carrito con Side Drawer (cantidades + total)
  - Navegación "app-like": top bar (desktop) + bottom nav (móvil)
  - Pull-to-refresh (visual) + transiciones suaves entre secciones
*/

// Precios: pesos colombianos
const LOCALE = 'es-CO';
const CURRENCY_SYMBOL = '$';

// Catálogo en CSV (base de datos rápida)
const PRODUCT_CSV_URL = './productos.csv';

/**
 * Productos fallback (si el CSV no está disponible).
 * Nota: el catálogo real se carga desde `productos.csv`.
 */
const FALLBACK_PRODUCTS = [
  {
    id: '1',
    name: 'Labial Mate Rosé',
    category: 'Labios',
    brand: 'Trendy',
    oldPrice: 45000,
    price: 32000,
    image: 'imagenes/labial-rose.jpg',
    description: 'Lorem imsup'
  }
];

let PRODUCTS = [];
let productById = new Map();
let CATEGORIES = ['Todas'];

// Estado de la app
const state = {
  activeView: 'home',
  query: '',
  category: 'Todas',
  promo: 'all', // 'all' | 'offers'
  cart: new Map(), // productId -> quantity
  modalProductId: null
};

// Cache de nodos
const els = {
  appMain: null,
  searchInput: null,
  goHomeBtn: null,
  goHomeBtnCompact: null,
  heroCtaBtn: null,

  openMenuBtn: null,
  floatingMenu: null,
  adsScroller: null,
  adsPrevBtn: null,
  adsNextBtn: null,
  adsDots: null,
  adsTrack: null,

  productGridNew: null,
  brandRow: null,

  sectionNewArrivals: null,
  sectionBrands: null,
  sectionProducts: null,

  categoryHighlights: null,
  categoryChips: null,

  productGridHome: null,
  productGridCategories: null,

  resultsMeta: null,
  resultsMetaCategories: null,

  openCartBtn: null,
  closeCartBtn: null,
  cartDrawer: null,
  backdrop: null,
  cartBadge: null,
  cartList: null,
  cartEmpty: null,
  cartTotal: null,

  productModal: null,
  closeModalBtn: null,
  modalTitle: null,
  modalImage: null,
  modalCategory: null,
  modalBrand: null,
  modalOldPrice: null,
  modalPrice: null,
  modalDesc: null,
  modalAddBtn: null,

  ptr: null,
  ptrText: null
};

init().catch((err) => {
  // eslint-disable-next-line no-console
  console.warn('Error inicializando la app:', err);
});

async function init() {
  // DOM
  els.appMain = document.getElementById('appMain');
  els.searchInput = document.getElementById('searchInput');
  els.goHomeBtn = document.getElementById('goHomeBtn');
  els.goHomeBtnCompact = document.getElementById('goHomeBtnCompact');
  els.heroCtaBtn = document.getElementById('heroCtaBtn');

  els.openMenuBtn = document.getElementById('openMenuBtn');
  els.floatingMenu = document.getElementById('floatingMenu');
  els.adsScroller = document.getElementById('adsScroller');
  els.adsPrevBtn = document.getElementById('adsPrevBtn');
  els.adsNextBtn = document.getElementById('adsNextBtn');
  els.adsDots = document.getElementById('adsDots');
  els.adsTrack = document.getElementById('adsTrack');

  els.productGridNew = document.getElementById('productGridNew');
  els.brandRow = document.getElementById('brandRow');

  els.sectionNewArrivals = document.getElementById('sectionNewArrivals');
  els.sectionBrands = document.getElementById('sectionBrands');
  els.sectionProducts = document.getElementById('sectionProducts');

  els.categoryHighlights = document.getElementById('categoryHighlights');
  els.categoryChips = document.getElementById('categoryChips');

  els.productGridHome = document.getElementById('productGridHome');
  els.productGridCategories = document.getElementById('productGridCategories');

  els.resultsMeta = document.getElementById('resultsMeta');
  els.resultsMetaCategories = document.getElementById('resultsMetaCategories');

  els.openCartBtn = document.getElementById('openCartBtn');
  els.closeCartBtn = document.getElementById('closeCartBtn');
  els.cartDrawer = document.getElementById('cartDrawer');
  els.backdrop = document.getElementById('backdrop');
  els.cartBadge = document.getElementById('cartBadge');
  els.cartList = document.getElementById('cartList');
  els.cartEmpty = document.getElementById('cartEmpty');
  els.cartTotal = document.getElementById('cartTotal');

  els.productModal = document.getElementById('productModal');
  els.closeModalBtn = document.getElementById('closeModalBtn');
  els.modalTitle = document.getElementById('modalTitle');
  els.modalImage = document.getElementById('modalImage');
  els.modalCategory = document.getElementById('modalCategory');
  els.modalBrand = document.getElementById('modalBrand');
  els.modalOldPrice = document.getElementById('modalOldPrice');
  els.modalPrice = document.getElementById('modalPrice');
  els.modalDesc = document.getElementById('modalDesc');
  els.modalAddBtn = document.getElementById('modalAddBtn');

  els.ptr = document.getElementById('ptr');
  els.ptrText = document.getElementById('ptrText');

  // Catálogo
  await loadCatalog();

  // Render inicial
  renderCategoryHighlights();
  renderCategoryChips();
  renderProducts();
  renderCart();
  updateCartBadge();

  // Eventos
  bindEvents();

  // Header: colapsa al hacer scroll (PC + móvil)
  bindHeaderCollapseOnScroll();

  // Publicidad carrusel
  bindAdsCarousel();

  // Modo standalone (cuando está instalada como PWA)
  setStandaloneClass();

  // Service Worker
  registerServiceWorker();
}

function bindEvents() {
  // Búsqueda en tiempo real
  els.searchInput.addEventListener('input', () => {
    state.query = els.searchInput.value;
    renderProducts();
  });

  // Marca: vuelve a Inicio
  els.goHomeBtn.addEventListener('click', () => {
    goToView('home');
  });

  // Logo compacto: vuelve a Inicio
  if (els.goHomeBtnCompact) {
    els.goHomeBtnCompact.addEventListener('click', () => {
      goToView('home');
    });
  }

  // CTA hero (si existe): lleva a productos
  if (els.heroCtaBtn) {
    els.heroCtaBtn.addEventListener('click', () => {
      goToView('home');
      window.setTimeout(() => {
        els.sectionProducts?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    });
  }

  // Icono menú (hamburguesa)
  if (els.openMenuBtn) {
    els.openMenuBtn.addEventListener('click', () => {
      goToView('categories');
    });
  }

  // Menú flotante (NUEVO / OFERTAS / ...)
  if (els.floatingMenu) {
    els.floatingMenu.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('button[data-menu]');
      if (!btn) return;
      handleTopMenu(btn.dataset.menu, btn);
    });
  }

  // Drawer carrito
  els.openCartBtn.addEventListener('click', openDrawer);
  els.closeCartBtn.addEventListener('click', closeDrawer);
  els.backdrop.addEventListener('click', closeDrawer);

  // Modal
  els.closeModalBtn.addEventListener('click', closeModal);
  els.productModal.addEventListener('click', (e) => {
    // Click fuera del panel => cerrar
    if (e.target === els.productModal) closeModal();
  });

  // Bottom nav (móvil)
  document.querySelectorAll('.bottom-nav__item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav;
      if (!target) return;

      if (target === 'cart') {
        openDrawer();
        return;
      }

      goToView(target);
    });
  });

  // Footer (demo): evita recargas por submit
  document.querySelectorAll('.footer-subscribe').forEach((form) => {
    form.addEventListener('submit', (e) => e.preventDefault());
  });

  // Teclado: Escape cierra overlays
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('is-modal-open')) {
      closeModal();
      return;
    }
    if (document.body.classList.contains('is-drawer-open')) {
      closeDrawer();
    }
  });

  // Pull-to-refresh (visual) sobre el contenedor scrolleable
  bindPullToRefresh();
}

/* =========================
   Header colapsable (scroll)
   ========================= */

function bindHeaderCollapseOnScroll() {
  const header = document.querySelector('.app-header');
  if (!header || !els.appMain) return;

  const COLLAPSE_AT = 12;
  let rafId = 0;

  function update() {
    rafId = 0;
    header.classList.toggle('is-collapsed', els.appMain.scrollTop > COLLAPSE_AT);
  }

  els.appMain.addEventListener(
    'scroll',
    () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    },
    { passive: true }
  );

  // Estado inicial (por si el navegador restaura scroll)
  update();
}

/* =========================
   Navegación / Vistas
   ========================= */

function goToView(viewName) {
  if (!viewName || viewName === state.activeView) return;

  // Cierra overlays por si acaso
  closeDrawer();
  closeModal();

  const current = document.querySelector('.view.is-active');
  const next = document.querySelector(`.view[data-view="${viewName}"]`);
  if (!next) return;

  state.activeView = viewName;

  // Animación simple: el actual se marca como leaving, el nuevo como active
  if (current && current !== next) {
    current.classList.remove('is-active');
    current.classList.add('is-leaving');
    window.setTimeout(() => current.classList.remove('is-leaving'), 200);
  }

  // Asegura que no queden múltiples "activos"
  document.querySelectorAll('.view').forEach((v) => {
    if (v !== next) v.classList.remove('is-active');
  });
  next.classList.add('is-active');

  // Estado visual en bottom nav (no marcamos "cart" como tab)
  document.querySelectorAll('.bottom-nav__item').forEach((btn) => {
    const nav = btn.dataset.nav;
    if (!nav || nav === 'cart') return;
    btn.classList.toggle('is-active', nav === viewName);
  });

  // Vuelve arriba para que se sienta como cambio de pantalla
  els.appMain.scrollTo({ top: 0, behavior: 'smooth' });
}

/* =========================
   Categorías / Filtros
   ========================= */

function renderCategoryHighlights() {
  // Cards horizontales en Inicio
  els.categoryHighlights.innerHTML = '';

  const cats = CATEGORIES.filter((c) => c !== 'Todas');
  for (const category of cats) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'category-card';
    card.setAttribute('aria-label', `Ver categoría ${category}`);

    const circle = document.createElement('div');
    circle.className = 'category-card__circle';
    circle.innerHTML = getCategoryIconSvg(category);

    const label = document.createElement('div');
    label.className = 'category-card__label';
    label.textContent = category;

    card.append(circle, label);

    card.addEventListener('click', () => {
      setPromo('all', false);
      setCategory(category);
      goToView('home');
      window.setTimeout(() => {
        els.sectionProducts?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    });

    els.categoryHighlights.appendChild(card);
  }
}

function renderCategoryChips() {
  // Chips en vista Categorías
  els.categoryChips.innerHTML = '';

  for (const category of CATEGORIES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.category = category;
    chip.textContent = category;

    if (category === state.category) chip.classList.add('is-active');

    chip.addEventListener('click', () => {
      setCategory(category);
    });

    els.categoryChips.appendChild(chip);
  }
}

function setCategory(category) {
  const resolved = resolveCategory(category);
  state.category = resolved;

  // Actualiza estado visual de chips
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.category === resolved);
  });

  renderProducts();
}

function resolveCategory(category) {
  const desired = String(category ?? '').trim();
  if (!desired) return 'Todas';
  const desiredLower = desired.toLowerCase();
  return CATEGORIES.find((c) => String(c).toLowerCase() === desiredLower) || desired;
}

/* =========================
   Productos
   ========================= */

function getFilteredProducts() {
  const q = state.query.trim().toLowerCase();

  return PRODUCTS.filter((p) => {
    const matchCategory = state.category === 'Todas' || p.category === state.category;
    const matchQuery = !q || p.name.toLowerCase().includes(q);
    const matchPromo = state.promo !== 'offers' || (typeof p.oldPrice === 'number' && p.oldPrice > p.price);
    return matchCategory && matchQuery && matchPromo;
  });
}

function renderProducts() {
  const filtered = getFilteredProducts();

  renderNewArrivals(filtered);
  renderBrands(filtered);

  renderProductGrid(els.productGridHome, filtered);
  renderProductGrid(els.productGridCategories, filtered);

  const meta = buildResultsMeta(filtered.length);
  els.resultsMeta.textContent = meta;
  els.resultsMetaCategories.textContent = meta;
}

function renderNewArrivals(filteredProducts) {
  if (!els.productGridNew) return;

  const sorted = [...filteredProducts].sort((a, b) => (b.__index ?? 0) - (a.__index ?? 0));
  const latest = sorted.slice(0, 6);
  renderProductGrid(els.productGridNew, latest);
}

function renderBrands(filteredProducts) {
  if (!els.brandRow) return;

  els.brandRow.innerHTML = '';

  // Dedupe sin importar mayúsculas/minúsculas para que sea más fácil mantener el CSV.
  const brandMap = new Map();
  for (const p of filteredProducts) {
    const b = String(p.brand || '').trim();
    if (!b) continue;
    const key = b.toLowerCase();
    if (!brandMap.has(key)) brandMap.set(key, b);
  }

  const brands = Array.from(brandMap.values()).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

  if (!brands.length) return;

  for (const brand of brands) {
    const chip = document.createElement('div');
    chip.className = 'brand-chip';

    const logo = document.createElement('div');
    logo.className = 'brand-chip__logo';
    logo.textContent = getBrandInitials(brand);

    const name = document.createElement('div');
    name.className = 'brand-chip__name';
    name.textContent = brand;

    chip.append(logo, name);
    els.brandRow.appendChild(chip);
  }
}

function setPromo(promo, shouldRender = true) {
  state.promo = promo;
  if (shouldRender) renderProducts();
}

function handleTopMenu(action, clickedBtn) {
  document.querySelectorAll('.floating-menu__btn').forEach((b) => b.classList.remove('is-active'));
  clickedBtn?.classList?.add('is-active');

  if (action === 'new') {
    setPromo('all', false);
    setCategory('Todas');
    goToView('home');
    window.setTimeout(() => {
      els.sectionNewArrivals?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return;
  }

  if (action === 'offers') {
    setPromo('offers', false);
    setCategory('Todas');
    goToView('home');
    window.setTimeout(() => {
      els.sectionProducts?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return;
  }

  if (action === 'brands') {
    setPromo('all', false);
    setCategory('Todas');
    goToView('home');
    window.setTimeout(() => {
      els.sectionBrands?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return;
  }

  if (action === 'makeup') {
    setPromo('all', false);
    setCategory('Maquillaje');
    goToView('home');
    window.setTimeout(() => {
      els.sectionProducts?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return;
  }

  if (action === 'skincare') {
    setPromo('all', false);
    setCategory('Cuidado facial');
    goToView('home');
    window.setTimeout(() => {
      els.sectionProducts?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return;
  }

  if (action === 'accessories') {
    setPromo('all', false);
    setCategory('Accesorios');
    goToView('home');
    window.setTimeout(() => {
      els.sectionProducts?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }
}

function bindAdsCarousel() {
  if (!els.adsScroller) return;

  const viewport = els.adsScroller;
  const track = els.adsTrack;
  const dotsWrap = els.adsDots;
  const prevBtn = els.adsPrevBtn;
  const nextBtn = els.adsNextBtn;

  if (!track || !dotsWrap) return;

  const slides = Array.from(track.querySelectorAll('.ads-slide'));
  if (!slides.length) return;

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const behavior = reduceMotion ? 'auto' : 'smooth';

  let activeIndex = 0;
  let raf = 0;

  const clampIndex = (i) => {
    const total = slides.length;
    if (total <= 0) return 0;
    return ((i % total) + total) % total;
  };

  const scrollToIndex = (index) => {
    const safe = clampIndex(index);
    const slide = slides[safe];
    if (!slide) return;
    viewport.scrollTo({ left: slide.offsetLeft, behavior });
  };

  const getClosestIndex = () => {
    const center = viewport.scrollLeft + viewport.clientWidth / 2;
    let best = 0;
    let bestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const slideCenter = slide.offsetLeft + slide.clientWidth / 2;
      const dist = Math.abs(center - slideCenter);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }

    return best;
  };

  const renderDots = () => {
    dotsWrap.innerHTML = '';
    for (let i = 0; i < slides.length; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'ads-dot';
      dot.dataset.index = String(i);
      dot.setAttribute('aria-label', `Ir a publicidad ${i + 1}`);

      dot.addEventListener('click', () => {
        scrollToIndex(i);
      });

      dotsWrap.appendChild(dot);
    }
  };

  const updateUI = () => {
    const dots = Array.from(dotsWrap.querySelectorAll('.ads-dot'));
    for (let i = 0; i < dots.length; i++) {
      const isActive = i === activeIndex;
      dots[i].classList.toggle('is-active', isActive);
      if (isActive) {
        dots[i].setAttribute('aria-current', 'true');
      } else {
        dots[i].removeAttribute('aria-current');
      }
    }

    if (slides.length < 2) {
      prevBtn?.setAttribute('hidden', '');
      nextBtn?.setAttribute('hidden', '');
      dotsWrap.setAttribute('hidden', '');
    } else {
      prevBtn?.removeAttribute('hidden');
      nextBtn?.removeAttribute('hidden');
      dotsWrap.removeAttribute('hidden');
    }
  };

  renderDots();
  updateUI();

  prevBtn?.addEventListener('click', () => {
    scrollToIndex(activeIndex - 1);
  });

  nextBtn?.addEventListener('click', () => {
    scrollToIndex(activeIndex + 1);
  });

  viewport.addEventListener('scroll', () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      const idx = getClosestIndex();
      if (idx !== activeIndex) {
        activeIndex = idx;
        updateUI();
      }
    });
  });

  viewport.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollToIndex(activeIndex - 1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollToIndex(activeIndex + 1);
    }
  });
}

function getBrandInitials(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return 'M';

  const parts = cleaned.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || '';
  const second = parts.length > 1 ? parts[1]?.[0] : parts[0]?.[1] || '';
  return (first + second).toUpperCase();
}

function getCategoryIconSvg(category) {
  const key = String(category || '').trim().toLowerCase();

  if (key.includes('lab')) {
    return `
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path fill="currentColor" d="M9 3a2 2 0 0 1 2 2v7.2l1.2 1.2V5a2 2 0 1 1 4 0v9.2c0 .53-.21 1.04-.59 1.41l-3.3 3.3c-.38.38-.59.89-.59 1.42V22H8v-2.68c0-.53.21-1.04.59-1.41l1.41-1.41V5a2 2 0 0 1 2-2H9Z"/>
      </svg>
    `;
  }

  if (key.includes('ojo')) {
    return `
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path fill="currentColor" d="M12 5c5.5 0 9.7 4.1 10.9 6.3a1.3 1.3 0 0 1 0 1.4C21.7 14.9 17.5 19 12 19S2.3 14.9 1.1 12.7a1.3 1.3 0 0 1 0-1.4C2.3 9.1 6.5 5 12 5Zm0 3.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z"/>
      </svg>
    `;
  }

  if (key.includes('rost') || key.includes('cara') || key.includes('fac') || key.includes('base')) {
    return `
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10.01 10.01 0 0 0 12 2Zm-3 9a1.2 1.2 0 1 1 1.2-1.2A1.2 1.2 0 0 1 9 11Zm6 0a1.2 1.2 0 1 1 1.2-1.2A1.2 1.2 0 0 1 15 11Zm-7.1 3.7a1 1 0 0 1 1.4.2 3.4 3.4 0 0 0 5.4 0 1 1 0 0 1 1.6 1.2 5.4 5.4 0 0 1-8.6 0 1 1 0 0 1 .2-1.4Z"/>
      </svg>
    `;
  }

  if (key.includes('acces') || key.includes('broch') || key.includes('herra')) {
    return `
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path fill="currentColor" d="M20.6 3.4a2 2 0 0 0-2.8 0l-8 8 2.8 2.8 8-8a2 2 0 0 0 0-2.8ZM8.4 12.6 3 18v3h3l5.4-5.4-3-3Z"/>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path fill="currentColor" d="M12 2l1.5 5.3L19 9l-5.5 1.7L12 16l-1.5-5.3L5 9l5.5-1.7L12 2Z"/>
    </svg>
  `;
}

function renderProductGrid(container, products) {
  if (!container) return;

  container.innerHTML = '';

  if (!products.length) {
    const empty = document.createElement('div');
    empty.className = 'card card--padded';
    empty.innerHTML = '<p class="muted">No hay productos que coincidan con tu búsqueda.</p>';
    container.appendChild(empty);
    return;
  }

  for (const product of products) {
    container.appendChild(createProductCard(product));
  }
}

function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'product-card';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Abrir vista rápida: ${product.name}`);

  const imgWrap = document.createElement('div');
  imgWrap.className = 'product-card__img';

  const imgInner = document.createElement('div');
  imgInner.className = 'product-card__img-inner';

  const img = document.createElement('img');
  img.src = product.image;
  img.alt = product.name;
  img.loading = 'lazy';

  img.addEventListener('error', () => {
    img.src = makePlaceholderImage(product.name);
  });

  imgInner.appendChild(img);
  imgWrap.appendChild(imgInner);

  const info = document.createElement('div');
  info.className = 'product-card__info';

  const category = document.createElement('p');
  category.className = 'product-card__category';
  category.textContent = product.category;

  const title = document.createElement('h3');
  title.className = 'product-card__title';
  title.textContent = product.name;

  const brand = document.createElement('p');
  brand.className = 'product-card__brand';
  brand.textContent = product.brand || '';

  const prices = document.createElement('div');
  prices.className = 'product-card__prices';

  const showOldPrice = typeof product.oldPrice === 'number' && Number.isFinite(product.oldPrice) && product.oldPrice > product.price;
  if (showOldPrice) {
    const oldPrice = document.createElement('div');
    oldPrice.className = 'product-card__old-price';
    oldPrice.textContent = formatMoney(product.oldPrice);
    prices.appendChild(oldPrice);
  }

  const price = document.createElement('div');
  price.className = 'product-card__price';
  price.textContent = formatMoney(product.price);
  prices.appendChild(price);

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'product-card__add';
  addBtn.textContent = 'Añadir a la bolsa';

  // Evita que el click del botón abra el modal
  addBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(product.id, 1);
  });

  info.append(category, title);
  if (product.brand) info.append(brand);
  info.append(prices);

  card.append(imgWrap, info, addBtn);

  // Click/tap en tarjeta => modal
  card.addEventListener('click', () => openModal(product.id));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openModal(product.id);
    }
  });

  return card;
}

function buildResultsMeta(count) {
  const parts = [];
  parts.push(`${count} producto${count === 1 ? '' : 's'}`);

  if (state.category !== 'Todas') parts.push(`Categoría: ${state.category}`);
  if (state.promo === 'offers') parts.push('Solo ofertas');

  const q = state.query.trim();
  if (q) parts.push(`Búsqueda: “${q}”`);

  return parts.join(' • ');
}

/* =========================
   Modal: Vista rápida
   ========================= */

function openModal(productId) {
  const product = productById.get(productId);
  if (!product) return;

  closeDrawer();

  state.modalProductId = productId;

  els.modalTitle.textContent = product.name;
  els.modalImage.src = product.image;
  els.modalImage.alt = product.name;

  if (els.modalCategory) {
    els.modalCategory.textContent = product.category;
  }

  if (els.modalBrand) {
    const hasBrand = Boolean(String(product.brand || '').trim());
    els.modalBrand.textContent = hasBrand ? String(product.brand).trim() : '';
    els.modalBrand.toggleAttribute('hidden', !hasBrand);
  }

  if (els.modalOldPrice) {
    const showOld = typeof product.oldPrice === 'number' && product.oldPrice > product.price;
    els.modalOldPrice.textContent = showOld ? formatMoney(product.oldPrice) : '';
    els.modalOldPrice.toggleAttribute('hidden', !showOld);
  }

  els.modalPrice.textContent = formatMoney(product.price);
  els.modalDesc.textContent = product.description || '';

  // Botón del modal: agrega y abre el carrito
  els.modalAddBtn.onclick = () => {
    addToCart(productId, 1);
    closeModal();
    openDrawer();
  };

  document.body.classList.add('is-modal-open');
  els.productModal.setAttribute('aria-hidden', 'false');
  els.productModal.focus({ preventScroll: true });
}

function closeModal() {
  if (!document.body.classList.contains('is-modal-open')) return;

  state.modalProductId = null;
  document.body.classList.remove('is-modal-open');
  els.productModal.setAttribute('aria-hidden', 'true');
}

/* =========================
   Carrito: Side Drawer
   ========================= */

function openDrawer() {
  closeModal();

  renderCart();

  document.body.classList.add('is-drawer-open');
  els.cartDrawer.setAttribute('aria-hidden', 'false');
  els.backdrop.setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  if (!document.body.classList.contains('is-drawer-open')) return;

  document.body.classList.remove('is-drawer-open');
  els.cartDrawer.setAttribute('aria-hidden', 'true');
  els.backdrop.setAttribute('aria-hidden', 'true');
}

function addToCart(productId, qty) {
  const product = productById.get(productId);
  if (!product) return;

  const current = state.cart.get(productId) || 0;
  state.cart.set(productId, current + qty);

  renderCart();
  updateCartBadge();
}

function setCartQty(productId, qty) {
  if (qty <= 0) {
    state.cart.delete(productId);
  } else {
    state.cart.set(productId, qty);
  }

  renderCart();
  updateCartBadge();
}

function getCartTotals() {
  let itemsCount = 0;
  let total = 0;

  for (const [productId, qty] of state.cart.entries()) {
    const product = productById.get(productId);
    if (!product) continue;

    itemsCount += qty;
    total += product.price * qty;
  }

  return { itemsCount, total };
}

function updateCartBadge() {
  const { itemsCount } = getCartTotals();
  els.cartBadge.textContent = String(itemsCount);
}

function renderCart() {
  const { total } = getCartTotals();

  els.cartList.innerHTML = '';

  if (state.cart.size === 0) {
    els.cartEmpty.style.display = 'block';
    els.cartTotal.textContent = formatMoney(0);
    return;
  }

  els.cartEmpty.style.display = 'none';

  for (const [productId, qty] of state.cart.entries()) {
    const product = productById.get(productId);
    if (!product) continue;

    els.cartList.appendChild(createCartItem(product, qty));
  }

  els.cartTotal.textContent = formatMoney(total);
}

function createCartItem(product, qty) {
  const item = document.createElement('div');
  item.className = 'cart-item';

  const imgWrap = document.createElement('div');
  imgWrap.className = 'cart-item__img';
  const img = document.createElement('img');
  img.src = product.image;
  img.alt = product.name;
  img.loading = 'lazy';
  imgWrap.appendChild(img);

  const info = document.createElement('div');
  const title = document.createElement('p');
  title.className = 'cart-item__title';
  title.textContent = product.name;

  const price = document.createElement('p');
  price.className = 'cart-item__price';
  price.textContent = `${formatMoney(product.price)} · ${product.category}`;

  const remove = document.createElement('span');
  remove.className = 'remove-link';
  remove.textContent = 'Eliminar';
  remove.setAttribute('role', 'button');
  remove.tabIndex = 0;
  remove.addEventListener('click', () => setCartQty(product.id, 0));
  remove.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setCartQty(product.id, 0);
    }
  });

  info.append(title, price, remove);

  const controls = document.createElement('div');
  controls.className = 'qty';

  const minus = document.createElement('button');
  minus.type = 'button';
  minus.className = 'qty__btn';
  minus.setAttribute('aria-label', `Reducir cantidad de ${product.name}`);
  minus.textContent = '−';
  minus.addEventListener('click', () => setCartQty(product.id, qty - 1));

  const value = document.createElement('span');
  value.className = 'qty__value';
  value.textContent = String(qty);

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.className = 'qty__btn';
  plus.setAttribute('aria-label', `Aumentar cantidad de ${product.name}`);
  plus.textContent = '+';
  plus.addEventListener('click', () => setCartQty(product.id, qty + 1));

  controls.append(minus, value, plus);

  item.append(imgWrap, info, controls);
  return item;
}

/* =========================
   Pull-to-refresh (visual)
   ========================= */

function bindPullToRefresh() {
  const PTR_MAX = 120;
  const PTR_THRESHOLD = 80;
  const PTR_BASE_Y = -72; // coincide con el CSS

  let startY = null;
  let dist = 0;
  let loading = false;

  function showPtr(distance) {
    const y = PTR_BASE_Y + distance;
    els.ptr.style.setProperty('--ptr-y', `${y}px`);
    els.ptr.classList.add('is-visible');

    if (!loading) {
      els.ptrText.textContent = distance >= PTR_THRESHOLD ? 'Suelta para refrescar' : 'Desliza para refrescar';
    }
  }

  function hidePtr() {
    els.ptr.classList.remove('is-visible', 'is-loading');
    els.ptr.style.setProperty('--ptr-y', `${PTR_BASE_Y}px`);
    els.ptrText.textContent = 'Desliza para refrescar';
    dist = 0;
  }

  els.appMain.addEventListener(
    'touchstart',
    (e) => {
      if (loading) return;
      if (document.body.classList.contains('is-modal-open') || document.body.classList.contains('is-drawer-open')) return;

      // Solo inicia si estamos arriba del scroll
      if (els.appMain.scrollTop <= 0) {
        startY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );

  els.appMain.addEventListener(
    'touchmove',
    (e) => {
      if (startY === null || loading) return;

      const currentY = e.touches[0].clientY;
      const dy = currentY - startY;

      if (dy <= 0) return;

      // Evita el "rebote" y mostramos el indicador
      e.preventDefault();

      dist = Math.min(dy, PTR_MAX);
      showPtr(dist);
    },
    { passive: false }
  );

  els.appMain.addEventListener(
    'touchend',
    async () => {
      if (startY === null || loading) return;

      const shouldRefresh = dist >= PTR_THRESHOLD;
      startY = null;

      if (!shouldRefresh) {
        hidePtr();
        return;
      }

      // Simula refresco
      loading = true;
      els.ptr.classList.add('is-loading');
      els.ptrText.textContent = 'Actualizando…';

      await sleep(650);

      // En un caso real, aquí harías fetch de catálogo
      renderProducts();

      els.ptrText.textContent = 'Actualizado';
      await sleep(450);

      hidePtr();
      loading = false;
    },
    { passive: true }
  );
}

/* =========================
   Utilidades
   ========================= */

function formatMoney(amount) {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `${CURRENCY_SYMBOL}${safe.toLocaleString(LOCALE)}`;
}

async function loadCatalog() {
  let fromCsv = [];

  try {
    fromCsv = await loadProductsFromCsv(PRODUCT_CSV_URL);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('No se pudo cargar el catálogo CSV:', err);
  }

  setCatalog(fromCsv.length ? fromCsv : FALLBACK_PRODUCTS);
}

function setCatalog(products) {
  PRODUCTS = products.map((p, idx) => ({ ...normalizeProduct(p), __index: idx }));
  productById = new Map(PRODUCTS.map((p) => [p.id, p]));
  CATEGORIES = ['Todas', ...Array.from(new Set(PRODUCTS.map((p) => p.category)))];

  if (!CATEGORIES.includes(state.category)) {
    state.category = 'Todas';
  }
}

function normalizeProduct(raw) {
  const id = String(raw?.id ?? '').trim();
  const name = String(raw?.name ?? raw?.nombre ?? '').trim();
  const category = String(raw?.category ?? raw?.categoria ?? '').trim() || 'General';
  const brand = String(raw?.brand ?? raw?.marca ?? '').trim();

  const price = toPesoInt(raw?.price ?? raw?.precio_actual);
  const oldPriceRaw = raw?.oldPrice ?? raw?.precio_anterior;
  const oldPrice = oldPriceRaw === '' || oldPriceRaw === null || typeof oldPriceRaw === 'undefined' ? null : toPesoInt(oldPriceRaw);

  const imageRaw = String(raw?.image ?? raw?.imagen ?? '').trim();
  const image = imageRaw || makePlaceholderImage(name || 'Producto');

  const description = String(raw?.description ?? raw?.descripcion ?? raw?.descripción ?? '').trim();

  return {
    id: id || cryptoSafeId(name),
    name: name || 'Producto',
    category,
    brand,
    oldPrice: Number.isFinite(oldPrice) ? oldPrice : null,
    price,
    image,
    description
  };
}

function toPesoInt(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : 0;
  const raw = String(value ?? '').trim();
  if (!raw) return 0;

  // Acepta formatos como "$ 32.000", "57.000", "15000"
  const digits = raw.replaceAll(/[^0-9]/g, '');
  if (!digits) return 0;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) ? n : 0;
}

function cryptoSafeId(seed) {
  const base = String(seed || '').trim() || 'p';
  return `p-${base.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replaceAll(/(^-|-$)/g, '')}`;
}

async function loadProductsFromCsv(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return [];

  const text = (await res.text()).replace(/^\uFEFF/, '');
  const rows = parseCSV(text);
  if (rows.length < 2) return [];

  const header = rows[0].map((h) => String(h).trim().toLowerCase());
  const index = new Map(header.map((h, i) => [h, i]));
  const get = (row, key) => {
    const i = index.get(key);
    return typeof i === 'number' ? row[i] : '';
  };

  const getAny = (row, keys) => {
    for (const key of keys) {
      const val = get(row, key);
      if (val !== '' && val !== null && typeof val !== 'undefined') return val;
    }
    return '';
  };

  const out = [];

  for (const row of rows.slice(1)) {
    const id = String(get(row, 'id')).trim();
    const nombre = String(get(row, 'nombre')).trim();
    const categoria = String(get(row, 'categoria')).trim();
    const marca = String(get(row, 'marca')).trim();

    const precioAnteriorStr = String(get(row, 'precio_anterior')).trim();
    const precioActualStr = String(get(row, 'precio_actual')).trim();

    const imagen = String(get(row, 'imagen')).trim();
    const descripcion = String(getAny(row, ['descripcion', 'descripción', 'description'])).trim();

    if (!nombre) continue;

    out.push({
      id: id || cryptoSafeId(nombre),
      name: nombre,
      category: categoria || 'General',
      brand: marca,
      oldPrice: precioAnteriorStr ? toPesoInt(precioAnteriorStr) : null,
      price: precioActualStr ? toPesoInt(precioActualStr) : 0,
      image: imagen,
      description: descripcion
    });
  }

  return out;
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }

      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === ',') {
      row.push(field);
      field = '';
      continue;
    }

    if (ch === '\n') {
      row.push(field);
      field = '';

      if (row.some((c) => String(c).trim() !== '')) rows.push(row);
      row = [];
      continue;
    }

    if (ch === '\r') {
      continue;
    }

    field += ch;
  }

  row.push(field);
  if (row.some((c) => String(c).trim() !== '')) rows.push(row);

  return rows;
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function setStandaloneClass() {
  // iOS usa navigator.standalone; Chrome/Edge usan display-mode
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // eslint-disable-next-line no-undef
    (typeof navigator !== 'undefined' && navigator.standalone === true);

  if (isStandalone) {
    document.documentElement.classList.add('is-standalone');
  }
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  try {
    await navigator.serviceWorker.register('./sw.js');
  } catch (err) {
    // No bloquea la app si falla (por ejemplo, si se abre desde file://)
    // eslint-disable-next-line no-console
    console.warn('Service Worker no pudo registrarse:', err);
  }
}

function makePlaceholderImage(label) {
  // SVG minimalista con gradient suave (data URI)
  const safe = String(label).slice(0, 18);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#FFF1F6"/>
          <stop offset="1" stop-color="#FFD1DC"/>
        </linearGradient>
        <linearGradient id="a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#D85C79"/>
          <stop offset="1" stop-color="#B84C65"/>
        </linearGradient>
      </defs>

      <rect width="800" height="800" rx="64" fill="url(#g)"/>
      <circle cx="400" cy="360" r="240" fill="#fff" opacity="0.55"/>
      <circle cx="400" cy="360" r="210" fill="none" stroke="#C8A15A" stroke-width="18" opacity="0.85"/>

      <text x="400" y="390" text-anchor="middle"
        font-family="system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
        font-size="90" font-weight="800" fill="url(#a)">
        MGz
      </text>
      <text x="400" y="470" text-anchor="middle"
        font-family="system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
        font-size="42" font-weight="650" fill="#7A636D">
        ${escapeXml(safe)}
      </text>
    </svg>
  `;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str) {
  // Evita romper el SVG si el texto tiene caracteres especiales
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
