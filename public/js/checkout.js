// public/js/checkout.js - Reliable Checkout Processing
let currentCart = null;
let isSubmitting = false;

document.addEventListener('DOMContentLoaded', () => {
  if (!isLoggedIn()) {
    showToast('Please sign in to access checkout', 'error');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 1000);
    return;
  }

  // Pre-fill user name if stored
  const user = getUser();
  if (user && user.name) {
    const nameInput = document.getElementById('fullName');
    if (nameInput && !nameInput.value) {
      nameInput.value = user.name;
    }
  }

  // Connect form submission to order handler
  const shippingForm = document.getElementById('shipping-form');
  if (shippingForm) {
    shippingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitOrder();
    });
  }

  loadCheckoutCart();
});

async function loadCheckoutCart() {
  const container = document.getElementById('checkout-items-list');

  try {
    const res = await apiFetch('/api/cart');

    if (!res.ok || !res.data || !res.data.cart) {
      container.innerHTML = '<p>Failed to load order items. <a href="/cart.html">Return to Cart</a></p>';
      return;
    }

    currentCart = res.data.cart;
    const items = currentCart.items || [];

    if (items.length === 0) {
      showToast('Your cart is empty', 'error');
      setTimeout(() => {
        window.location.href = '/cart.html';
      }, 1000);
      return;
    }

    // Update header and summary counts
    const headerCount = document.getElementById('header-items-count');
    const summaryQty = document.getElementById('summary-qty');
    const summaryPrice = document.getElementById('summary-items-price');
    const summaryShipping = document.getElementById('summary-shipping');
    const summaryTotal = document.getElementById('summary-total');

    if (headerCount) headerCount.textContent = `${currentCart.totalItems} items`;
    if (summaryQty) summaryQty.textContent = currentCart.totalItems;
    if (summaryPrice) summaryPrice.textContent = `$${(currentCart.subtotal || 0).toFixed(2)}`;

    const shipping = (currentCart.subtotal || 0) >= 35 ? 0 : 4.99;
    if (summaryShipping) summaryShipping.textContent = shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`;

    const total = Math.round(((currentCart.subtotal || 0) + shipping) * 100) / 100;
    if (summaryTotal) summaryTotal.textContent = `$${total.toFixed(2)}`;

    // Render review items safely
    container.innerHTML = '';
    items.forEach(item => {
      const p = item.productId;
      if (!p) return;

      const row = document.createElement('div');
      row.style.cssText = 'display: flex; gap: 15px; padding: 12px 0; border-bottom: 1px solid #eee; align-items: center;';

      const imgSrc = getSafeImageSrc(p.image);
      const itemTitle = p.title || 'Product';
      const itemPrice = typeof p.price === 'number' ? p.price : 0;
      const itemQty = Number(item.quantity) || 1;

      row.innerHTML = `
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(itemTitle)}" onerror="handleImageError(this)" style="width: 70px; height: 70px; object-fit: cover; border-radius: 4px;">
        <div style="flex: 1;">
          <div style="font-weight: 600; font-size: 0.95rem;">${escapeHtml(itemTitle)}</div>
          <div style="font-size: 0.85rem; color: #565959;">Qty: ${itemQty} × $${itemPrice.toFixed(2)}</div>
        </div>
        <div style="font-weight: 700; font-size: 1rem;">$${(itemPrice * itemQty).toFixed(2)}</div>
      `;

      container.appendChild(row);
    });
  } catch (error) {
    console.error('Error loading checkout items:', error);
    container.innerHTML = '<p>An error occurred loading checkout items. Please refresh.</p>';
  }
}

async function submitOrder() {
  if (isSubmitting) return; // Prevent duplicate concurrent submissions

  const fullNameInput = document.getElementById('fullName');
  const addressInput = document.getElementById('address');
  const cityInput = document.getElementById('city');
  const postalCodeInput = document.getElementById('postalCode');
  const phoneInput = document.getElementById('phone');
  const btn = document.getElementById('place-order-btn');

  const fullName = fullNameInput ? fullNameInput.value.trim() : '';
  const address = addressInput ? addressInput.value.trim() : '';
  const city = cityInput ? cityInput.value.trim() : '';
  const postalCode = postalCodeInput ? postalCodeInput.value.trim() : '';
  const phone = phoneInput ? phoneInput.value.trim() : '';

  // Client-side validation
  if (!fullName || fullName.length < 2) {
    showToast('Please provide a valid full name', 'error');
    if (fullNameInput) fullNameInput.focus();
    return;
  }

  if (!address || address.length < 5) {
    showToast('Please provide a valid street address (min 5 characters)', 'error');
    if (addressInput) addressInput.focus();
    return;
  }

  if (!city || city.length < 2) {
    showToast('Please provide a valid city name', 'error');
    if (cityInput) cityInput.focus();
    return;
  }

  if (!phone || phone.length < 7) {
    showToast('Please provide a valid phone number (min 7 digits)', 'error');
    if (phoneInput) phoneInput.focus();
    return;
  }

  isSubmitting = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Placing your order...';
  }

  try {
    const res = await apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        shippingAddress: {
          fullName,
          address,
          city,
          postalCode,
          phone
        }
      })
    });

    if (res.ok && res.data && res.data.order) {
      showToast('🎉 Order placed successfully!', 'success');
      setTimeout(() => {
        window.location.href = `/order-success.html?orderId=${encodeURIComponent(res.data.order._id)}`;
      }, 1000);
    } else {
      showToast(res.data?.message || 'Failed to place order. Please try again.', 'error');
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Place your order';
      }
      isSubmitting = false;
    }
  } catch (error) {
    console.error('Submit order error:', error);
    showToast('Network error while placing order. Please try again.', 'error');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Place your order';
    }
    isSubmitting = false;
  }
}
