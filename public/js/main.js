// public/js/main.js - HZ Store Dynamic Homepage Logic
let loadedProductsMap = new Map();

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize navbar authentication state & cart count
  updateNavbarAuth();

  // 2. Check optional URL parameters (?category=...&search=...)
  const params = new URLSearchParams(window.location.search);
  const initialCategory = params.get('category') || '';
  const initialSearch = params.get('search') || '';

  const searchInput = document.querySelector('.search-input');
  if (searchInput && initialSearch) {
    searchInput.value = initialSearch;
  }

  // 3. Load categories & products
  loadCategories(initialCategory);
  loadProducts(initialCategory, initialSearch);
  highlightActiveCategoryPill(initialCategory);

  // 4. Setup search & category filter listeners
  setupSearch();
});

// Load distinct categories into search dropdown
async function loadCategories(selectedCategory = '') {
  const select = document.querySelector('.search-select');
  if (!select) return;

  const res = await apiFetch('/api/products');
  if (res.ok && res.data && res.data.data) {
    const categories = [...new Set(res.data.data.map(p => p.category))];
    select.innerHTML = '<option value="">All</option>';
    categories.forEach(cat => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      if (selectedCategory && cat.toLowerCase() === selectedCategory.toLowerCase()) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });
  }
}

// Highlight matching category pill
function highlightActiveCategoryPill(category = '') {
  const pills = document.querySelectorAll('.cat-pill');
  pills.forEach(pill => {
    const pillCat = pill.getAttribute('data-cat') || '';
    if (pillCat.toLowerCase() === (category || '').toLowerCase()) {
      pill.classList.add('active');
    } else {
      pill.classList.remove('active');
    }
  });
}

// Filter from category pills or navigation links
function filterByCategory(category = '') {
  const select = document.querySelector('.search-select');
  const searchInput = document.querySelector('.search-input');
  const searchVal = searchInput ? searchInput.value.trim() : '';

  if (select) {
    select.value = category;
  }
  highlightActiveCategoryPill(category);
  loadProducts(category, searchVal);

  const anchor = document.getElementById('popular-products-anchor');
  if (anchor && category) {
    anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// Build reusable HZ Store product card element
function buildProductCard(product) {
  const isAvailable = product.stock > 0;
  const isLowStock = isAvailable && product.stock < 5;
  const ratingVal = typeof product.rating === 'number' && product.rating > 0 ? product.rating : 4.5;
  const fullStars = Math.round(ratingVal);
  const starsText = '★'.repeat(Math.min(5, fullStars)) + '☆'.repeat(Math.max(0, 5 - fullStars));

  const box = document.createElement('div');
  box.className = 'box';

  box.innerHTML = `
    <div class="box-content">
      <span class="product-category-tag">${escapeHtml(product.category || 'Catalog')}</span>
      <h2 class="clickable-product" style="cursor: pointer;" onclick="openProductDetailModal('${product._id}')">${escapeHtml(product.title)}</h2>
      <div class="box-img clickable-product" style="cursor: pointer;" onclick="openProductDetailModal('${product._id}')">
        <img
          src="${escapeHtml(getSafeImageSrc(product.image))}"
          alt="${escapeHtml(product.title)}"
          class="product-card-img"
          decoding="async"
          onerror="handleImageError(this)"
        >
      </div>
      <div class="product-meta">
        <div class="product-rating-row">
          <span>${starsText}</span>
          <span class="rating-num">${ratingVal.toFixed(1)}</span>
        </div>
        <p class="product-price">$${Number(product.price).toFixed(2)}</p>
        <p class="product-stock ${isAvailable ? 'in-stock' : 'out-of-stock'}">
          ${!isAvailable ? 'Currently unavailable' : isLowStock ? `Low Stock (${product.stock} left)` : `In Stock (${product.stock})`}
        </p>
        <div class="card-actions">
          <button
            class="add-to-cart-btn"
            data-id="${product._id}"
            ${!isAvailable ? 'disabled' : ''}
          >
            ${isAvailable ? 'Add to Cart' : 'Out of Stock'}
          </button>
          <button type="button" class="details-btn" onclick="openProductDetailModal('${product._id}')">
            Details
          </button>
        </div>
      </div>
    </div>
  `;

  const btn = box.querySelector('.add-to-cart-btn');
  if (btn && isAvailable) {
    btn.addEventListener('click', () => handleAddToCart(product._id, product.title));
  }

  return box;
}

// Fetch and render products dynamically
async function loadProducts(category = '', search = '') {
  const shopSection = document.getElementById('products-grid') || document.querySelector('.shop-section');
  const featuredWrapper = document.getElementById('featured-wrapper');
  const featuredSection = document.getElementById('featured-section');
  const catalogHeading = document.getElementById('catalog-heading');
  const catalogCount = document.getElementById('catalog-count');

  if (!shopSection) return;

  // Show loading indicator
  shopSection.innerHTML = `
    <div class="loading-box">
      <div class="loading-spinner"></div>
      <p style="font-size: 1.05rem; color: #666666; margin-top: 8px;">Loading HZ Store products...</p>
    </div>
  `;

  let url = '/api/products?';
  if (category) url += `category=${encodeURIComponent(category)}&`;
  if (search) url += `search=${encodeURIComponent(search)}&`;

  const res = await apiFetch(url);

  if (!res.ok || !res.data) {
    if (featuredWrapper) featuredWrapper.style.display = 'none';
    shopSection.innerHTML = `
      <div class="empty-box">
        <p>⚠️ Failed to load HZ Store products. Please check server connection.</p>
      </div>
    `;
    return;
  }

  const products = res.data.data || [];
  loadedProductsMap.clear();
  products.forEach(p => loadedProductsMap.set(p._id, p));

  // Update headings & counts cleanly
  if (catalogHeading) {
    if (category && search) {
      catalogHeading.textContent = `${category} — "${search}"`;
    } else if (category) {
      catalogHeading.textContent = `${category} Collection`;
    } else if (search) {
      catalogHeading.textContent = `Search Results for "${search}"`;
    } else {
      catalogHeading.textContent = 'Popular Products';
    }
  }
  if (catalogCount) {
    catalogCount.textContent = `Showing ${products.length} product${products.length === 1 ? '' : 's'}`;
  }

  // Render Featured Products strip only on default unfiltered catalog view
  if (featuredWrapper && featuredSection) {
    if (!category && !search && products.length >= 4) {
      const topFeatured = [...products]
        .filter(p => p.stock > 0)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))
        .slice(0, 4);

      featuredSection.innerHTML = '';
      topFeatured.forEach(item => featuredSection.appendChild(buildProductCard(item)));
      featuredWrapper.style.display = 'block';
    } else {
      featuredWrapper.style.display = 'none';
    }
  }

  if (products.length === 0) {
    shopSection.innerHTML = `
      <div class="empty-box">
        <h2 style="margin-bottom: 8px; color: #171717;">No products found</h2>
        <p style="margin-bottom: 16px;">Try searching for a different keyword or explore all HZ Store categories.</p>
        <button class="add-to-cart-btn" style="width: auto; padding: 10px 24px;" onclick="resetSearch()">View All Products</button>
      </div>
    `;
    return;
  }

  // Render all matching products
  shopSection.innerHTML = '';
  products.forEach(product => {
    shopSection.appendChild(buildProductCard(product));
  });
}

// ── Product Details Modal Logic ───────────────────────────────────────────────
function openProductDetailModal(productId) {
  const product = loadedProductsMap.get(productId);
  if (!product) return;

  const modal = document.getElementById('product-detail-modal');
  const titleEl = document.getElementById('modal-product-title');
  const imgEl = document.getElementById('modal-product-img');
  const catEl = document.getElementById('modal-product-category');
  const ratingEl = document.getElementById('modal-product-rating');
  const priceEl = document.getElementById('modal-product-price');
  const stockEl = document.getElementById('modal-product-stock');
  const descEl = document.getElementById('modal-product-desc');
  const addBtn = document.getElementById('modal-add-to-cart-btn');

  if (titleEl) titleEl.textContent = product.title;
  if (imgEl) {
    imgEl.onerror = () => handleImageError(imgEl);
    imgEl.src = getSafeImageSrc(product.image);
    imgEl.alt = product.title;
  }
  if (catEl) catEl.textContent = product.category || 'General';

  const ratingNum = typeof product.rating === 'number' ? product.rating : 4.5;
  const starsCount = Math.round(ratingNum);
  const starsHtml = '★'.repeat(starsCount) + '☆'.repeat(Math.max(0, 5 - starsCount));
  if (ratingEl) ratingEl.innerHTML = `<span>${starsHtml}</span> <strong style="color: #222222; margin-left: 5px;">${ratingNum.toFixed(1)} out of 5</strong>`;

  if (priceEl) priceEl.textContent = `$${Number(product.price).toFixed(2)}`;

  const isAvailable = product.stock > 0;
  if (stockEl) {
    if (isAvailable) {
      stockEl.innerHTML = `<span style="color: #0d7a4f; font-weight: 700; font-size: 1rem;">In Stock (${product.stock} available)</span>`;
    } else {
      stockEl.innerHTML = `<span style="color: #c5221f; font-weight: 700; font-size: 1rem;">Currently unavailable</span>`;
    }
  }

  if (descEl) descEl.textContent = product.description || 'No detailed description available.';

  if (addBtn) {
    if (isAvailable) {
      addBtn.disabled = false;
      addBtn.textContent = 'Add to Cart';
      addBtn.style.opacity = '1';
      addBtn.style.cursor = 'pointer';
      addBtn.onclick = () => {
        handleAddToCart(product._id, product.title);
        closeProductDetailModal();
      };
    } else {
      addBtn.disabled = true;
      addBtn.textContent = 'Out of Stock';
      addBtn.style.opacity = '0.6';
      addBtn.style.cursor = 'not-allowed';
      addBtn.onclick = null;
    }
  }

  if (modal) modal.style.display = 'flex';
}

function closeProductDetailModal() {
  const modal = document.getElementById('product-detail-modal');
  if (modal) modal.style.display = 'none';
}

// Add to Cart handler
async function handleAddToCart(productId, productTitle) {
  if (!isLoggedIn()) {
    showToast('Please sign in to add items to your cart', 'error');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 1200);
    return;
  }

  const res = await apiFetch('/api/cart', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity: 1 })
  });

  if (res.ok) {
    showToast(`Added to Cart: ${productTitle.substring(0, 30)}...`, 'success');
    const cartCountEl = document.getElementById('cart-count');
    if (cartCountEl && res.data && res.data.cart) {
      cartCountEl.textContent = res.data.cart.totalItems || 0;
    }
  } else {
    showToast(res.data?.message || 'Failed to add item to cart', 'error');
  }
}

// Search and filter interactions
function setupSearch() {
  const searchInput = document.querySelector('.search-input');
  const searchIcon = document.querySelector('.search-icon');
  const searchSelect = document.querySelector('.search-select');

  function triggerSearch() {
    const searchVal = searchInput ? searchInput.value.trim() : '';
    const categoryVal = searchSelect ? searchSelect.value : '';
    highlightActiveCategoryPill(categoryVal);
    loadProducts(categoryVal, searchVal);
  }

  if (searchIcon) {
    searchIcon.style.cursor = 'pointer';
    searchIcon.addEventListener('click', triggerSearch);
  }

  if (searchInput) {
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        triggerSearch();
      }
    });
  }

  if (searchSelect) {
    searchSelect.addEventListener('change', triggerSearch);
  }
}

function resetSearch() {
  const searchInput = document.querySelector('.search-input');
  const searchSelect = document.querySelector('.search-select');
  if (searchInput) searchInput.value = '';
  if (searchSelect) searchSelect.value = '';
  highlightActiveCategoryPill('');
  loadProducts();
}
