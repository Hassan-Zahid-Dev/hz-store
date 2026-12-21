// public/js/orders.js - Robust Order History Frontend
const pendingCancellations = new Set();

document.addEventListener('DOMContentLoaded', () => {
  if (!isLoggedIn()) {
    showToast('Please sign in to view your orders', 'error');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 1000);
    return;
  }

  updateNavbarAuth();
  loadOrders();
});

async function loadOrders() {
  const container = document.getElementById('orders-list-container');
  if (!container) return;

  try {
    const res = await apiFetch('/api/orders/myorders');

    if (!res.ok) {
      container.innerHTML = `
        <div class="empty-box">
          <p>⚠️ ${escapeHtml(res.data?.message || 'Failed to load orders. Please refresh.')}</p>
        </div>
      `;
      return;
    }

    const orders = res.data?.orders || [];

    if (orders.length === 0) {
      container.innerHTML = `
        <div class="empty-box" style="text-align: left; padding: 24px;">
          <h2 style="margin-bottom: 8px;">No orders found</h2>
          <p style="color: #565959; margin-bottom: 20px;">You haven't placed any orders in your account yet. Explore millions of products with fast delivery.</p>
          <button class="add-to-cart-btn" style="width: auto; padding: 10px 24px;" onclick="window.location.href='/'">Start shopping</button>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    orders.forEach(order => {
      const card = document.createElement('div');
      card.className = 'order-card';

      let orderDate = 'Recently';
      if (order.createdAt) {
        const d = new Date(order.createdAt);
        if (!isNaN(d.getTime())) {
          orderDate = d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });
        }
      }

      const status = order.status || 'Pending';
      const canCancel = (status === 'Pending' || status === 'Processing');
      const isCurrentlyCancelling = pendingCancellations.has(order._id);

      const items = Array.isArray(order.items) ? order.items : [];
      let itemsHtml = '';

      items.forEach(item => {
        const itemImg = getSafeImageSrc(item.image);
        const itemTitle = item.title || 'Product item';
        const itemPrice = typeof item.price === 'number' ? item.price : 0;
        const itemQty = Number(item.quantity) || 1;

        itemsHtml += `
          <div class="order-item-row">
            <img src="${escapeHtml(itemImg)}" alt="${escapeHtml(itemTitle)}" onerror="handleImageError(this)" class="order-item-thumb">
            <div style="flex: 1;">
              <div style="font-weight: 600; font-size: 1rem; color: #007185; cursor: pointer;" onclick="window.location.href='/'">${escapeHtml(itemTitle)}</div>
              <div style="font-size: 0.85rem; color: #565959; margin-top: 4px;">Qty: ${itemQty} | Unit Price: $${itemPrice.toFixed(2)}</div>
              <div style="font-size: 0.85rem; color: #007600; margin-top: 4px;">Payment: ${escapeHtml(order.paymentMethod || 'Cash on Delivery')}</div>
            </div>
            <div style="font-weight: 700; font-size: 1.1rem; color: #0f1111;">
              $${(itemPrice * itemQty).toFixed(2)}
            </div>
          </div>
        `;
      });

      const recipientName = order.shippingAddress?.fullName || 'Customer';
      const recipientCity = order.shippingAddress?.city || 'Pakistan';
      const orderTotal = typeof order.totalPrice === 'number' ? order.totalPrice : 0;

      card.innerHTML = `
        <div class="order-card-header">
          <div class="order-meta-col">
            <span class="order-meta-label">Order Placed</span>
            <span class="order-meta-val">${escapeHtml(orderDate)}</span>
          </div>
          <div class="order-meta-col">
            <span class="order-meta-label">Total</span>
            <span class="order-meta-val">$${orderTotal.toFixed(2)}</span>
          </div>
          <div class="order-meta-col">
            <span class="order-meta-label">Ship To</span>
            <span class="order-meta-val">${escapeHtml(recipientName)} (${escapeHtml(recipientCity)})</span>
          </div>
          <div class="order-meta-col">
            <span class="order-meta-label">Order #</span>
            <span class="order-meta-val" style="font-family: monospace;">${escapeHtml(order._id)}</span>
          </div>
          <div>
            <span class="order-status-badge status-${escapeHtml(status)}">${escapeHtml(status)}</span>
          </div>
        </div>

        <div class="order-card-body">
          ${itemsHtml || '<p style="color:#777;">No item details available.</p>'}
        </div>

        ${canCancel ? `
          <div class="order-actions">
            <button 
              class="cancel-btn" 
              id="cancel-btn-${order._id}" 
              onclick="handleCancelOrder('${order._id}')"
              ${isCurrentlyCancelling ? 'disabled' : ''}
            >
              ${isCurrentlyCancelling ? 'Cancelling...' : 'Cancel Order'}
            </button>
          </div>
        ` : ''}
      `;

      container.appendChild(card);
    });
  } catch (error) {
    console.error('Error loading orders:', error);
    container.innerHTML = `
      <div class="empty-box">
        <p>⚠️ An unexpected error occurred while loading your orders.</p>
      </div>
    `;
  }
}

async function handleCancelOrder(orderId) {
  if (!orderId || pendingCancellations.has(orderId)) return;

  if (!confirm('Are you sure you want to cancel this order? The items will be returned to stock.')) {
    return;
  }

  pendingCancellations.add(orderId);
  const cancelBtn = document.getElementById(`cancel-btn-${orderId}`);
  if (cancelBtn) {
    cancelBtn.disabled = true;
    cancelBtn.textContent = 'Cancelling...';
  }

  try {
    const res = await apiFetch(`/api/orders/${orderId}/cancel`, {
      method: 'PUT'
    });

    if (res.ok) {
      showToast('Order cancelled successfully. Stock restored.', 'success');
      loadOrders();
    } else {
      showToast(res.data?.message || 'Failed to cancel order', 'error');
      if (cancelBtn) {
        cancelBtn.disabled = false;
        cancelBtn.textContent = 'Cancel Order';
      }
    }
  } catch (error) {
    console.error('Cancel order error:', error);
    showToast('Network error while cancelling order', 'error');
    if (cancelBtn) {
      cancelBtn.disabled = false;
      cancelBtn.textContent = 'Cancel Order';
    }
  } finally {
    pendingCancellations.delete(orderId);
  }
}
