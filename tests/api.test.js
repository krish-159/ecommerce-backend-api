process.env.JWT_SECRET='test_secret'; process.env.PORT='5055';
const { MongoMemoryServer } = require('mongodb-memory-server');
(async()=>{
 const m = await MongoMemoryServer.create();
 const uri=m.getUri()+'ecom';
 process.env.MONGO_URI=uri;
 const User=require('../src/models/User');
 const {start}=require('../src/server');
 const server=await start(uri);
 await User.create({name:'Admin',email:'admin@shop.com',password:'Admin@123',role:'admin'});
 const B='http://localhost:5055';
 let n=0,fail=0;
 const call=async(method,p,body,tok)=>{const r=await fetch(B+p,{method,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});let j;try{j=await r.json()}catch{};return {s:r.status,j}};
 const t=(name,got,exp)=>{n++;const ok=got===exp;if(!ok)fail++;console.log((ok?'PASS ':'FAIL ')+name+' -> '+got+(ok?'':' (expected '+exp+')'))};
 let r=await call('POST','/api/auth/register',{name:'Ravi',email:'ravi@x.com',password:'Pass@123'});t('register',r.s,201);t('role customer',r.j.user.role,'customer');
 r=await call('POST','/api/auth/register',{name:'Ravi',email:'ravi@x.com',password:'Pass@123'});t('duplicate email',r.s,409);
 r=await call('POST','/api/auth/register',{name:'Hack',email:'h@x.com',password:'Pass@123',role:'admin'});t('cannot self-register admin',r.j.user.role,'customer');
 r=await call('POST','/api/auth/login',{email:'ravi@x.com',password:'bad'});t('bad login',r.s,401);
 r=await call('POST','/api/auth/login',{email:'ravi@x.com',password:'Pass@123'});t('customer login',r.s,200);const C=r.j.token;
 r=await call('POST','/api/auth/login',{email:'admin@shop.com',password:'Admin@123'});t('admin login',r.s,200);const A=r.j.token;
 const u=await User.findOne({email:'ravi@x.com'}).select('+password');t('bcrypt hash',u.password.startsWith('$2'),true);
 r=await call('GET','/api/products');t('products browsable without login',r.s,200);r=await call('POST','/api/products',{name:'x'});t('no token on admin route',r.s,401);r=await call('GET','/api/auth/me',null,C);t('me',r.j.user.email,'ravi@x.com');
 r=await call('POST','/api/products',{name:'Phone',description:'d',price:500,category:'Electronics',stock:5},C);t('customer create product blocked',r.s,403);
 r=await call('POST','/api/products',{name:'Phone',description:'Smart phone',price:500,category:'Electronics',stock:5,imageUrl:'http://i/p.jpg'},A);t('admin create',r.s,201);const P1=r.j.product._id;
 r=await call('POST','/api/products',{name:'Shirt',description:'Cotton',price:20.5,category:'Clothing',stock:10},A);const P2=r.j.product._id;
 r=await call('POST','/api/products',{name:'Laptop',description:'Fast',price:1200,category:'Electronics',stock:2},A);const P3=r.j.product._id;
 r=await call('POST','/api/products',{name:'Bad'},A);t('validation',r.s,400);
 r=await call('GET','/api/products',null,C);t('list',r.j.total,3);
 r=await call('GET','/api/products?search=phone',null,C);t('search',r.j.total,1);
 r=await call('GET','/api/products?category=electronics',null,C);t('category filter',r.j.total,2);
 r=await call('GET','/api/products?minPrice=100&maxPrice=600',null,C);t('price range',r.j.total,1);
 r=await call('GET','/api/products/'+P1,null,C);t('details',r.j.name,'Phone');
 r=await call('GET','/api/products/123',null,C);t('bad id',r.s,400);
 r=await call('PUT','/api/products/'+P2,{price:25},A);t('admin edit',r.j.product.price,25);
 r=await call('PUT','/api/products/'+P2,{price:30},C);t('customer edit blocked',r.s,403);
 // cart
 r=await call('POST','/api/cart',{productId:P1,quantity:2},C);t('add to cart',r.s,201);
 r=await call('POST','/api/cart',{productId:P2,quantity:3},C);t('total',r.j.cart.totalAmount,1075);
 r=await call('POST','/api/cart',{productId:P1,quantity:1},C);t('same product merges',r.j.cart.items.find(i=>i.product===P1).quantity,3);
 r=await call('POST','/api/cart',{productId:P1,quantity:10},C);t('cart over stock blocked',r.s,400);
 r=await call('PUT','/api/cart/'+P1,{quantity:1},C);t('change qty',r.j.cart.totalAmount,575);
 r=await call('PUT','/api/cart/'+P1,{quantity:0},C);t('qty 0 invalid',r.s,400);
 r=await call('DELETE','/api/cart/'+P2,null,C);t('remove item',r.j.cart.items.length,1);t('total after remove',r.j.cart.totalAmount,500);
 r=await call('GET','/api/cart',null,A);t('admin cart blocked',r.s,403);
 r=await call('POST','/api/orders',{},A);t('admin place order blocked',r.s,403);
 // order
 await call('POST','/api/cart',{productId:P2,quantity:4},C);
 r=await call('POST','/api/orders',{},C);t('place order',r.s,201);t('order total',r.j.order.totalAmount,500+4*25);t('status Pending',r.j.order.status,'Pending');const O=r.j.order._id;
 r=await call('GET','/api/products/'+P1,null,C);t('stock reduced P1',r.j.stock,4);
 r=await call('GET','/api/products/'+P2,null,C);t('stock reduced P2',r.j.stock,6);
 r=await call('GET','/api/cart',null,C);t('cart emptied',r.j.items.length,0);
 r=await call('POST','/api/orders',{},C);t('empty cart order blocked',r.s,400);
 // insufficient stock at order time
 await call('POST','/api/cart',{productId:P3,quantity:2},C);
 await call('PUT','/api/products/'+P3,{stock:1},A);
 r=await call('POST','/api/orders',{},C);t('order blocked: stock dropped',r.s,400);console.log('   msg:',r.j.message);
 r=await call('GET','/api/products/'+P3,null,C);t('stock untouched',r.j.stock,1);
 await call('PUT','/api/products/'+P3,{stock:2},A);
 // race: two customers, last 2 laptops, both want 2
 await call('POST','/api/auth/register',{name:'S',email:'s@x.com',password:'Pass@123'});
 const C2=(await call('POST','/api/auth/login',{email:'s@x.com',password:'Pass@123'})).j.token;
 await call('POST','/api/cart',{productId:P3,quantity:2},C2);
 const [a,b]=await Promise.all([call('POST','/api/orders',{},C),call('POST','/api/orders',{},C2)]);
 t('race: exactly one order wins',[a.s,b.s].sort().join(),'201,400');
 r=await call('GET','/api/products/'+P3,null,C);t('race: stock never negative',r.j.stock,0);
 // my orders
 r=await call('GET','/api/orders/my-orders',null,C);console.log('   orders for Ravi:',r.j.count);
 r=await call('GET','/api/orders/my-orders',null,C2);t('only own orders (other customer)',r.j.orders.every(o=>String(o.customer)===String(u2=r.j.orders[0].customer)),true);
 // status
 r=await call('PATCH','/api/orders/'+O+'/status',{status:'Shipped'},C);t('customer status blocked',r.s,403);
 r=await call('PATCH','/api/orders/'+O+'/status',{status:'Nope'},A);t('invalid status',r.s,400);
 for(const s of ['Processing','Shipped','Delivered']){r=await call('PATCH','/api/orders/'+O+'/status',{status:s},A);t('admin set '+s,r.j.order&&r.j.order.status,s)}
 r=await call('GET','/api/orders/my-orders',null,C);t('customer sees updated status',r.j.orders.find(o=>o._id===O).status,'Delivered');
 r=await call('GET','/api/orders',null,A);t('admin sees all orders',r.j.count>=2,true);
 r=await call('GET','/api/orders',null,C2);t('customer sees only own via /api/orders',r.j.orders.every(o=>String(o.customer)===String(r.j.orders[0].customer)),true);
 r=await call('GET','/api/orders/'+O,null,C2);t('other customer cannot read order',r.s,404);
 r=await call('GET','/api/orders/'+O,null,C);t('owner reads order',r.s,200);
 r=await call('PATCH','/api/orders/'+O+'/status',{status:'Cancelled'},A);t('cannot cancel delivered',r.s,400);
 r=await call('POST','/api/cart',{productId:P1,quantity:2},C);r=await call('POST','/api/orders',{},C);const O2=r.j.order._id;
 r=await call('GET','/api/products/'+P1,null,C);t('stock before cancel',r.j.stock,2);
 r=await call('PATCH','/api/orders/'+O2+'/status',{status:'Cancelled'},A);t('admin cancels',r.j.order.status,'Cancelled');
 r=await call('GET','/api/products/'+P1,null,C);t('stock restored on cancel',r.j.stock,4);
 r=await call('PATCH','/api/orders/'+O2+'/status',{status:'Shipped'},A);t('cancelled is final',r.s,400);
 r=await call('PATCH','/api/cart/'+P1,{quantity:1},C);t('patch cart missing item',r.s,404);
 r=await call('DELETE','/api/products/'+P2,null,A);t('admin delete',r.s,200);
 r=await call('GET','/api/products/'+P2,null,A);t('deleted 404',r.s,404);
 console.log(`\n${n-fail}/${n} passed`);
 server.close();await require('mongoose').disconnect();await m.stop();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
