// optional: npm run seed:products -> adds a few sample products (skips names that already exist)
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');

const products = [
  { name: 'Wireless Headphones', description: 'Bluetooth over-ear headphones with 30 hour battery', price: 1999, category: 'Electronics', stock: 25, imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=70' },
  { name: 'Smart Watch', description: 'Fitness tracking watch with heart rate monitor', price: 2999, category: 'Electronics', stock: 15, imageUrl: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=600&q=70' },
  { name: 'Cotton T-Shirt', description: 'Regular fit round neck cotton t-shirt', price: 399, category: 'Clothing', stock: 50, imageUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=70' },
  { name: 'Running Shoes', description: 'Lightweight shoes for daily running', price: 1499, category: 'Footwear', stock: 20, imageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=70' },
  { name: 'Steel Water Bottle', description: '1 litre insulated stainless steel bottle', price: 599, category: 'Home', stock: 40, imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=600&q=70' },
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  let added = 0;
  for (const p of products) {
    if (!(await Product.findOne({ name: p.name }))) {
      await Product.create(p);
      added++;
    }
  }
  console.log(`Products added: ${added}`);
  await mongoose.disconnect();
}

seed().catch((e) => {
  console.error('Seed failed:', e.message);
  process.exit(1);
});
