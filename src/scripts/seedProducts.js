// optional: npm run seed:products -> adds a few sample products (skips names that already exist)
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');

const products = [
  { name: 'Wireless Headphones', description: 'Bluetooth over-ear headphones with 30 hour battery', price: 1999, category: 'Electronics', stock: 25, imageUrl: '' },
  { name: 'Smart Watch', description: 'Fitness tracking watch with heart rate monitor', price: 2999, category: 'Electronics', stock: 15, imageUrl: '' },
  { name: 'Cotton T-Shirt', description: 'Regular fit round neck cotton t-shirt', price: 399, category: 'Clothing', stock: 50, imageUrl: '' },
  { name: 'Running Shoes', description: 'Lightweight shoes for daily running', price: 1499, category: 'Footwear', stock: 20, imageUrl: '' },
  { name: 'Steel Water Bottle', description: '1 litre insulated stainless steel bottle', price: 599, category: 'Home', stock: 40, imageUrl: '' },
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
