const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
menuToggle?.addEventListener('click', () => {
  mainNav.classList.toggle('open');
  menuToggle.innerHTML = mainNav.classList.contains('open') ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
});
mainNav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mainNav.classList.remove('open')));

// Navegación por apartados: solo se muestra el contenido de la sección activa.
const pageSections = {
  inicio: ['#inicio', '.ticker'],
  empresa: ['#empresa', '.stats-band', '.recognition', '.campaign-banners', '.gallery', '.leadership'],
  productos: ['#productos'],
  aplicaciones: ['#aplicaciones'],
  logistica: ['#logistica', '.equipment-section'],
  conocimiento: ['#conocimiento'],
  contacto: ['#cotizador', '#contacto']
};
const pageHashes = Object.fromEntries(
  Object.entries(pageSections).flatMap(([page, selectors]) =>
    selectors.map(selector => [selector.startsWith('#') ? selector : null, page]).filter(([hash]) => hash)
  )
);
function showPage(page, updateHash = false) {
  if (!pageSections[page]) page = 'inicio';
  document.body.dataset.page = page;
  document.querySelectorAll('main > *').forEach(section => section.classList.remove('page-visible'));
  pageSections[page].forEach(selector => document.querySelectorAll(selector).forEach(section => section.classList.add('page-visible')));
  document.querySelector('.footer')?.classList.toggle('page-footer-visible', page === 'contacto');
  mainNav?.querySelectorAll('a[href^="#"]').forEach(link => {
    const active = pageHashes[link.getAttribute('href')] === page;
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (updateHash) history.pushState(null, '', page === 'inicio' ? '#inicio' : `#${Object.keys(pageHashes).find(hash => pageHashes[hash] === page)?.slice(1) || 'inicio'}`);
  window.scrollTo({ top: 0, behavior: 'instant' });
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const page = pageHashes[link.getAttribute('href')];
  if (!page) return;
  event.preventDefault();
  showPage(page, true);
  mainNav?.classList.remove('open');
  if (menuToggle) menuToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
});
window.addEventListener('popstate', () => {
  showPage(pageHashes[location.hash] || 'inicio');
});
window.addEventListener('hashchange', () => {
  showPage(pageHashes[location.hash] || 'inicio');
});
showPage(pageHashes[location.hash] || 'inicio');


const productSelect = document.getElementById('productSelect');
const quantityInput = document.getElementById('quantity');
const estimateValue = document.getElementById('estimateValue');
function updateEstimate() {
  const price = Number(productSelect.value);
  const qty = Math.max(1, Number(quantityInput.value) || 1);
  quantityInput.value = qty;
  estimateValue.textContent = price > 0
    ? 'S/ ' + (price * qty).toLocaleString('es-PE', {minimumFractionDigits:2, maximumFractionDigits:2})
    : 'A cotizar';
}
productSelect?.addEventListener('change', updateEstimate);
quantityInput?.addEventListener('input', updateEstimate);
document.getElementById('minusQty')?.addEventListener('click', () => { quantityInput.value = Math.max(1, Number(quantityInput.value) - 1); updateEstimate(); });
document.getElementById('plusQty')?.addEventListener('click', () => { quantityInput.value = Math.min(9999, Number(quantityInput.value) + 1); updateEstimate(); });

const GMC_WHATSAPP_PHONE = '573159056227'; // +57 315 9056227, número comercial confirmado.

function openWhatsApp(message) {
  const phone = GMC_WHATSAPP_PHONE;
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

document.getElementById('sendQuote')?.addEventListener('click', () => {
  const option = productSelect.options[productSelect.selectedIndex];
  const name = option.dataset.name;
  const qty = Math.max(1, Number(quantityInput.value) || 1);
  const price = Number(productSelect.value);
  const gross = price * qty;
  const breakdown = taxInclusiveBreakdown(gross);
  const total = price > 0 ? `${money(gross)} (IGV incluido; valor de venta ${money(breakdown.net)} + IGV ${money(breakdown.tax)})` : 'A cotizar';
  openWhatsApp(`Hola, GMC BLUE. Deseo solicitar una cotización.\\n\\nPresentación: ${name}\\nCantidad: ${qty}\\nEstimado referencial: ${total}\\n\\nPor favor, confirmen precio, disponibilidad y condiciones de entrega.`);
});
// Delegación de eventos: también funciona cuando el catálogo se renderiza desde Supabase.
document.querySelector('#productos .product-grid')?.addEventListener('click', event => {
  const button = event.target.closest('.add-quote');
  if (!button) return;
  const productName = button.dataset.product || 'Producto GMC BLUE';
  const catalogMatch = findCatalogProduct({ name: productName });
  addProductToCart({
    name: catalogMatch?.name || productName,
    price: catalogMatch ? (window.gmcGetEffectiveProductPrice ? window.gmcGetEffectiveProductPrice(catalogMatch) : Number(catalogMatch.price)) : Math.max(0, Number(button.dataset.price) || 0),
    image: catalogMatch?.image_url || button.dataset.image || button.closest('.product-card')?.querySelector('img')?.getAttribute('src') || '',
    productId: button.dataset.productId || catalogMatch?.id || null,
    unit: 'unidad'
  });
  openCart();
});
const contactMessage = 'Hola, GMC BLUE. Quisiera recibir información sobre sus presentaciones de urea automotriz y condiciones de cotización.';
['contactWhatsapp','floatingWhatsapp'].forEach(id => document.getElementById(id)?.addEventListener('click', e => {
  e.preventDefault(); openWhatsApp(contactMessage);
}));
document.getElementById('year').textContent = new Date().getFullYear();

document.getElementById('contactEmail')?.addEventListener('click', function(e) {
  e.preventDefault();
  const email = 'gmcblue2020@gmail.com';
  const subject = encodeURIComponent('Solicitud de cotización - GMC BLUE');
  const body = encodeURIComponent('Hola, GMC BLUE.\n\nDeseo solicitar una cotización de urea automotriz.\n- Presentación de interés: \n- Cantidad estimada: \n- Ciudad de entrega: \n\nQuedo atento a su respuesta.');
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile) {
    window.location.href = 'mailto:' + email + '?subject=' + subject + '&body=' + body;
  } else {
    const gmailUrl = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + email + '&su=' + subject + '&body=' + body;
    window.open(gmailUrl, '_blank', 'noopener,noreferrer');
  }
});




// Mantiene un solo video reproduciéndose y muestra sus controles rápidos.
document.querySelectorAll('.video-grid video, .video-featured video').forEach(video => {
  const frame = video.closest('.video-frame');
  video.addEventListener('play', () => {
    frame?.classList.add('is-playing');
    document.querySelectorAll('.video-grid video, .video-featured video').forEach(other => {
      if (other !== video && !other.paused) other.pause();
    });
  });
  ['pause', 'ended'].forEach(event => video.addEventListener(event, () => frame?.classList.remove('is-playing')));
});

// Controles compactos: retroceder y adelantar 10 segundos.
document.querySelectorAll('.video-grid video, .video-featured video').forEach(video => {
  const frame = video.closest('.video-frame');
  if (!frame || frame.querySelector('.video-seek-controls')) return;
  const controls = document.createElement('div');
  controls.className = 'video-seek-controls';
  controls.setAttribute('aria-label', 'Controles rápidos del video');
  [[-10, 'Retroceder 10 segundos', 'fa-backward'], [10, 'Adelantar 10 segundos', 'fa-forward']].forEach(([delta, label, icon]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'video-seek-button';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i>`;
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const duration = Number.isFinite(video.duration) ? video.duration : Infinity;
      try { video.currentTime = Math.max(0, Math.min(duration, (Number(video.currentTime) || 0) + delta)); } catch (_) {}
    });
    controls.append(button);
  });
  frame.append(controls);
});

// Animaciones de entrada al desplazarse: si no hay soporte, el contenido sigue visible.
document.documentElement.classList.add('has-js-motion');
const revealItems = document.querySelectorAll(
  '.intro-grid, .stat, .product-card, .feature-split, .logistics-card, .equipment-grid figure, .recognition, .video-card, .gallery-grid figure, .quote-panel, .leader-photo, .leader-copy, .contact-card'
);
revealItems.forEach((item, index) => {
  item.classList.add('js-reveal');
  if (item.classList.contains('product-card') || item.classList.contains('video-card')) {
    item.style.setProperty('--reveal-delay', `${(index % 4) * 75}ms`);
  }
});

if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });

  document.querySelectorAll('.js-reveal').forEach(item => revealObserver.observe(item));
} else {
  document.querySelectorAll('.js-reveal').forEach(item => item.classList.add('is-visible'));
}


/* =========================================================
   GMC BLUE · VISOR DE FOTOGRAFÍAS (LIGHTBOX)
   Abre las imágenes en tamaño ampliado, con teclado y móvil.
   ========================================================= */
(() => {
  const images = [...document.querySelectorAll(
    'main img:not(.brand img):not(.footer-brand img)'
  )].filter(img => !img.closest('.brand, .footer-brand'));

  if (!images.length) return;

  const overlay = document.createElement('div');
  overlay.className = 'gmc-lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Visor de fotografías');
  overlay.innerHTML = `
    <button class="lightbox-close" type="button" aria-label="Cerrar imagen"><i class="fa-solid fa-xmark"></i></button>
    <button class="lightbox-prev" type="button" aria-label="Imagen anterior"><i class="fa-solid fa-chevron-left"></i></button>
    <figure class="lightbox-figure">
      <img class="lightbox-image" alt="">
      <figcaption class="lightbox-caption"></figcaption>
    </figure>
    <button class="lightbox-next" type="button" aria-label="Imagen siguiente"><i class="fa-solid fa-chevron-right"></i></button>
    <div class="lightbox-counter" aria-live="polite"></div>
    <p class="lightbox-hint">Usa ← → para navegar · ESC para cerrar</p>
  `;
  document.body.appendChild(overlay);

  const largeImage = overlay.querySelector('.lightbox-image');
  const caption = overlay.querySelector('.lightbox-caption');
  const counter = overlay.querySelector('.lightbox-counter');
  const closeButton = overlay.querySelector('.lightbox-close');
  let activeIndex = 0;
  let previousFocus = null;

  function showImage(index) {
    activeIndex = (index + images.length) % images.length;
    const source = images[activeIndex];
    largeImage.src = source.currentSrc || source.src;
    largeImage.alt = source.alt || 'Fotografía GMC BLUE';
    caption.textContent = source.alt || '';
    counter.textContent = `${activeIndex + 1} / ${images.length}`;
  }

  function openImage(index) {
    previousFocus = document.activeElement;
    showImage(index);
    overlay.classList.add('is-open');
    document.body.classList.add('lightbox-open');
    closeButton.focus();
  }

  function closeImage() {
    overlay.classList.remove('is-open');
    document.body.classList.remove('lightbox-open');
    largeImage.removeAttribute('src');
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  }

  images.forEach((img, index) => {
    img.classList.add('gmc-zoomable');
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', `Ampliar imagen: ${img.alt || 'fotografía GMC BLUE'}`);
    img.addEventListener('click', () => openImage(index));
    img.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openImage(index);
      }
    });
  });

  closeButton.addEventListener('click', closeImage);
  overlay.querySelector('.lightbox-prev').addEventListener('click', () => showImage(activeIndex - 1));
  overlay.querySelector('.lightbox-next').addEventListener('click', () => showImage(activeIndex + 1));
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closeImage();
  });
  document.addEventListener('keydown', event => {
    if (!overlay.classList.contains('is-open')) return;
    if (event.key === 'Escape') closeImage();
    if (event.key === 'ArrowRight') showImage(activeIndex + 1);
    if (event.key === 'ArrowLeft') showImage(activeIndex - 1);
  });
})();

// Respeta la preferencia del visitante por reducir animaciones.


/* Refuerzo de apertura para la galería: permite abrir la foto al pulsar cualquier
   zona de la tarjeta, no solamente el área exacta del elemento img. */
(() => {
  const gallery = document.querySelector('.gallery-grid');
  if (!gallery) return;
  gallery.querySelectorAll('figure').forEach(figure => {
    figure.setAttribute('tabindex', '0');
    figure.setAttribute('role', 'button');
    figure.setAttribute('aria-label', 'Ampliar fotografía');
    figure.addEventListener('click', event => {
      // El clic en la imagen ya lo gestiona el visor principal.
      // Si el clic cae en otra parte de la tarjeta, se activa la imagen asociada.
      if (event.target.closest('img')) return;
      const image = figure.querySelector('img');
      image?.click();
    });
    figure.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        figure.querySelector('img')?.click();
      }
    });
  });
})();


/* =========================================================
   GMC BLUE · CARRITO DE COMPRAS
   Carrito local, cantidades, totales y pedido por WhatsApp.
   ========================================================= */
const GMC_PRODUCTS = [
  { name: 'Bidón automotriz 20 L', price: 65, image: 'assets/bidon_gmc.jpg', productId: 'b89f4890-f3d2-428c-bb98-082b4c7fe3c7' },
  { name: 'Caja de urea 20 L', price: 58, image: 'assets/caja_gmc.jpg', productId: 'd260b806-4911-4f2b-8565-d0201c71fb84' },
  { name: 'Cilindro industrial 208 L', price: 529, image: 'assets/cilindro_gmc.jpg', productId: '78496b2c-5f14-493b-ad94-22ad169f4ebd' },
  { name: 'Contenedor IBC 1,000 L', price: 1600, image: 'assets/ibc_gmc.jpg', productId: 'f9e57a6c-ce47-4f7d-ac3f-4fd8e65e68eb' }
];
const CART_STORAGE_KEY = 'gmcBlueCartV2';
const normalizeProductName = value => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let gmcCatalogProducts = Array.isArray(window.gmcCatalogProducts) ? window.gmcCatalogProducts : [];
function findCatalogProduct(item) {
  const key = normalizeProductName(item?.name);
  return gmcCatalogProducts.find(product =>
    normalizeProductName(product.name) === key
  ) || null;
}

// API limitada para la sección de listas guardadas de Mi cuenta.
window.gmcGetCartSnapshot = () => gmcCart.map(item => {
  const match = gmcCatalogProducts.find(p => p.id === item.productId) || findCatalogProduct(item);
  return { productId: match?.id || item.productId || null, sku: match?.sku || item.sku || null, name: match?.name || String(item.name || ''), qty: Math.min(9999, Math.max(1, Number(item.qty) || 1)) };
});
window.gmcMergeSavedListIntoCart = (savedItems = []) => {
  let added = 0, skipped = [];
  for (const saved of savedItems) {
    const product = gmcCatalogProducts.find(p => p.id === saved.product_id)
      || gmcCatalogProducts.find(p => p.sku && p.sku === saved.sku)
      || findCatalogProduct({ name: saved.product_name });
    if (!product) { skipped.push(saved.product_name || saved.sku || 'Producto'); continue; }
    const effective = window.gmcGetEffectiveProductPrice ? window.gmcGetEffectiveProductPrice(product) : Number(product.price || 0);
    const image = product.image_url || 'assets/bidon_gmc.jpg';
    const existing = gmcCart.find(item => item.productId === product.id || normalizeProductName(item.name) === normalizeProductName(product.name));
    const qty = Math.min(9999, Math.max(1, Number(saved.quantity) || 1));
    if (existing) { existing.qty = Math.min(9999, existing.qty + qty); existing.productId = product.id; existing.name = product.name; existing.price = effective; existing.image = image; existing.sku = product.sku; }
    else gmcCart.push({ productId: product.id, name: product.name, sku: product.sku, price: effective, image, unit: 'unidad', qty });
    added++;
  }
  saveCart(); renderCart(); if (added) openCart();
  return { added, skipped };
};
function hydrateCartProductIds() {
  let changed = false;
  gmcCart.forEach(item => {
    const match = findCatalogProduct(item);
    if (match?.id && item.productId !== match.id) {
      item.productId = match.id;
      changed = true;
    }
    if (match) {
      item.name = match.name;
      item.sku = match.sku || item.sku;
      item.price = window.gmcGetEffectiveProductPrice ? window.gmcGetEffectiveProductPrice(match) : Number(match.price);
      item.image = match.image_url || item.image;
    }
  });
  if (changed) saveCart();
  renderCart();
}
let gmcCart = [];
try {
  const previous = localStorage.getItem(CART_STORAGE_KEY)
    ?? localStorage.getItem('gmcBlueCartV1')
    ?? '[]';
  const stored = JSON.parse(previous);
  if (Array.isArray(stored)) gmcCart = stored.filter(item =>
    item && typeof item.name === 'string' && Number.isFinite(Number(item.price)) &&
    Number.isFinite(Number(item.qty)) && Number(item.qty) > 0
  );
} catch (_) { gmcCart = []; }

const cartDrawer = document.getElementById('cartDrawer');
const cartBackdrop = document.getElementById('cartBackdrop');
const cartItemsEl = document.getElementById('cartItems');
const cartCountEl = document.getElementById('cartCount');
const cartTotalEl = document.getElementById('cartTotal');
const cartNetEl = document.getElementById('cartNet');
const cartTaxEl = document.getElementById('cartTax');
const money = value => 'S/ ' + Number(value).toLocaleString('es-PE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
// Los precios del catálogo ya incluyen IGV. Esta función solo desglosa el impuesto;
// nunca lo vuelve a sumar al total ni modifica los importes enviados a Supabase.
const GMC_IGV_RATE = 0.18;
const taxInclusiveBreakdown = gross => {
  const total = Math.max(0, Number(gross) || 0);
  const net = total / (1 + GMC_IGV_RATE);
  return { net, tax: total - net, total };
};

function saveCart() {
  try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(gmcCart)); } catch (_) {}
}
function addProductToCart(product) {
  const existing = gmcCart.find(item => normalizeProductName(item.name) === normalizeProductName(product.name));
  if (existing) {
    existing.qty += 1;
    if (product.productId) existing.productId = product.productId;
    if (product.price !== undefined) existing.price = product.price;
    if (product.image) existing.image = product.image;
  } else gmcCart.push({ ...product, qty: 1 });
  saveCart();
  renderCart();
}
function changeCartQty(index, delta) {
  if (!gmcCart[index]) return;
  gmcCart[index].qty += delta;
  if (gmcCart[index].qty <= 0) gmcCart.splice(index, 1);
  saveCart();
  renderCart();
}
function removeCartItem(index) {
  gmcCart.splice(index, 1);
  saveCart();
  renderCart();
}
function renderCart() {
  if (!cartItemsEl) return;
  const totalQty = gmcCart.reduce((sum, item) => sum + item.qty, 0);
  const total = gmcCart.reduce((sum, item) => sum + item.price * item.qty, 0);
  if (cartCountEl) cartCountEl.textContent = totalQty > 99 ? '99+' : String(totalQty);
  const taxBreakdown = taxInclusiveBreakdown(total);
  if (cartTotalEl) cartTotalEl.textContent = money(total);
  if (cartNetEl) cartNetEl.textContent = money(taxBreakdown.net);
  if (cartTaxEl) cartTaxEl.textContent = money(taxBreakdown.tax);
  if (!gmcCart.length) {
    cartItemsEl.innerHTML = '<div class="cart-empty"><i class="fa-solid fa-cart-shopping"></i><b>Tu carrito está vacío</b><span>Agrega una presentación para comenzar tu pedido.</span></div>';
    return;
  }
  cartItemsEl.innerHTML = gmcCart.map((item, index) => `
    <article class="cart-item">
      <img src="${item.image}" alt="" loading="lazy">
      <div class="cart-item-main">
        <b>${escapeCartText(item.name)}</b>
        <span class="cart-item-price">${item.price > 0 ? money(item.price) + ' / unidad' : 'Precio a cotizar'}</span>
        <div class="cart-item-controls">
          <div class="cart-qty">
            <button type="button" data-cart-minus="${index}" aria-label="Disminuir cantidad">−</button>
            <span>${item.qty}</span>
            <button type="button" data-cart-plus="${index}" aria-label="Aumentar cantidad">+</button>
          </div>
          <button type="button" class="cart-remove" data-cart-remove="${index}">Eliminar</button>
        </div>
      </div>
      <strong class="cart-line-total">${item.price > 0 ? money(item.price * item.qty) : 'A cotizar'}</strong>
    </article>`).join('');
}
function escapeCartText(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function openCart() {
  cartDrawer?.classList.add('is-open');
  cartDrawer?.setAttribute('aria-hidden', 'false');
  cartBackdrop?.removeAttribute('hidden');
  document.body.classList.add('cart-open');
  document.getElementById('cartClose')?.focus();
}
function closeCart() {
  cartDrawer?.classList.remove('is-open');
  cartDrawer?.setAttribute('aria-hidden', 'true');
  cartBackdrop?.setAttribute('hidden', '');
  document.body.classList.remove('cart-open');
}
document.getElementById('cartToggle')?.addEventListener('click', openCart);
document.getElementById('cartClose')?.addEventListener('click', closeCart);
cartBackdrop?.addEventListener('click', closeCart);
cartItemsEl?.addEventListener('click', event => {
  const minus = event.target.closest('[data-cart-minus]');
  const plus = event.target.closest('[data-cart-plus]');
  const remove = event.target.closest('[data-cart-remove]');
  if (minus) changeCartQty(Number(minus.dataset.cartMinus), -1);
  if (plus) changeCartQty(Number(plus.dataset.cartPlus), 1);
  if (remove) removeCartItem(Number(remove.dataset.cartRemove));
});
document.getElementById('cartClear')?.addEventListener('click', () => {
  gmcCart = [];
  saveCart();
  renderCart();
});
document.getElementById('cartCheckout')?.addEventListener('click', async event => {
  const button = event.currentTarget;
  if (!gmcCart.length) { openCart(); return; }
  const client = window.gmcSupabaseClient;
  const { data: sessionData } = client ? await client.auth.getSession() : { data: { session: null } };
  const user = sessionData?.session?.user;
  if (!user) {
    const lines = gmcCart.map(item => {
      const lineTotal = item.price > 0 ? money(item.price * item.qty) : 'A cotizar';
      return `• ${item.name} | Cantidad: ${item.qty} | ${lineTotal}`;
    });
    const total = gmcCart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const hasQuote = gmcCart.some(item => item.price <= 0);
    const tax = taxInclusiveBreakdown(total);
    const messageBase = `Hola, GMC BLUE. Deseo solicitar este pedido:\n\n${lines.join('\n')}\n\nSubtotal (sin IGV): ${money(tax.net)}\nIGV incluido (18%): ${money(tax.tax)}\nTotal referencial (IGV incluido): ${money(total)}${hasQuote ? '\nHay productos pendientes de cotización.' : ''}\n\nPor favor, confirmen disponibilidad, precio final y condiciones de entrega.`;
    openWhatsApp(messageBase);
    return;
  }

  // Un usuario autenticado solo puede registrar productos sincronizados con
  // Supabase. Evita crear pedidos con tarjetas locales o datos desactualizados.
  if (window.gmcCatalogSyncStatus !== 'ready') {
    const reason = window.gmcCatalogSyncError || 'El catálogo todavía no ha confirmado sus productos activos.';
    alert(`No se puede registrar el pedido porque el catálogo no está sincronizado con Supabase. ${reason} Recarga la página y vuelve a intentarlo.`);
    return;
  }

  // Resolver UUIDs faltantes directamente desde Supabase antes de crear el pedido.
  // Esto también repara carritos antiguos guardados en localStorage.
  const normalizeNameForLookup = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  const originalText = button.innerHTML;
  button.disabled = true;
  button.textContent = 'Registrando pedido…';
  try {
    const { data: activeProducts, error: productsError } = await client
      .from('products')
      .select('id,name,sku,price,active')
      .eq('active', true);

    if (productsError) throw new Error(`No se pudo verificar el catálogo en Supabase: ${productsError.message}`);

    // El precio referencial IBC de S/ 1,600 es respaldo visual local mientras la
    // base siga en cero. No se registra un pedido con un precio discrepante.
    const ibcDatabaseProduct = (activeProducts || []).find(product => product.sku === '1000L-IBC');
    if (gmcCart.some(item => item.productId === 'f9e57a6c-ce47-4f7d-ac3f-4fd8e65e68eb' || normalizeProductName(item.name).includes('contenedor ibc')) &&
        (!ibcDatabaseProduct || Number(ibcDatabaseProduct.price) !== 1600)) {
      throw new Error('El IBC figura con precio S/ 1,600 en la web, pero Supabase todavía no confirma ese precio. No se registró el pedido. Actualiza primero el precio del SKU 1000L-IBC en Supabase. Tu carrito se conserva.');
    }

    const productsByName = new Map(
      (activeProducts || []).map(product => [normalizeNameForLookup(product.name), product])
    );

    const items = [];
    for (const item of gmcCart) {
      let product = item.productId
        ? (activeProducts || []).find(candidate => candidate.id === item.productId)
        : null;

      if (!product) {
        product = productsByName.get(normalizeNameForLookup(item.name));
      }

      if (!product?.id) {
        throw new Error(`No se encontró "${item.name}" como producto activo en Supabase. Elimina ese artículo del carrito y agrégalo nuevamente desde el catálogo actualizado.`);
      }

      // Reconciliar el carrito con el UUID y precio actuales de la base de datos.
      item.productId = product.id;
      item.name = product.name;
      item.price = Number(product.price);
      items.push({ product_id: product.id, quantity: item.qty });
    }
    saveCart();
    renderCart();

    // Construir el resumen después de reconciliar los datos con Supabase,
    // para que el mensaje y el total no conserven precios antiguos del carrito.
    const lines = gmcCart.map(item => {
      const lineTotal = item.price > 0 ? money(item.price * item.qty) : 'A cotizar';
      return `• ${item.name} | Cantidad: ${item.qty} | ${lineTotal}`;
    });
    const total = gmcCart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const hasQuote = gmcCart.some(item => item.price <= 0);
    const tax = taxInclusiveBreakdown(total);
    const messageBase = `Hola, GMC BLUE. Deseo solicitar este pedido:\n\n${lines.join('\n')}\n\nSubtotal (sin IGV): ${money(tax.net)}\nIGV incluido (18%): ${money(tax.tax)}\nTotal referencial (IGV incluido): ${money(total)}${hasQuote ? '\nHay productos pendientes de cotización.' : ''}\n\nPor favor, confirmen disponibilidad, precio final y condiciones de entrega.`;

    const { data: orderId, error } = await client.rpc('gmc_create_order', {
      p_items: items,
      p_notes: hasQuote ? 'Incluye producto(s) a cotizar. Confirmar precio final y disponibilidad por WhatsApp.' : 'Solicitud de cotización desde la web GMC BLUE.'
    });
    if (error) {
      if (error.code === '22023' && /producto.*disponible/i.test(error.message || '')) {
        const submitted = items.map(item => `${item.product_id} (cantidad ${item.quantity})`).join(', ');
        throw new Error(`La función de pedidos no encuentra como activo uno de estos UUID: ${submitted}. Verifica que la función y la tabla products estén en el mismo proyecto de Supabase. Detalle original: ${error.message}`);
      }
      throw error;
    }
    if (!orderId) throw new Error('Supabase no devolvió el identificador del pedido.');
    const orderMessage = `${messageBase}\n\nCódigo de pedido GMC BLUE: ${orderId}`;
    openWhatsApp(orderMessage);
    button.textContent = 'Pedido registrado ✓';
    // El carrito se conserva hasta que el cliente decida vaciarlo.
  } catch (error) {
    console.error('GMC BLUE: no se pudo registrar el pedido.', error);
    alert(`No se pudo registrar el pedido: ${error.message || 'Error de conexión'}. Tu carrito se conserva. Puedes volver a intentarlo.`);
    button.innerHTML = originalText;
  } finally {
    button.disabled = false;
  }
});
renderCart();
window.addEventListener('gmc:catalog-loaded', event => {
  gmcCatalogProducts = Array.isArray(event.detail?.products) ? event.detail.products : [];
  hydrateCartProductIds();
});

/* =========================================================
   GMC BLUE · SONIDO DE GOTA EN INTERACCIONES
   Activo por defecto; AudioContext se inicia en el primer gesto
   del usuario para respetar las políticas de reproducción del navegador.
   ========================================================= */
let audioContext = null;
let soundReady = false;

function playDropSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audioContext ||= new AudioCtx();
    if (audioContext.state === 'suspended') audioContext.resume();

    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(980, now);
    oscillator.frequency.exponentialRampToValueAtTime(520, now + 0.095);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.15);
  } catch (_) {
    // El sonido es decorativo: nunca debe interrumpir una acción comercial.
  }
}

document.addEventListener('click', event => {
  const interactive = event.target.closest(
    'button, a, input, select, textarea, [role="button"], .product-card'
  );
  if (!interactive) return;

  // El primer clic autoriza al navegador a crear/reanudar el contexto de audio.
  if (!soundReady) {
    soundReady = true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      try {
        audioContext ||= new AudioCtx();
        if (audioContext.state === 'suspended') audioContext.resume();
      } catch (_) {}
    }
  }
  playDropSound();
}, true);

/* =========================================================
   GMC BLUE · GALERÍA TÁCTIL Y CIERRE DIRECTO
   Clic sobre cualquier zona de la foto ampliada = cerrar.
   ========================================================= */
(() => {
  const overlay = document.querySelector('.gmc-lightbox');
  if (!overlay) return;
  const image = overlay.querySelector('.lightbox-image');
  let touchStartX = 0;
  let touchStartY = 0;

  // Al tocar la propia fotografía ampliada se cierra el visor.
  image?.addEventListener('click', event => {
    event.stopPropagation();
    overlay.querySelector('.lightbox-close')?.click();
  });

  overlay.addEventListener('touchstart', event => {
    if (!overlay.classList.contains('is-open') || !event.changedTouches.length) return;
    touchStartX = event.changedTouches[0].clientX;
    touchStartY = event.changedTouches[0].clientY;
  }, { passive: true });

  overlay.addEventListener('touchend', event => {
    if (!overlay.classList.contains('is-open') || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      overlay.querySelector(dx < 0 ? '.lightbox-next' : '.lightbox-prev')?.click();
    }
  }, { passive: true });
})();

// Escape cierra también el carrito cuando está abierto.
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('cart-open')) closeCart();
});
