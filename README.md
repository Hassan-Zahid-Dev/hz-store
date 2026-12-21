# HZ Store — Full-Stack E-Commerce Web Application

**HZ Store** is a complete, independently branded full-stack e-commerce web application built by **Hassan Zahid** using HTML5, CSS3, Vanilla JavaScript, Node.js, Express.js, MongoDB Atlas, Mongoose, JWT authentication, and bcryptjs.

> **Disclaimer:** This is an independent educational portfolio project created by Hassan Zahid and is not affiliated with, endorsed by, or connected to Amazon.

---

## Main Features

- **Modern Branded Storefront:** Original HZ Store SVG logo and favicon, dark charcoal (`#171717`) and orange (`#FF9900`) design system, Featured Picks showcase, Popular Products grid, and Product Details modal.
- **30-Product Local Catalog:** Curated catalog spanning Electronics, Mobiles, Laptops, Gaming, Fashion, Home & Kitchen, Accessories, Furniture, Beauty Picks, Pet Care, Toys, and Clothes — backed by verified local images in `public/images/products/` with single-shot fallback protection.
- **Search & Category Filtering:** Real-time keyword search and category pill / dropdown filtering backed by `/api/products`.
- **Authentication & Role-Based Security:** User registration (`role: 'user'` enforced server-side), login with `bcryptjs` password hashing, stateless JWT Bearer tokens, `protect` & `adminOnly` middlewares, and strict startup validation requiring `JWT_SECRET`.
- **Per-User Persistent Shopping Cart:** User-isolated MongoDB carts with stock availability checks, live navbar badge synchronization, quantity controls, and server-side subtotals.
- **Checkout & Order Integrity:** Shipping address validation, simulated Cash on Delivery checkout, atomic MongoDB transactions for order creation, stock reduction, cart clearing, and order cancellation stock restoration, plus dedicated Order Confirmation (`order-success.html`) and Order History (`orders.html`) views.
- **HZ STORE — ADMIN PANEL:** Role-protected dashboard (`/admin.html`) featuring real-time metrics (Revenue, Orders, Products, Registered Users), order search/status filtering and state-machine updates, product CRUD (including custom categories, image URLs, low-stock `< 5` and out-of-stock indicators, and automatic cart cleanup on product delete), and customer accounts directory.

---

## Technology Stack

- **Frontend:** HTML5, CSS3 (Grid/Flexbox + Responsive Media Queries), Vanilla JavaScript (ES6+), Font Awesome Icons
- **Backend:** Node.js, Express.js (`^4.21.2`), CORS, dotenv
- **Database:** MongoDB Atlas with Mongoose ODM (`^8.9.5`)
- **Security & Auth:** `jsonwebtoken` (`^9.0.3`), `bcryptjs` (`^3.0.3`)

---

## Architecture Overview

### Frontend (`public/`)
- `index.html` & `js/main.js` — Homepage, hero showcase, category pills, featured & catalog product grids, product detail modal
- `login.html`, `register.html` & `js/auth.js` — Customer sign-in and registration
- `cart.html` & `js/cart.js` — Shopping cart management
- `checkout.html` & `js/checkout.js` — Shipping details & Cash on Delivery order placement
- `order-success.html` & `js/order-success.js` — Order confirmation receipt
- `orders.html` & `js/orders.js` — Customer order history & cancellation
- `admin.html` & `js/admin.js` — HZ Store Admin Panel
- `js/api.js` — Shared API client, JWT header injection, safe toast notifications, XSS escaping (`escapeHtml`), image path validation (`getSafeImageSrc`, `handleImageError`), and navbar auth hydration
- `style.css`, `css/pages.css`, `css/admin.css` — Modular HZ Store design system stylesheets
- `images/brand/` — Original HZ Store SVG logos (`hz-logo-light.svg`, `hz-logo-dark.svg`, `hz-favicon.svg`)
- `images/products/` — Verified local product assets and `placeholder.svg`

### Backend
- `server.js` — Express application entry point, static serving from `public/`, `/api/health`, API route mounting, 404 & global error handling
- `config/db.js` — MongoDB Atlas connection manager
- `models/` — `User.js`, `Product.js`, `Cart.js`, `Order.js`
- `controllers/` — `authController.js`, `productController.js`, `cartController.js`, `orderController.js`
- `routes/` — `authRoutes.js`, `productRoutes.js`, `cartRoutes.js`, `orderRoutes.js`
- `middleware/authMiddleware.js` — `protect` & `adminOnly` route guards
- `utils/` — `generateToken.js`, `seedProducts.js` (idempotent 30-product seeder), `makeAdmin.js`

---

## Database & Environment Setup

The application connects to **MongoDB Atlas** using the `MONGO_URI` environment variable (database name configured via connection string, e.g. `amazon_clone`). Never commit `.env` or share database credentials.

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Edit `.env` with your local configuration:
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>.mongodb.net/amazon_clone?retryWrites=true&w=majority
   JWT_SECRET=your_secure_jwt_secret
   JWT_EXPIRE=30d
   ```

---

## Installation & Running Locally

```bash
# 1. Install dependencies
npm install

# 2. (Optional, idempotent) Seed the 30-product catalog without overwriting existing items
npm run seed

# 3. Start the server
npm start
# Or watch mode during development:
npm run dev
```

Open `http://localhost:5000` in your browser.

---

## Admin Functionality

Normal registration always assigns `role: 'user'`. To grant administrator privileges safely from the command line:

```bash
npm run make-admin -- user@example.com
```

After promotion, sign out and sign back in to receive an updated JWT token, then navigate to `http://localhost:5000/admin.html` (or click **Admin Panel** in the navigation bar).

---
## Screenshots

### 1. Homepage Showcase
![HZ Store Homepage](./docs/screenshots/homepage.png)

### 2. Product Details Modal
![Product Details Modal](./docs/screenshots/product-modal.png)

### 3. Shopping Cart
![HZ Store Shopping Cart](./docs/screenshots/checkout.png)

### 4. Admin Dashboard
![HZ Store Admin Dashboard](./docs/screenshots/admin-dashboard.png)