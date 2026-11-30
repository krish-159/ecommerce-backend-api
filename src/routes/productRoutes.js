const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const c = require('../controllers/productController');

// anyone can browse and search products
router.get('/', c.getProducts);
router.get('/:id', c.getProductById);

// only admin can change products
router.post('/', protect, authorize('admin'), c.createProduct);
router.put('/:id', protect, authorize('admin'), c.updateProduct);
router.delete('/:id', protect, authorize('admin'), c.deleteProduct);

module.exports = router;
