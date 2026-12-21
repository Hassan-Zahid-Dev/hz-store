// public/js/api.js - Centralized API & Authentication Client
const API_BASE = ''; // Same origin (relative paths)

// Token & User helpers (stores ONLY token and public user info, NEVER passwords)
function getToken() {
  return localStorage.getItem('amazon_token');
}

function setToken(token) {
  if (token) {
    localStorage.setItem('amazon_token', token);
  } else {
    localStorage.removeItem('amazon_token');
  }
}

function getUser() {
  try {
    const raw = localStorage.getItem('amazon_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setUser(user) {
  if (user) {
    localStorage.setItem('amazon_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('amazon_user');
  }
}

function isLoggedIn() {
  return Boolean(getToken());
}

function logout() {
  localStorage.removeItem('amazon_token');
  localStorage.removeItem('amazon_user');
  window.location.href = '/login.html';
}

// Reusable fetch wrapper with automatic JWT header & error handling
async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(endpoint, {
      ...options,
      headers
    });

    // Handle expired/invalid token automatically
    if (response.status === 401 && token) {
      console.warn('Session expired or invalid token. Logging out...');
      setToken(null);
      setUser(null);
      showToast('Your session has expired. Please log in again.', 'error');
      setTimeout(() => {
        window.location.href = '/login.html';
      }, 1500);
      return { ok: false, status: 401, data: { message: 'Unauthorized' } };
    }

    const data = await response.json().catch(() => null);
    return {
      ok: response.ok,
      status: response.status,
      data
    };
  } catch (error) {
    console.error(`API Fetch Error on ${endpoint}:`, error);
    return {
      ok: false,
      status: 0,
      data: { message: error.message || 'Network error connecting to server' }
    };
  }
}

// Safe HZ Store Toast Notification (uses textContent to prevent XSS)
function showToast(message, type = 'success') {
  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const iconSpan = document.createElement('span');
  iconSpan.className = 'toast-icon';
  iconSpan.textContent = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';

  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-msg';
  msgSpan.textContent = String(message || ''); // Strictly textContent to avoid XSS

  toast.appendChild(iconSpan);
  toast.appendChild(msgSpan);
  toastContainer.appendChild(toast);

  // Animate and auto remove
  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// Helper to escape HTML in text templates
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const PLACEHOLDER_IMAGE = 'images/products/placeholder.svg';

// Validate and normalize product image URLs/paths safely
function getSafeImageSrc(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') {
    return PLACEHOLDER_IMAGE;
  }
  const trimmed = imagePath.trim();
  if (!trimmed) {
    return PLACEHOLDER_IMAGE;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
    return PLACEHOLDER_IMAGE;
  }
  return trimmed;
}

// Single-shot fallback handler that prevents infinite onerror loops
function handleImageError(imgEl) {
  if (!imgEl) return;
  imgEl.onerror = null;
  if (!imgEl.getAttribute('src') || !imgEl.getAttribute('src').includes('placeholder.svg')) {
    imgEl.src = PLACEHOLDER_IMAGE;
  }
}

// Update navbar elements across pages
async function updateNavbarAuth() {
  const user = getUser();
  const signinContainer = document.querySelector('.nav-signin');
  const cartCountEl = document.getElementById('cart-count');
  const returnOrdersContainer = document.querySelector('.nav-return');

  if (signinContainer) {
    if (user && isLoggedIn()) {
      const firstName = escapeHtml(user.name.split(' ')[0]);
      signinContainer.innerHTML = `
        <p><span>Hello, ${firstName}</span></p>
        <p class="nav-second">Account & Sign Out</p>
      `;
      signinContainer.style.cursor = 'pointer';
      signinContainer.title = 'Click to Sign Out';
      signinContainer.onclick = () => {
        if (confirm(`Sign out of ${user.name}?`)) {
          logout();
        }
      };
    } else {
      signinContainer.innerHTML = `
        <p><span>Hello, Sign in</span></p>
        <p class="nav-second">Account &amp; Sign In</p>
      `;
      signinContainer.style.cursor = 'pointer';
      signinContainer.onclick = () => {
        window.location.href = '/login.html';
      };
    }
  }

  // Connect Returns & Orders button
  if (returnOrdersContainer) {
    returnOrdersContainer.style.cursor = 'pointer';
    returnOrdersContainer.onclick = () => {
      window.location.href = '/orders.html';
    };
  }

  // Add Admin Panel link in sub-panel if user has admin role
  if (user && user.role === 'admin') {
    const panelOps = document.querySelector('.panel-ops');
    if (panelOps && !document.getElementById('admin-nav-link')) {
      const adminLink = document.createElement('p');
      adminLink.id = 'admin-nav-link';
      adminLink.style.cssText = 'cursor: pointer; color: #ff9900; font-weight: 700; display: inline-flex; align-items: center; gap: 5px;';
      adminLink.innerHTML = '<i class="fa-solid fa-gauge-high"></i> Admin Panel';
      adminLink.onclick = () => {
        window.location.href = '/admin.html';
      };
      panelOps.appendChild(adminLink);
    }
  }

  // Update live cart count
  if (cartCountEl && isLoggedIn()) {
    try {
      const res = await apiFetch('/api/cart');
      if (res.ok && res.data && res.data.cart) {
        cartCountEl.textContent = res.data.cart.totalItems || 0;
      }
    } catch {
      cartCountEl.textContent = 0;
    }
  } else if (cartCountEl) {
    cartCountEl.textContent = 0;
  }

  // Enable cart icon click navigation
  const navCart = document.querySelector('.nav-cart');
  if (navCart) {
    navCart.style.cursor = 'pointer';
    navCart.onclick = () => {
      window.location.href = '/cart.html';
    };
  }

  // Enable logo click navigation to home
  const logo = document.querySelector('.nav-logo');
  if (logo) {
    logo.style.cursor = 'pointer';
    logo.onclick = () => {
      window.location.href = '/';
    };
  }
}
