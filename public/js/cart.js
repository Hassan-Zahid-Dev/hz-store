// public/js/cart.js - Shopping Cart Frontend Logic
document.addEventListener('DOMContentLoaded', () => {
  updateNavbarAuth();
  loadCart();

  // Search redirection from cart page
  const searchInput = document.getElementById('cart-search-input');
  const searchBtn = document.getElementById('cart-search-btn');
  if (searchBtn && searchInput) {
    searchBtn.addEventListener('click', () => {
      const q = searchInput.value.trim();
      window.location.href = `/?search=${encodeURIComponent(q)}`;
    });
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const q = searchInput.value.trim();
        window.location.href = `/?search=${encodeURIComponent(q)}`;
      }
    });
  }

  // Clear cart button listener
  const clearBtn = document.getElementById('clear-all-btn');
  const clearLink = document.getElementById('clear-cart-link');
  if (clearBtn) clearBtn.addEventListener('click', handleClearCart);
  if (clearLink) clearLink.addEventListener('click', handleClearCart);
});

// Load and render cart
async function loadCart() {
  const container = document.getElementById('cart-items-container');
  const sidebar = document.getElementById('cart-sidebar');
  const clearLink = document.getElementById('clear-cart-link');

  if (!isLoggedIn()) {
    container.innerHTML = `
      <div class="empty-box" style="text-align: left; padding: 20px;">
        <h2 style="margin-bottom: 10px;">Your HZ Store Cart is empty</h2>
        <p style="color: #666666; margin-bottom: 20px;">Sign in to your account to view items you added, track orders, or continue shopping.</p>
        <button class="add-to-cart-btn" style="width: auto; padding: 10px 24px;" onclick="window.location.href='/login.html'">Sign in to your account</button>
        <button class="clear-cart-btn" style="width: auto; padding: 10px 24px; margin-left: 10px;" onclick="window.location.href='/'">Continue shopping</button>
      </div>
    `;
    if (sidebar) sidebar.style.display = 'none';
    if (clearLink) clearLink.style.display = 'none';
    return;
  }

  const res = await apiFetch('/api/cart');

  if (!res.ok) {
    container.innerHTML = `
      <div class="empty-box">
        <p>⚠️ Failed to load your cart. Please try refreshing the page.</p>
      </div>
    `;
    if (sidebar) sidebar.style.display = 'none';
    return;
  }

  const cart = res.data.cart;
  const items = cart.items || [];

  // Update navbar badge
  const cartBadge = document.getElementById('cart-count');
  if (cartBadge) cartBadge.textContent = cart.totalItems || 0;

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-box" style="text-align: left; padding: 20px;">
        <h2 style="margin-bottom: 10px;">Your HZ Store Cart is empty</h2>
        <p style="color: #e68a00; font-weight: 600; margin-bottom: 20px; cursor: pointer;" onclick="window.location.href='/'">Browse featured deals</p>
        <button class="add-to-cart-btn" style="width: auto; padding: 10px 24px;" onclick="window.location.href='/'">Continue shopping</button>
      </div>
    `;
    if (sidebar) sidebar.style.display = 'none';
    if (clearLink) clearLink.style.display = 'none';
    return;
  }

  // Display sidebar & clear link
  if (sidebar) sidebar.style.display = 'block';
  if (clearLink) clearLink.style.display = 'inline';

  const sidebarCount = document.getElementById('sidebar-items-count');
  const sidebarSubtotal = document.getElementById('sidebar-subtotal');
  if (sidebarCount) sidebarCount.textContent = cart.totalItems;
  if (sidebarSubtotal) sidebarSubtotal.textContent = `$${cart.subtotal.toFixed(2)}`;

  // Render items
  container.innerHTML = '';
  items.forEach(item => {
    const product = item.productId;
    if (!product) return;

    const itemEl = document.createElement('div');
    itemEl.className = 'cart-item';

    itemEl.innerHTML = `
      <img src="${escapeHtml(getSafeImageSrc(product.image))}" alt="${escapeHtml(product.title)}" class="cart-item-img" onerror="handleImageError(this)">
      <div class="cart-item-details">
        <div>
          <div class="cart-item-title">${escapeHtml(product.title)}</div>
          <div class="cart-item-category">Category: ${escapeHtml(product.category)}</div>
          <div class="product-stock in-stock" style="margin-top: 4px;">In Stock (${product.stock} available)</div>
        </div>

        <div class="cart-item-controls">
          <div class="qty-control">
            <button class="qty-btn" onclick="updateQty('${product._id}', ${item.quantity - 1})">−</button>
            <span class="qty-display">${item.quantity}</span>
            <button class="qty-btn" onclick="updateQty('${product._id}', ${item.quantity + 1})" ${item.quantity >= product.stock ? 'disabled' : ''}>+</button>
          </div>
          <button class="delete-link" onclick="deleteItem('${product._id}')">Delete</button>
        </div>
      </div>
      <div class="cart-item-price">$${(product.price * item.quantity).toFixed(2)}</div>
    `;

    container.appendChild(itemEl);
  });
}

// Update quantity
async function updateQty(productId, newQty) {
  if (newQty <= 0) {
    if (confirm('Remove this item from your cart?')) {
      deleteItem(productId);
    }
    return;
  }

  const res = await apiFetch(`/api/cart/${productId}`, {
    method: 'PUT',
    body: JSON.stringify({ quantity: newQty })
  });

  if (res.ok) {
    showToast('Cart updated', 'success');
    loadCart();
  } else {
    showToast(res.data?.message || 'Failed to update quantity', 'error');
  }
}

// Delete item
async function deleteItem(productId) {
  const res = await apiFetch(`/api/cart/${productId}`, {
    method: 'DELETE'
  });

  if (res.ok) {
    showToast('Item removed from cart', 'success');
    loadCart();
  } else {
    showToast(res.data?.message || 'Failed to remove item', 'error');
  }
}

// Clear all cart items
async function handleClearCart() {
  if (!confirm('Are you sure you want to clear your entire cart?')) return;

  const res = await apiFetch('/api/cart', {
    method: 'DELETE'
  });

  if (res.ok) {
    showToast('Cart cleared', 'success');
    loadCart();
  } else {
    showToast(res.data?.message || 'Failed to clear cart', 'error');
  }
}

function handleCheckoutClick() {
  if (!isLoggedIn()) {
    showToast('Please sign in to proceed to checkout', 'error');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 1200);
    return;
  }

  const sidebarCountEl = document.getElementById('sidebar-items-count');
  const count = sidebarCountEl ? parseInt(sidebarCountEl.textContent, 10) : 0;
  if (!count || count <= 0) {
    showToast('Your cart is empty. Add items before checking out.', 'error');
    return;
  }

  window.location.href = '/checkout.html';
}

