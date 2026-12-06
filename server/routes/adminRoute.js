import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/orderModel.js';
import { isAdmin, requireSignIn } from '../middlewares/authMiddleware.js';

import cancelOrder from '../config/cancelOrder.js';

const router = express.Router();
router.use(requireSignIn, isAdmin);

router.get('/orders', async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(100)
      .populate('userId', 'name email phone address')
      .populate('items.productId', 'name');
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

router.post('/orders/:id/cancel', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Invalid order.' });
  }
  try {
    const order = await cancelOrder({ _id: req.params.id });
    if (!order) return res.status(409).json({ message: 'Only pending or processing orders can be cancelled.' });
    res.json(order);
  } catch (error) {
    next(error);
  }
});

router.patch('/orders/:id', async (req, res, next) => {
  const { status, trackingNumber } = req.body || {};
  const shipment = {};
  if (status === 'shipped' && trackingNumber !== undefined) {
    if (typeof trackingNumber !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 -]{0,79}$/.test(trackingNumber.trim())) {
      return res.status(400).json({ message: 'Enter a valid tracking number.' });
    }
    shipment.trackingNumber = trackingNumber.trim();
  }
  const previous = { processing: 'pending', shipped: 'processing', delivered: 'shipped' };
  if (!mongoose.isObjectIdOrHexString(req.params.id) ||
      !Object.hasOwn(previous, status)) {
    return res.status(400).json({ message: 'Invalid order or status.' });
  }
  const current = previous[status];
  const condition = current === 'pending'
    ? { $or: [{ status: current }, { status: { $exists: false } }] }
    : { status: current };
  try {
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, ...condition }, { status, ...shipment }, { new: true },
    );
    if (!order) return res.status(409).json({ message: 'Order changed. Reload and try again.' });
    res.json(order);
  } catch (error) {
    next(error);
  }
});

async function saveProduct(req, res, next) {
  const { name, description, price, stock, expectedStock, category, image = '' } = req.body || {};
  const { id } = req.params;
  if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
      typeof description !== 'string' || !description.trim() || description.length > 2000 ||
      (category !== undefined && (typeof category !== 'string' || category.length > 80)) ||
      (expectedStock !== undefined && expectedStock !== null && (!Number.isSafeInteger(expectedStock) || expectedStock < 0)) ||
      (stock !== undefined && (!Number.isSafeInteger(stock) || stock < 0)) ||
      !Number.isFinite(price) || price < 0 || price > 10000000 ||
      typeof image !== 'string' || image.length > 2048 || (image && !/^https:\/\//i.test(image)) ||
      (id && !mongoose.isObjectIdOrHexString(id))) {
    return res.status(400).json({ message: 'Enter a name, description, valid price and an optional HTTPS image URL.' });
  }
  const fields = { name: name.trim(), description: description.trim(), price: Math.round(price * 100) / 100, image };
  if (category !== undefined) fields.category = category.trim();
  if (stock !== undefined || !id) fields.stock = stock ?? 0;
  try {
    const filter = { _id: id };
    if (id && stock !== undefined && expectedStock !== undefined) {
      filter.stock = expectedStock === null ? { $exists: false } : expectedStock;
    }
    const product = id
      ? await Product.findOneAndUpdate(filter, fields, { new: true, runValidators: true })
      : await Product.create(fields);
    if (!product && Object.hasOwn(filter, 'stock') && await Product.exists({ _id: id })) {
      return res.status(409).json({ message: 'Stock changed. Reload the product before updating stock.' });
    }
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    res.status(id ? 200 : 201).json(product);
  } catch (error) {
    next(error);
  }
}
router.get('/products', async (req, res, next) => {
  try {
    res.json(await Product.find().sort({ name: 1 }));
  } catch (error) {
    next(error);
  }
});

router.patch('/products/:id', async (req, res, next) => {
  const { archived } = req.body || {};
  if (!mongoose.isObjectIdOrHexString(req.params.id) || typeof archived !== 'boolean') {
    return res.status(400).json({ message: 'Invalid product or visibility.' });
  }
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { archived }, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    res.json(product);
  } catch (error) {
    next(error);
  }
});

router.post('/products', saveProduct);
router.put('/products/:id', saveProduct);

export default router;
