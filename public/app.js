const API = '/api';
let token = localStorage.getItem('qc_token') || '';
let user = JSON.parse(localStorage.getItem('qc_user') || 'null');
let page = 1;
const $ = (id) => document.getElementById(id);

// small helper to build elements safely (text is never inserted as HTML)
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e[k] = v;
  });
  kids.flat().forEach((k) => e.append(k instanceof Node ? k : document.createTextNode(k ?? '')));
  return e;
}
const money = (n) => '₹' + Number(n).toFixed(2).replace(/\.00$/, '');

async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { logout(); throw new Error('Please login again'); }
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}

let toastTimer;
function toast(msg, isErr) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hide'), 2800);
}
const run = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

// ---------- auth ----------
function setSession(t, u) {
  token = t; user = u;
  localStorage.setItem('qc_token', t);
  localStorage.setItem('qc_user', JSON.stringify(u));
  refreshChrome();
}
function logout() {
  token = ''; user = null;
  localStorage.removeItem('qc_token');
  localStorage.removeItem('qc_user');
  refreshChrome();
  showTab('shop');
}
function refreshChrome() {
  const isCust = user && user.role === 'customer';
  const isAdm = user && user.role === 'admin';
  document.querySelectorAll('.cust').forEach((b) => b.classList.toggle('hide', !isCust));
  document.querySelectorAll('.adm').forEach((b) => b.classList.toggle('hide', !isAdm));
  $('loginBtn').classList.toggle('hide', !!user);
  $('logoutBtn').classList.toggle('hide', !user);
  $('whoText').textContent = user ? `${user.name} (${user.role})` : '';
  if (isCust) loadCartCount(); else $('cartCount').classList.add('hide');
  loadProducts();
}
const openAuth = () => { $('authMsg').textContent = ''; $('authModal').classList.remove('hide'); };
$('loginBtn').onclick = openAuth;
$('authClose').onclick = () => $('authModal').classList.add('hide');
$('logoutBtn').onclick = logout;
$('tabLogin').onclick = () => { $('tabLogin').classList.add('on'); $('tabSignup').classList.remove('on'); $('loginForm').classList.remove('hide'); $('signupForm').classList.add('hide'); };
$('tabSignup').onclick = () => { $('tabSignup').classList.add('on'); $('tabLogin').classList.remove('on'); $('signupForm').classList.remove('hide'); $('loginForm').classList.add('hide'); };

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const d = await api('POST', '/auth/login', { email: $('lEmail').value, password: $('lPass').value });
    setSession(d.token, d.user);
    $('authModal').classList.add('hide');
    $('lPass').value = '';
    toast('Welcome, ' + d.user.name);
  } catch (err) { $('authMsg').textContent = err.message; }
};
$('signupForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('POST', '/auth/register', { name: $('sName').value, email: $('sEmail').value, password: $('sPass').value });
    const d = await api('POST', '/auth/login', { email: $('sEmail').value, password: $('sPass').value });
    setSession(d.token, d.user);
    $('authModal').classList.add('hide');
    toast('Account created');
  } catch (err) { $('authMsg').textContent = err.message; }
};

// ---------- tabs ----------
function showTab(name) {
  ['shop', 'cart', 'orders', 'admin'].forEach((t) => $('tab-' + t).classList.toggle('hide', t !== name));
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'shop') loadProducts();
  if (name === 'cart') loadCart();
  if (name === 'orders') loadMyOrders();
  if (name === 'admin') { loadAdminProducts(); loadAllOrders(); }
}
document.querySelectorAll('#nav button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

// ---------- shop ----------
async function loadCategories() {
  const d = await api('GET', '/products?limit=100');
  const cats = [...new Set(d.products.map((p) => p.category))].sort();
  const cur = $('fCategory').value;
  $('fCategory').replaceChildren(el('option', { value: '' }, 'All categories'), ...cats.map((c) => el('option', { value: c }, c)));
  $('fCategory').value = cur;
}

const loadProducts = run(async () => {
  const q = new URLSearchParams({ page, limit: 8 });
  if ($('fSearch').value.trim()) q.set('search', $('fSearch').value.trim());
  if ($('fCategory').value) q.set('category', $('fCategory').value);
  if ($('fMin').value) q.set('minPrice', $('fMin').value);
  if ($('fMax').value) q.set('maxPrice', $('fMax').value);
  const d = await api('GET', '/products?' + q);
  $('grid').replaceChildren(...(d.products.length ? d.products.map(card) : [el('div', { class: 'empty' }, 'No products found')]));
  $('pageInfo').textContent = `Page ${d.page} of ${Math.max(d.totalPages, 1)}`;
  $('prev').disabled = d.page <= 1;
  $('next').disabled = d.page >= d.totalPages;
  if (!loadProducts.catsDone || d.total === 0) { loadProducts.catsDone = true; loadCategories(); }
});

function card(p) {
  const img = el('div', { class: 'img' }, p.imageUrl ? '' : '🛍');
  if (p.imageUrl) img.style.backgroundImage = `url("${p.imageUrl.replace(/["\\()]/g, '')}")`;
  const qty = el('input', { type: 'number', min: 1, max: p.stock, value: 1 });
  const add = el('button', { class: 'btn main small', disabled: p.stock < 1, onclick: run(() => addToCart(p._id, Number(qty.value))) }, 'Add to cart');
  const buy = user && user.role === 'customer'
    ? el('div', { class: 'row' }, qty, add)
    : el('div', { class: 'stock' }, user ? '' : 'Login to buy');
  return el('div', { class: 'card' }, img,
    el('div', { class: 'body' },
      el('div', { class: 'cat' }, p.category),
      el('div', { class: 'name' }, p.name),
      el('div', { class: 'desc' }, p.description),
      el('div', { class: 'price' }, money(p.price)),
      el('div', { class: 'stock' + (p.stock < 1 ? ' out' : '') }, p.stock < 1 ? 'Out of stock' : `${p.stock} in stock`),
      buy));
}

async function addToCart(productId, quantity) {
  await api('POST', '/cart', { productId, quantity });
  toast('Added to cart');
  loadCartCount();
}
['fSearch', 'fMin', 'fMax'].forEach((id) => ($(id).oninput = () => { page = 1; loadProducts(); }));
$('fCategory').onchange = () => { page = 1; loadProducts(); };
$('fClear').onclick = () => { ['fSearch', 'fMin', 'fMax', 'fCategory'].forEach((id) => ($(id).value = '')); page = 1; loadProducts(); };
$('prev').onclick = () => { page--; loadProducts(); };
$('next').onclick = () => { page++; loadProducts(); };

// ---------- cart ----------
async function loadCartCount() {
  try {
    const c = await api('GET', '/cart');
    const n = c.items.reduce((s, i) => s + i.quantity, 0);
    $('cartCount').textContent = n;
    $('cartCount').classList.toggle('hide', n === 0);
  } catch (e) { /* ignore */ }
}

const loadCart = run(async () => {
  const c = await api('GET', '/cart');
  if (!c.items.length) { $('cartBody').replaceChildren(el('div', { class: 'empty' }, 'Your cart is empty')); return; }
  const rows = c.items.map((i) => {
    const qty = el('input', { type: 'number', min: 1, value: i.quantity });
    return el('tr', {},
      el('td', {}, i.name), el('td', {}, money(i.price)),
      el('td', {}, qty),
      el('td', {}, money(i.subtotal)),
      el('td', { class: 'act' },
        el('button', { class: 'btn ghost small', onclick: run(async () => { await api('PUT', '/cart/' + i.product, { quantity: Number(qty.value) }); toast('Quantity updated'); loadCart(); loadCartCount(); }) }, 'Update'),
        el('button', { class: 'btn danger small', onclick: run(async () => { await api('DELETE', '/cart/' + i.product); loadCart(); loadCartCount(); }) }, 'Remove')));
  });
  $('cartBody').replaceChildren(
    el('table', { class: 'tbl' }, el('thead', {}, el('tr', {}, ...['Item', 'Price', 'Qty', 'Subtotal', ''].map((h) => el('th', {}, h)))), el('tbody', {}, rows)),
    el('div', { class: 'total' }, 'Total: ', el('b', {}, money(c.totalAmount))),
    el('div', { style: 'text-align:right' }, el('button', { class: 'btn main', onclick: run(placeOrder) }, 'Place order')));
});

async function placeOrder() {
  await api('POST', '/orders');
  toast('Order placed');
  loadCartCount();
  showTab('orders');
}

// ---------- orders ----------
function orderCard(o, admin) {
  const head = el('div', { class: 'head' },
    el('span', {}, `Order ${o._id.slice(-6).toUpperCase()} · ${new Date(o.createdAt).toLocaleString()}` + (admin && o.customer ? ` · ${o.customer.name} (${o.customer.email})` : '')),
    el('span', { class: 'status ' + o.status }, o.status));
  const list = el('ul', {}, o.items.map((i) => el('li', {}, `${i.name} × ${i.quantity} @ ${money(i.price)}`)));
  const foot = el('div', { class: 'foot' }, el('span', {}, 'Total: ' + money(o.totalAmount)));
  if (admin) {
    const sel = el('select', {}, ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => el('option', { value: s, selected: s === o.status }, s)));
    foot.append(el('span', {}, sel, ' ', el('button', { class: 'btn main small', onclick: run(async () => { await api('PATCH', `/orders/${o._id}/status`, { status: sel.value }); toast('Status updated'); loadAllOrders(); }) }, 'Update status')));
  }
  return el('div', { class: 'order' }, head, list, foot);
}
const loadMyOrders = run(async () => {
  const d = await api('GET', '/orders/my-orders');
  $('ordersBody').replaceChildren(...(d.orders.length ? d.orders.map((o) => orderCard(o, false)) : [el('div', { class: 'empty' }, 'No orders yet')]));
});

// ---------- admin ----------
const loadAdminProducts = run(async () => {
  const d = await api('GET', '/products?limit=100');
  $('pRows').replaceChildren(...d.products.map((p) => el('tr', {},
    el('td', {}, p.name), el('td', {}, p.category), el('td', {}, money(p.price)), el('td', {}, String(p.stock)),
    el('td', { class: 'act' },
      el('button', { class: 'btn ghost small', onclick: () => editProduct(p) }, 'Edit'),
      el('button', { class: 'btn danger small', onclick: run(async () => { if (!confirm('Delete ' + p.name + '?')) return; await api('DELETE', '/products/' + p._id); toast('Product deleted'); loadAdminProducts(); }) }, 'Delete')))));
});
const loadAllOrders = run(async () => {
  const d = await api('GET', '/orders');
  $('allOrders').replaceChildren(...(d.orders.length ? d.orders.map((o) => orderCard(o, true)) : [el('div', { class: 'empty' }, 'No orders yet')]));
});

function editProduct(p) {
  $('pId').value = p._id; $('pName').value = p.name; $('pCategory').value = p.category;
  $('pPrice').value = p.price; $('pStock').value = p.stock; $('pImage').value = p.imageUrl || ''; $('pDesc').value = p.description;
  $('pSave').textContent = 'Save changes';
  $('pCancel').classList.remove('hide');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function resetForm() {
  $('pForm').reset(); $('pId').value = '';
  $('pSave').textContent = 'Add product';
  $('pCancel').classList.add('hide');
}
$('pCancel').onclick = resetForm;
$('pForm').onsubmit = run(async (e) => {
  e.preventDefault();
  const body = { name: $('pName').value, category: $('pCategory').value, price: Number($('pPrice').value), stock: Number($('pStock').value), imageUrl: $('pImage').value, description: $('pDesc').value };
  if ($('pId').value) { await api('PUT', '/products/' + $('pId').value, body); toast('Product updated'); }
  else { await api('POST', '/products', body); toast('Product added'); }
  resetForm();
  loadAdminProducts();
  loadProducts.catsDone = false;
});

refreshChrome();
