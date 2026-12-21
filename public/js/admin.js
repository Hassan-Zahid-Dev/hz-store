// public/js/admin.js - Comprehensive Admin Central Operations (Stage 6)
let cachedOrders = [];
let cachedProducts = [];
let cachedCustomers = [];

document.addEventListener('DOMContentLoaded', () => {
  // 1. Verify admin role authorization on client
  const user = getUser();
  if (!isLoggedIn() || !user || user.role !== 'admin') {
    showToast('Access denied: Administrator privileges required', 'error');
    setTimeout(() => {
      window.location.href = '/';
    }, 1200);
    return;
  }

  // Display admin identity
  const userDisplay = document.getElementById('admin-user-display');
  if (userDisplay) {
    userDisplay.textContent = `Signed in as: ${user.name} (${user.email})`;
  }

  // 2. Load dashboard data
  loadAdminStats();
  loadAdminOrders();
  loadAdminProducts();
  loadAdminCustomers();

  // 3. Setup product modal form submit listener
  const prodForm = document.getElementById('product-form');
  if (prodForm) {
    prodForm.addEventListener('submit', handleProductFormSubmit);
  }
});

// Tab switcher (orders, products, customers)
function switchTab(tab) {
  const btnOrders = document.getElementById('tab-btn-orders');
  const btnProducts = document.getElementById('tab-btn-products');
  const btnCustomers = document.getElementById('tab-btn-customers');

  const secOrders = document.getElementById('section-orders');
  const secProducts = document.getElementById('section-products');
  const secCustomers = document.getElementById('section-customers');

  [btnOrders, btnProducts, btnCustomers].forEach(b => b && b.classList.remove('active'));
  [secOrders, secProducts, secCustomers].forEach(s => s && (s.style.display = 'none'));

  if (tab === 'orders') {
    if (btnOrders) btnOrders.classList.add('active');
    if (secOrders) secOrders.style.display = 'block';
  } else if (tab === 'products') {
    if (btnProducts) btnProducts.classList.add('active');
    if (secProducts) secProducts.style.display = 'block';
  } else if (tab === 'customers') {
    if (btnCustomers) btnCustomers.classList.add('active');
    if (secCustomers) secCustomers.style.display = 'block';
  }
}

// ── 1. Load Overview Metrics ──────────────────────────────────────────────────
async function loadAdminStats() {
  const res = await apiFetch('/api/orders/stats/summary');

  if (res.ok && res.data && res.data.stats) {
    const s = res.data.stats;
    const salesEl = document.getElementById('stat-sales');
    const ordersEl = document.getElementById('stat-orders');
    const prodsEl = document.getElementById('stat-products');
    const usersEl = document.getElementById('stat-users');

    if (salesEl) salesEl.textContent = `$${(s.totalSales || 0).toFixed(2)}`;
    if (ordersEl) ordersEl.textContent = s.totalOrders || 0;
    if (prodsEl) prodsEl.textContent = s.totalProducts || 0;
    if (usersEl) usersEl.textContent = s.totalUsers || 0;
  }
}

// ── 2. Order Management with Search and Filter ────────────────────────────────
async function loadAdminOrders() {
  const tbody = document.getElementById('admin-orders-table-body');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 25px;">Loading customer orders...</td></tr>';

  const res = await apiFetch('/api/orders');

  if (!res.ok) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: red;">Failed to load orders: ${escapeHtml(res.data?.message || 'Error')}</td></tr>`;
    return;
  }

  cachedOrders = res.data.orders || [];
  renderOrdersTable(cachedOrders);
}

function applyOrderFilters() {
  const searchInput = document.getElementById('order-search-input');
  const statusFilter = document.getElementById('order-status-filter');

  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const selectedStatus = statusFilter ? statusFilter.value : '';

  const filtered = cachedOrders.filter(order => {
    const matchesStatus = !selectedStatus || order.status === selectedStatus;

    const orderId = (order._id || '').toLowerCase();
    const custName = (order.userId?.name || order.shippingAddress?.fullName || '').toLowerCase();
    const custEmail = (order.userId?.email || '').toLowerCase();

    const matchesSearch = !query ||
      orderId.includes(query) ||
      custName.includes(query) ||
      custEmail.includes(query);

    return matchesStatus && matchesSearch;
  });

  renderOrdersTable(filtered);
}

function renderOrdersTable(orders) {
  const tbody = document.getElementById('admin-orders-table-body');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 25px; color: #555;">No orders matching your criteria.</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  orders.forEach(order => {
    const tr = document.createElement('tr');

    const customerName = order.userId?.name || order.shippingAddress?.fullName || 'Customer';
    const customerEmail = order.userId?.email || 'N/A';
    const dateStr = order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'N/A';
    const itemsCount = (order.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0);
    const totalFormatted = `$${(order.totalPrice || 0).toFixed(2)}`;

    const statuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    let optionsHtml = '';
    statuses.forEach(st => {
      optionsHtml += `<option value="${st}" ${st === order.status ? 'selected' : ''}>${st}</option>`;
    });

    tr.innerHTML = `
      <td style="font-family: monospace; font-weight: bold;">${escapeHtml(order._id.substring(order._id.length - 8))}</td>
      <td>
        <strong>${escapeHtml(customerName)}</strong><br>
        <span style="font-size: 0.75rem; color: #666;">${escapeHtml(customerEmail)}</span>
      </td>
      <td>${dateStr}</td>
      <td>${itemsCount} item(s)</td>
      <td style="font-weight: bold;">${totalFormatted}</td>
      <td>
        <span class="order-status-badge status-${escapeHtml(order.status)}">${escapeHtml(order.status)}</span>
      </td>
      <td>
        <div style="display: flex; gap: 6px; align-items: center;">
          <select id="status-sel-${order._id}" class="status-select">
            ${optionsHtml}
          </select>
          <button class="action-btn-sm" onclick="handleUpdateStatus('${order._id}')">Save</button>
        </div>
      </td>
    `;

    tbody.appendChild(tr);
  });
}

async function handleUpdateStatus(orderId) {
  const sel = document.getElementById(`status-sel-${orderId}`);
  if (!sel) return;

  const newStatus = sel.value;

  const res = await apiFetch(`/api/orders/${orderId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status: newStatus })
  });

  if (res.ok) {
    showToast(`Order status updated to "${newStatus}"`, 'success');
    loadAdminOrders();
    loadAdminStats(); // Refresh sales stats
    loadAdminProducts(); // Refresh stock in case of cancellation
  } else {
    showToast(res.data?.message || 'Failed to update order status', 'error');
  }
}

// ── 3. Product Catalog with Low-Stock / Out-of-Stock Badges & Filters ────────
async function loadAdminProducts() {
  const tbody = document.getElementById('admin-products-table-body');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 25px;">Loading catalog products...</td></tr>';

  const res = await apiFetch('/api/products');

  if (!res.ok) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: red;">Failed to load products: ${escapeHtml(res.data?.message || 'Error')}</td></tr>`;
    return;
  }

  cachedProducts = res.data.data || [];
  renderProductsTable(cachedProducts);
}

function applyProductFilters() {
  const searchInput = document.getElementById('product-search-input');
  const stockFilter = document.getElementById('product-stock-filter');

  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const filterType = stockFilter ? stockFilter.value : 'all';

  const filtered = cachedProducts.filter(prod => {
    const stock = Number(prod.stock) || 0;
    let matchesStock = true;

    if (filterType === 'low') {
      matchesStock = stock > 0 && stock < 5;
    } else if (filterType === 'out') {
      matchesStock = stock <= 0;
    } else if (filterType === 'instock') {
      matchesStock = stock >= 5;
    }

    const title = (prod.title || '').toLowerCase();
    const cat = (prod.category || '').toLowerCase();
    const matchesSearch = !query || title.includes(query) || cat.includes(query);

    return matchesStock && matchesSearch;
  });

  renderProductsTable(filtered);
}

function renderProductsTable(products) {
  const tbody = document.getElementById('admin-products-table-body');
  if (!tbody) return;

  if (products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 25px; color: #555;">No products matching your criteria.</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  products.forEach(prod => {
    const tr = document.createElement('tr');
    const stock = Number(prod.stock) || 0;

    let stockBadgeHtml = '';
    if (stock <= 0) {
      stockBadgeHtml = `<span class="stock-badge stock-out">Out of Stock (0)</span>`;
    } else if (stock < 5) {
      stockBadgeHtml = `<span class="stock-badge stock-low">Low Stock (${stock})</span>`;
    } else {
      stockBadgeHtml = `<span class="stock-badge stock-instock">In Stock (${stock})</span>`;
    }

    tr.innerHTML = `
      <td>
        <img src="${escapeHtml(getSafeImageSrc(prod.image))}" alt="${escapeHtml(prod.title)}" onerror="handleImageError(this)" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px; border: 1px solid #ddd;">
      </td>
      <td>
        <strong>${escapeHtml(prod.title)}</strong><br>
        <span style="font-size: 0.75rem; color: #666;">ID: ${prod._id}</span>
      </td>
      <td>${escapeHtml(prod.category)}</td>
      <td style="font-weight: bold;">$${(prod.price || 0).toFixed(2)}</td>
      <td>${stockBadgeHtml}</td>
      <td>
        <div style="display: flex; gap: 8px;">
          <button class="action-btn-sm" onclick="editProduct('${prod._id}')">Edit</button>
          <button class="action-btn-sm action-btn-danger" onclick="deleteProduct('${prod._id}', '${escapeHtml(prod.title)}')">Delete</button>
        </div>
      </td>
    `;

    tbody.appendChild(tr);
  });
}

// ── 4. Customer Management Tab ────────────────────────────────────────────────
async function loadAdminCustomers() {
  const tbody = document.getElementById('admin-customers-table-body');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 25px;">Loading customer accounts...</td></tr>';

  const res = await apiFetch('/api/auth/users');

  if (!res.ok) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: red;">Failed to load customers: ${escapeHtml(res.data?.message || 'Error')}</td></tr>`;
    return;
  }

  cachedCustomers = res.data.customers || [];

  if (cachedCustomers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 25px;">No registered accounts found.</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  cachedCustomers.forEach(cust => {
    const tr = document.createElement('tr');
    const regDate = cust.createdAt ? new Date(cust.createdAt).toLocaleDateString() : 'N/A';
    const roleBadge = cust.role === 'admin'
      ? '<span class="admin-title-badge" style="margin: 0;">Admin</span>'
      : '<span style="font-size: 0.85rem; color: #555;">Customer</span>';

    tr.innerHTML = `
      <td><strong>${escapeHtml(cust.name || 'User')}</strong></td>
      <td>${escapeHtml(cust.email || 'N/A')}</td>
      <td>${roleBadge}</td>
      <td>${regDate}</td>
      <td style="font-weight: bold; text-align: center;">${cust.orderCount || 0}</td>
    `;

    tbody.appendChild(tr);
  });
}

// ── 5. Product Modal Handlers (Custom Images & Custom Categories) ──────────────
function handleCategorySelectChange() {
  const sel = document.getElementById('prod-category');
  const customInput = document.getElementById('prod-custom-category');
  if (sel && customInput) {
    if (sel.value === 'custom') {
      customInput.style.display = 'block';
      customInput.focus();
    } else {
      customInput.style.display = 'none';
      customInput.value = '';
    }
  }
}

function handleImageSelectChange() {
  const sel = document.getElementById('prod-image');
  const customInput = document.getElementById('prod-custom-image');
  if (sel && customInput) {
    if (sel.value === 'custom') {
      customInput.style.display = 'block';
      customInput.focus();
    } else {
      customInput.style.display = 'none';
      customInput.value = '';
    }
  }
}

function openProductModal(prod = null) {
  const modal = document.getElementById('product-modal');
  const title = document.getElementById('modal-title');
  const idInput = document.getElementById('prod-id');
  const titleInput = document.getElementById('prod-title');
  const catSelect = document.getElementById('prod-category');
  const customCatInput = document.getElementById('prod-custom-category');
  const priceInput = document.getElementById('prod-price');
  const stockInput = document.getElementById('prod-stock');
  const imgSelect = document.getElementById('prod-image');
  const customImgInput = document.getElementById('prod-custom-image');
  const descInput = document.getElementById('prod-description');

  if (prod) {
    title.textContent = 'Edit Product';
    idInput.value = prod._id;
    titleInput.value = prod.title;
    priceInput.value = prod.price;
    stockInput.value = prod.stock;
    descInput.value = prod.description || '';

    // Handle Category: Predefined or Custom
    let foundCat = false;
    for (let i = 0; i < catSelect.options.length; i++) {
      if (catSelect.options[i].value === prod.category) {
        catSelect.selectedIndex = i;
        foundCat = true;
        break;
      }
    }
    if (!foundCat && prod.category) {
      catSelect.value = 'custom';
      customCatInput.style.display = 'block';
      customCatInput.value = prod.category;
    } else {
      customCatInput.style.display = 'none';
      customCatInput.value = '';
    }

    // Handle Image: Predefined or Custom
    let foundImg = false;
    for (let i = 0; i < imgSelect.options.length; i++) {
      if (imgSelect.options[i].value === prod.image) {
        imgSelect.selectedIndex = i;
        foundImg = true;
        break;
      }
    }
    if (!foundImg && prod.image) {
      imgSelect.value = 'custom';
      customImgInput.style.display = 'block';
      customImgInput.value = prod.image;
    } else {
      customImgInput.style.display = 'none';
      customImgInput.value = '';
    }
  } else {
    title.textContent = 'Add New Product';
    idInput.value = '';
    titleInput.value = '';
    priceInput.value = '';
    stockInput.value = '10';
    descInput.value = '';

    catSelect.selectedIndex = 0;
    customCatInput.style.display = 'none';
    customCatInput.value = '';

    imgSelect.selectedIndex = 0;
    customImgInput.style.display = 'none';
    customImgInput.value = '';
  }

  modal.style.display = 'flex';
}

function closeProductModal() {
  const modal = document.getElementById('product-modal');
  if (modal) modal.style.display = 'none';
}

function editProduct(productId) {
  const prod = cachedProducts.find(p => p._id === productId);
  if (prod) {
    openProductModal(prod);
  }
}

async function deleteProduct(productId, productTitle) {
  if (!confirm(`Are you sure you want to delete "${productTitle}"? This will also remove it from customer shopping carts.`)) {
    return;
  }

  const res = await apiFetch(`/api/products/${productId}`, {
    method: 'DELETE'
  });

  if (res.ok) {
    showToast('Product deleted successfully', 'success');
    loadAdminProducts();
    loadAdminStats();
  } else {
    showToast(res.data?.message || 'Failed to delete product', 'error');
  }
}

async function handleProductFormSubmit(e) {
  e.preventDefault();

  const id = document.getElementById('prod-id').value;
  const title = document.getElementById('prod-title').value.trim();

  // Category determination
  const catSelect = document.getElementById('prod-category');
  const customCatInput = document.getElementById('prod-custom-category');
  let category = catSelect.value === 'custom'
    ? customCatInput.value.trim()
    : catSelect.value;

  const price = Number(document.getElementById('prod-price').value);
  const stock = Number(document.getElementById('prod-stock').value);

  // Image determination
  const imgSelect = document.getElementById('prod-image');
  const customImgInput = document.getElementById('prod-custom-image');
  let image = imgSelect.value === 'custom'
    ? customImgInput.value.trim()
    : imgSelect.value;

  const description = document.getElementById('prod-description').value.trim();

  if (!title) {
    showToast('Please provide a valid product title', 'error');
    return;
  }
  if (!category) {
    showToast('Please select or specify a category', 'error');
    return;
  }
  if (isNaN(price) || price < 0) {
    showToast('Price must be a valid non-negative number', 'error');
    return;
  }
  if (isNaN(stock) || stock < 0) {
    showToast('Stock cannot be negative', 'error');
    return;
  }
  if (!image) {
    image = 'images/products/placeholder.svg';
  } else {
    const lower = image.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
      showToast('Unsafe image scheme detected. javascript: and data: URLs are prohibited.', 'error');
      return;
    }
  }
  if (!description) {
    showToast('Please provide a product description', 'error');
    return;
  }

  const payload = {
    title,
    category,
    price,
    stock,
    image,
    description
  };

  const isEdit = Boolean(id);
  const endpoint = isEdit ? `/api/products/${id}` : '/api/products';
  const method = isEdit ? 'PUT' : 'POST';

  const res = await apiFetch(endpoint, {
    method,
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    showToast(isEdit ? 'Product updated successfully' : 'Product created successfully', 'success');
    closeProductModal();
    loadAdminProducts();
    loadAdminStats();
  } else {
    showToast(res.data?.message || 'Failed to save product', 'error');
  }
}
