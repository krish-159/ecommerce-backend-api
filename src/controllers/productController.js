const Product = require('../models/Product');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.createProduct = async (req, res, next) => {
  try {
    const { name, description, price, category, stock, imageUrl } = req.body;
    const product = await Product.create({ name, description, price, category, stock, imageUrl });
    res.status(201).json({ message: 'Product created', product });
  } catch (err) {
    next(err);
  }
};

// GET /api/products?search=&category=&minPrice=&maxPrice=&page=1&limit=10
exports.getProducts = async (req, res, next) => {
  try {
    const { search, category, minPrice, maxPrice } = req.query;
    const given = (v) => v !== undefined && String(v).trim() !== '';
    const filter = {};

    if (given(search)) filter.name = new RegExp(escapeRegex(String(search)), 'i');
    if (given(category)) filter.category = new RegExp(`^${escapeRegex(String(category))}$`, 'i');

    if (given(minPrice) || given(maxPrice)) {
      filter.price = {};
      if (given(minPrice)) {
        if (isNaN(Number(minPrice))) return res.status(400).json({ message: 'minPrice must be a number' });
        filter.price.$gte = Number(minPrice);
      }
      if (given(maxPrice)) {
        if (isNaN(Number(maxPrice))) return res.status(400).json({ message: 'maxPrice must be a number' });
        filter.price.$lte = Number(maxPrice);
      }
    }

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).sort({ createdAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    ]);

    res.json({ total, page, limit, totalPages: Math.ceil(total / limit), count: products.length, products });
  } catch (err) {
    next(err);
  }
};

exports.getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    next(err);
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    const allowed = ['name', 'description', 'price', 'category', 'stock', 'imageUrl'];
    const updates = {};
    allowed.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });
    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product updated', product });
  } catch (err) {
    next(err);
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (err) {
    next(err);
  }
};
