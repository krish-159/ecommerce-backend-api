const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const c = require('../controllers/cartController');

router.use(protect, authorize('customer')); // cart is for customers

router.post('/', c.addToCart);
router.get('/', c.getCart);
router.put('/:productId', c.updateQuantity);
router.patch('/:productId', c.updateQuantity);
router.delete('/:productId', c.removeFromCart);

module.exports = router;
