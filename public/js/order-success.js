// public/js/order-success.js - Secure Order Confirmation Page Logic
document.addEventListener('DOMContentLoaded', () => {
  if (!isLoggedIn()) {
    showToast('Please sign in to view order details', 'error');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 1200);
    return;
  }

  loadOrderDetails();
});

async function loadOrderDetails() {
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('orderId') || params.get('id');

  const loadingEl = document.getElementById('loading-state');
  const contentEl = document.getElementById('confirmation-content');

  if (!orderId) {
    if (loadingEl) {
      loadingEl.innerHTML = `
        <div style="text-align: center; padding: 20px;">
          <h2 style="color: #b12704; margin-bottom: 10px;">No Order ID specified</h2>
          <p style="color: #565959; margin-bottom: 20px;">You can view all your orders directly in your order history.</p>
          <a href="/orders.html" class="btn-view-orders">Go to Your Orders</a>
        </div>
      `;
    }
    return;
  }

  try {
    const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`);

    if (!res.ok || !res.data || !res.data.order) {
      if (loadingEl) {
        loadingEl.innerHTML = `
          <div style="text-align: center; padding: 20px;">
            <h2 style="color: #b12704; margin-bottom: 10px;">Order details unavailable</h2>
            <p style="color: #565959; margin-bottom: 20px;">${escapeHtml(res.data?.message || 'Unable to retrieve order.')}</p>
            <div style="display: flex; gap: 10px; justify-content: center;">
              <a href="/orders.html" class="btn-view-orders">View My Orders</a>
              <a href="/" class="btn-continue-shopping">Return to Home</a>
            </div>
          </div>
        `;
      }
      return;
    }

    const order = res.data.order;
    populateConfirmation(order);

    if (loadingEl) loadingEl.style.display = 'none';
    if (contentEl) contentEl.style.display = 'block';
  } catch (error) {
    console.error('Error loading order success details:', error);
    if (loadingEl) {
      loadingEl.innerHTML = `
        <div style="text-align: center; padding: 20px;">
          <p style="color: #b12704;">Network error while retrieving order details.</p>
          <a href="/orders.html" class="btn-view-orders" style="margin-top: 15px;">View My Orders</a>
        </div>
      `;
    }
  }
}

function populateConfirmation(order) {
  // Order ID
  const orderIdEl = document.getElementById('conf-order-id');
  if (orderIdEl) orderIdEl.textContent = `#${order._id}`;

  // Shipping details
  const shipping = order.shippingAddress || {};
  const recipientEl = document.getElementById('conf-recipient');
  const addressEl = document.getElementById('conf-address');
  const cityPostalEl = document.getElementById('conf-city-postal');
  const phoneEl = document.getElementById('conf-phone');

  if (recipientEl) recipientEl.textContent = shipping.fullName || 'Customer';
  if (addressEl) addressEl.textContent = shipping.address || '';
  if (cityPostalEl) {
    const postal = shipping.postalCode ? `, ${shipping.postalCode}` : '';
    cityPostalEl.textContent = `${shipping.city || ''}${postal}`;
  }
  if (phoneEl) phoneEl.textContent = shipping.phone ? `Phone: ${shipping.phone}` : '';

  // Payment method
  const paymentEl = document.getElementById('conf-payment-method');
  if (paymentEl) paymentEl.textContent = order.paymentMethod || 'Cash on Delivery';

  // Order summary prices
  const subtotalEl = document.getElementById('conf-subtotal');
  const shippingEl = document.getElementById('conf-shipping');
  const totalEl = document.getElementById('conf-total');

  const itemsPrice = typeof order.itemsPrice === 'number' ? order.itemsPrice : 0;
  const shippingPrice = typeof order.shippingPrice === 'number' ? order.shippingPrice : 0;
  const totalPrice = typeof order.totalPrice === 'number' ? order.totalPrice : 0;

  if (subtotalEl) subtotalEl.textContent = `$${itemsPrice.toFixed(2)}`;
  if (shippingEl) shippingEl.textContent = shippingPrice === 0 ? 'FREE' : `$${shippingPrice.toFixed(2)}`;
  if (totalEl) totalEl.textContent = `$${totalPrice.toFixed(2)}`;

  // Item preview rows
  const itemsContainer = document.getElementById('conf-items-list');
  if (itemsContainer) {
    itemsContainer.innerHTML = '';
    const items = Array.isArray(order.items) ? order.items : [];

    items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'item-row';

      const img = getSafeImageSrc(item.image);
      const title = item.title || 'Product Item';
      const qty = Number(item.quantity) || 1;
      const price = typeof item.price === 'number' ? item.price : 0;

      row.innerHTML = `
        <img src="${escapeHtml(img)}" alt="${escapeHtml(title)}" class="item-thumb" onerror="handleImageError(this)">
        <div class="item-info">
          <div class="item-title">${escapeHtml(title)}</div>
          <div class="item-meta">Qty: ${qty} &nbsp;|&nbsp; Unit Price: $${price.toFixed(2)}</div>
        </div>
        <div class="item-price">$${(qty * price).toFixed(2)}</div>
      `;
      itemsContainer.appendChild(row);
    });
  }
}
