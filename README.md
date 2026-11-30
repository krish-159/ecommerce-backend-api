# E-Commerce Backend API

Node.js + Express + MongoDB (Mongoose). Auth with bcrypt + JWT, customer / admin roles, product management with search and filters, shopping cart, orders with stock checks.

## Run
1. Install Node.js and MongoDB (or use a MongoDB Atlas URI).
2. `npm install`
3. Copy `.env.example` to `.env` and set `MONGO_URI` and `JWT_SECRET`.
4. `npm run seed` (creates the first admin, login from `.env` ADMIN_EMAIL / ADMIN_PASSWORD, default admin@shop.com / Admin@123)
5. Optional: `npm run seed:products` adds a few sample products.
6. `npm start` (server on http://localhost:5000)

## Endpoints
| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register | public (body: name, email, password). Always creates a customer |
| POST | /api/auth/login | public, returns JWT |
| GET | /api/auth/me | logged in user's profile |
| POST | /api/products | admin |
| GET | /api/products | public |
| GET | /api/products/:id | public |
| PUT | /api/products/:id | admin |
| DELETE | /api/products/:id | admin |
| POST | /api/cart | customer (body: productId, quantity) |
| GET | /api/cart | customer (items + total calculated on the server) |
| PUT / PATCH | /api/cart/:productId | customer (body: quantity) |
| DELETE | /api/cart/:productId | customer |
| POST | /api/orders | customer, places an order from the cart |
| GET | /api/orders/my-orders | customer, own orders only |
| GET | /api/orders | customer: own orders, admin: all orders (optional ?status=) |
| GET | /api/orders/:id | owner or admin |
| PATCH | /api/orders/:id/status | admin (body: status = Pending, Processing, Shipped, Delivered, Cancelled; cancelling returns the stock) |

Send the token as `Authorization: Bearer <token>`.

## Query params for GET /api/products
- `search` : name contains
- `category` : exact match, case-insensitive
- `minPrice`, `maxPrice` : price range
- `page`, `limit` : pagination (default 1 and 10, max limit 100)

Example: `/api/products?category=Electronics&minPrice=100&maxPrice=1000`

## Web storefront
Open http://localhost:5000/ after starting the server. Browse, search and filter products without logging in. Customers get a cart, checkout and order history. Admins get product add/edit/delete and order status updates. Plain HTML, CSS and JavaScript in `public/`, no build step.

## How orders work
- Stock is checked for every cart item before the order is confirmed.
- Inventory is reduced when the order is placed, and the cart is emptied.
- The order saves items (name, price, quantity), total amount, customer ID and status (starts as Pending).

## Tests
`npm test` starts an in-memory MongoDB, so no database setup is needed (first run downloads a MongoDB binary).

## Project structure
```
src/
  server.js
  models/ (User, Product, Cart, Order)
  controllers/ (auth, product, cart, order)
  middleware/auth.js (protect, authorize)
  routes/
public/ (index.html, app.js, style.css)
  scripts/seedAdmin.js
tests/api.test.js
```
