import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import User from '../models/userModel.js';
import Order from '../models/orderModel.js';
import Product from '../models/Product.js';

const mongo = process.env.TEST_MONGO_URL;
assert.ok(mongo, 'Set TEST_MONGO_URL to a disposable MongoDB replica set.');
const dbName = `ecom_test_${randomUUID().replaceAll('-', '')}`;
let server, base, customer, admin, other;

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

async function account(email, role = 0) {
  const credentials = { email, password: 'passphrase-for-tests' };
  const register = await request('/v1/auth/register', {
    method: 'POST', body: { ...credentials, name: 'Test account', phone: '01700000000', role: 1 },
  });
  assert.equal(register.status, 201);
  const user = await User.findOne({ email });
  assert.equal(user.role, 0);
  if (role) await User.updateOne({ _id: user.id }, { role });
  const login = await request('/v1/auth/login', { method: 'POST', body: credentials });
  assert.equal(login.status, 200);
  return { token: login.data.accestoken, id: user.id };
}

before(async () => {
  const uri = new URL(mongo);
  uri.pathname = '/' + dbName;
  await mongoose.connect(uri.toString(), { serverSelectionTimeoutMS: 5000 });

  const socket = createServer();
  await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  base = `http://127.0.0.1:${port}/api`;
  server = spawn(process.execPath, ['server.js'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env, PORT: String(port), MONGO_URL: uri.toString(),
      JWT_SECRET: 'disposable-integration-tests-only-secret',
      EMAIL_USER: '', EMAIL_PASS: '', SEED_PREVIEW_CATALOG: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  server.stdout.on('data', data => { logs += data; });
  server.stderr.on('data', data => { logs += data; });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) assert.fail(logs);
    const result = await request('/health').catch(() => null);
    if (result?.data.ready) break;
    if (attempt === 99) assert.fail(logs || 'API never became ready.');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  customer = await account('shopper@example.test');
  other = await account('other@example.test');
  admin = await account('admin@example.test', 1);
});

after(async () => {
  server?.kill();
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
    try { await mongoose.connection.dropDatabase(); }
    finally { await mongoose.disconnect(); }
  }
});

async function product(stock) {
  const result = await request('/v1/admin/products', {
    method: 'POST', token: admin.token,
    body: { name: 'Test keyboard', description: 'USB keyboard', category: 'Accessories', price: 101.29, stock },
  });
  assert.equal(result.status, 201);
  return result.data._id;
}

function orderBody(items) {
  return { checkoutKey: randomUUID(), order: { items }, paymentMethod: 'cod',
    delivery: { zone: 'dhaka', address: '1 Test Road, Dhaka', phone: '01700000000' } };
}

function checkout(body, token = customer.token) {
  return request('/v1/auth/confirm-order', { method: 'POST', body, token });
}

function transition(id, fields) {
  return request(`/v1/admin/orders/${id}`, { method: 'PATCH', body: fields, token: admin.token });
}

test('authorization, input validation and profile isolation', async () => {
  assert.equal((await request('/v1/admin/orders')).status, 401);
  assert.equal((await request('/v1/admin/orders', { token: customer.token })).status, 403);
  assert.equal((await request('/v1/auth/profile', { token: 'invalid' })).status, 401);
  const profile = await request('/v1/auth/profile', {
    method: 'PATCH', token: customer.token, body: { name: 'Updated', phone: '01712345678', role: 1 },
  });
  assert.equal(profile.status, 200);
  assert.equal(profile.data.name, 'Updated');
  assert.equal(profile.data.password, undefined);
  assert.equal((await request('/v1/auth/profile', { token: other.token })).data.name, 'Test account');
  assert.equal((await User.findById(customer.id)).role, 0);
  const invalid = orderBody([]);
  assert.equal((await checkout(invalid)).status, 400);
  assert.equal((await checkout({ ...invalid, paymentMethod: 'card' })).status, 400);
});

test('checkout prices and reserves once, rejects changed retries and fulfills in order', async () => {
  const productId = await product(5);
  const body = orderBody([{ productId, quantity: 2, price: 0 }]);
  const responses = await Promise.all([checkout(body), checkout(body)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
  const order = responses[0].data.order;
  assert.equal(order._id, responses[1].data.order._id);
  assert.equal(order.total, 262.58);
  assert.equal(order.paymentMethod, 'cod');
  assert.equal((await Product.findById(productId)).stock, 3);
  assert.equal((await checkout({ ...body, order: { items: [{ productId, quantity: 1 }] } })).status, 409);
  assert.equal((await request('/v1/auth/orders', { token: other.token })).data.length, 0);
  assert.equal((await transition(order._id, { status: 'shipped' })).status, 409);
  assert.equal((await transition(order._id, { status: 'processing' })).status, 200);
  assert.equal((await transition(order._id, { status: 'shipped', trackingNumber: 'TEST-1' })).status, 200);
  assert.equal((await transition(order._id, { status: 'delivered' })).data.status, 'delivered');
  const listed = await request('/v1/auth/orders', { token: customer.token });
  assert.equal(listed.data[0].trackingNumber, 'TEST-1');
  assert.equal((await request(`/v1/auth/orders/${order._id}/cancel`, { method: 'POST', token: customer.token })).status, 409);
});

test('rolls back a partial reservation and prevents concurrent overselling', async () => {
  const ids = [await product(1), await product(1)].sort();
  const failed = await checkout(orderBody([{ productId: ids[0], quantity: 1 }, { productId: ids[1], quantity: 2 }]));
  assert.equal(failed.status, 409);
  assert.equal((await Product.findById(ids[0])).stock, 1);
  const results = await Promise.all([
    checkout(orderBody([{ productId: ids[0], quantity: 1 }])),
    checkout(orderBody([{ productId: ids[0], quantity: 1 }])),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
  assert.equal((await Order.countDocuments({ 'items.productId': ids[0] })), 1);
  assert.equal((await Product.findById(ids[0])).stock, 0);
});

test('only the owner or an administrator can cancel and inventory returns exactly once', async () => {
  const productId = await product(3);
  const { data: { order } } = await checkout(orderBody([{ productId, quantity: 2 }]));
  const cancel = (scope, token) => request(`/v1/${scope}/orders/${order._id}/cancel`, { method: 'POST', token });
  assert.equal((await cancel('auth', other.token)).status, 409);
  assert.equal((await Product.findById(productId)).stock, 1);
  const results = await Promise.all([cancel('auth', customer.token), cancel('admin', admin.token)]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  assert.equal((await Product.findById(productId)).stock, 3);
  assert.equal((await Order.findById(order._id)).status, 'cancelled');
});

test('archiving hides products and a stale stock edit cannot undo a reservation', async () => {
  const id = await product(3);
  const path = `/v1/admin/products/${id}`;
  const active = await request('/v1/products/productData');
  assert.equal(active.data.find(item => item._id === id).category, 'Accessories');
  assert.equal((await checkout(orderBody([{ productId: id, quantity: 1 }]))).status, 201);
  const rejected = await request(path, { method: 'PUT', token: admin.token,
    body: { name: 'Keyboard', description: 'USB', price: 200, stock: 6, expectedStock: 3 } });
  assert.equal(rejected.status, 409);
  assert.equal((await Product.findById(id)).stock, 2);
  assert.equal((await request(path, { method: 'PATCH', token: admin.token, body: { archived: true } })).status, 200);
  assert.equal((await request('/v1/products/productData')).data.some(item => item._id === id), false);
  assert.equal((await checkout(orderBody([{ productId: id, quantity: 1 }]))).status, 409);
});
