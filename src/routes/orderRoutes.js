const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const c = require('../controllers/orderController');

router.use(protect);

router.post('/', authorize('customer'), c.placeOrder);
router.get('/my-orders', authorize('customer'), c.getMyOrders);
router.get('/', c.getOrders);
router.get('/:id', c.getOrderById);
router.patch('/:id/status', authorize('admin'), c.updateOrderStatus);

module.exports = router;
