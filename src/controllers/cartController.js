const Cart = require('../models/Cart');
const Product = require('../models/Product');

const toQty = (v) => (Number.isInteger(v) && v >= 1 ? v : null);

// builds the cart response; the total is always calculated on the server from current prices
async function buildCartResponse(userId) {
  const cart = await Cart.findOne({ user: userId }).populate('items.product');
  const items = [];
  let totalAmount = 0;
  if (cart) {
    for (const it of cart.items) {
      if (!it.product) continue; // product was deleted by admin
      const subtotal = Math.round(it.product.price * it.quantity * 100) / 100;
      totalAmount += subtotal;
      items.push({
        product: it.product._id,
        name: it.product.name,
        price: it.product.price,
        quantity: it.quantity,
        subtotal,
      });
    }
  }
  return { items, totalAmount: Math.round(totalAmount * 100) / 100 };
}

// POST /api/cart  body: { productId, quantity }
exports.addToCart = async (req, res, next) => {
  try {
    const { productId } = req.body;
    const quantity = req.body.quantity === undefined ? 1 : toQty(req.body.quantity);
    if (!productId) return res.status(400).json({ message: 'productId is required' });
    if (quantity === null) return res.status(400).json({ message: 'quantity must be a whole number of at least 1' });

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const cart = (await Cart.findOne({ user: req.user._id })) || new Cart({ user: req.user._id, items: [] });
    const line = cart.items.find((i) => String(i.product) === String(product._id));
    const newQty = (line ? line.quantity : 0) + quantity;
    if (newQty > product.stock) {
      return res.status(400).json({ message: `Only ${product.stock} of '${product.name}' in stock` });
    }
    if (line) line.quantity = newQty;
    else cart.items.push({ product: product._id, quantity });
    await cart.save();

    res.status(201).json({ message: 'Item added to cart', cart: await buildCartResponse(req.user._id) });
  } catch (err) {
    next(err);
  }
};

exports.getCart = async (req, res, next) => {
  try {
    res.json(await buildCartResponse(req.user._id));
  } catch (err) {
    next(err);
  }
};

// PUT /api/cart/:productId  body: { quantity }
exports.updateQuantity = async (req, res, next) => {
  try {
    const quantity = toQty(req.body.quantity);
    if (quantity === null) return res.status(400).json({ message: 'quantity must be a whole number of at least 1' });

    const cart = await Cart.findOne({ user: req.user._id });
    const line = cart && cart.items.find((i) => String(i.product) === req.params.productId);
    if (!line) return res.status(404).json({ message: 'Item not in cart' });

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: 'Product no longer exists' });
    if (quantity > product.stock) {
      return res.status(400).json({ message: `Only ${product.stock} of '${product.name}' in stock` });
    }
    line.quantity = quantity;
    await cart.save();

    res.json({ message: 'Cart updated', cart: await buildCartResponse(req.user._id) });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/cart/:productId
exports.removeFromCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    const before = cart ? cart.items.length : 0;
    if (cart) cart.items = cart.items.filter((i) => String(i.product) !== req.params.productId);
    if (!cart || cart.items.length === before) return res.status(404).json({ message: 'Item not in cart' });
    await cart.save();

    res.json({ message: 'Item removed from cart', cart: await buildCartResponse(req.user._id) });
  } catch (err) {
    next(err);
  }
};
