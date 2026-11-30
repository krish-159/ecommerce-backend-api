const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { ORDER_STATUSES } = require('../models/Order');

// POST /api/orders : place an order from the logged in customer's cart
exports.placeOrder = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart || cart.items.length === 0) return res.status(400).json({ message: 'Cart is empty' });

    // 1. verify stock for every item before confirming anything
    const lines = [];
    for (const it of cart.items) {
      const product = await Product.findById(it.product);
      if (!product) return res.status(400).json({ message: 'A product in your cart no longer exists, please remove it' });
      if (product.stock < it.quantity) {
        return res.status(400).json({ message: `Not enough stock for '${product.name}'. Available: ${product.stock}, in cart: ${it.quantity}` });
      }
      lines.push({ product, quantity: it.quantity });
    }

    // 2. reduce inventory. The conditional update stops two orders from taking the same last item.
    const reduced = [];
    for (const l of lines) {
      const updated = await Product.findOneAndUpdate(
        { _id: l.product._id, stock: { $gte: l.quantity } },
        { $inc: { stock: -l.quantity } },
        { returnDocument: 'after' }
      );
      if (!updated) {
        // someone else bought it first: put back what we already took
        for (const r of reduced) await Product.updateOne({ _id: r.product._id }, { $inc: { stock: r.quantity } });
        return res.status(400).json({ message: `Not enough stock for '${l.product.name}', please try again` });
      }
      reduced.push(l);
    }

    // 3. save the order (prices are saved as they were at purchase time)
    const items = lines.map((l) => ({ product: l.product._id, name: l.product.name, price: l.product.price, quantity: l.quantity }));
    const totalAmount = Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;
    let order;
    try {
      order = await Order.create({ customer: req.user._id, items, totalAmount });
    } catch (err) {
      for (const r of reduced) await Product.updateOne({ _id: r.product._id }, { $inc: { stock: r.quantity } });
      throw err;
    }

    // 4. empty the cart
    cart.items = [];
    await cart.save();

    res.status(201).json({ message: 'Order placed', order });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders/my-orders
exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ customer: req.user._id }).populate('items.product', 'imageUrl category').sort({ createdAt: -1 });
    res.json({ count: orders.length, orders });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders : customer gets own orders, admin gets all orders (?status= to filter)
exports.getOrders = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { customer: req.user._id };
    if (req.query.status) filter.status = String(req.query.status);
    const orders = await Order.find(filter)
      .populate('customer', 'name email')
      .populate('items.product', 'imageUrl category')
      .sort({ createdAt: -1 });
    res.json({ count: orders.length, orders });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders/:id : owner or admin
exports.getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order || (req.user.role !== 'admin' && String(order.customer) !== String(req.user._id))) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json(order);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/orders/:id/status  body: { status }
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${ORDER_STATUSES.join(', ')}` });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status === 'Cancelled') return res.status(400).json({ message: 'A cancelled order cannot be changed' });
    if (status === 'Cancelled') {
      if (order.status === 'Delivered') return res.status(400).json({ message: 'A delivered order cannot be cancelled' });
      // cancelling gives the stock back
      for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } });
    }
    order.status = status;
    await order.save();
    res.json({ message: 'Order status updated', order });
  } catch (err) {
    next(err);
  }
};
