// public/js/auth.js - Login and Registration Form Handlers
document.addEventListener('DOMContentLoaded', () => {
  // If user is already logged in and navigates to login/register, redirect home
  if (isLoggedIn() && (window.location.pathname.includes('login') || window.location.pathname.includes('register'))) {
    window.location.href = '/';
    return;
  }

  setupLoginForm();
  setupRegisterForm();
});

function setupLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const btn = document.getElementById('login-btn');

    btn.disabled = true;
    btn.textContent = 'Signing in...';

    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    btn.disabled = false;
    btn.textContent = 'Sign in';

    if (res.ok && res.data && res.data.token) {
      setToken(res.data.token);
      setUser(res.data.user);
      showToast(`Welcome back, ${res.data.user.name}!`, 'success');
      setTimeout(() => {
        window.location.href = '/';
      }, 700);
    } else {
      showToast(res.data?.message || 'Invalid email or password', 'error');
    }
  });
}

function setupRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const passwordConfirm = document.getElementById('password-confirm').value;
    const btn = document.getElementById('register-btn');

    if (password !== passwordConfirm) {
      showToast('Passwords do not match', 'error');
      return;
    }

    if (password.length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Creating account...';

    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });

    btn.disabled = false;
    btn.textContent = 'Create your HZ Store account';

    if (res.ok && res.data && res.data.token) {
      setToken(res.data.token);
      setUser(res.data.user);
      showToast(`Account created! Welcome, ${res.data.user.name}`, 'success');
      setTimeout(() => {
        window.location.href = '/';
      }, 700);
    } else {
      showToast(res.data?.message || 'Registration failed', 'error');
    }
  });
}

