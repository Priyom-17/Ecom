import { createHash } from 'node:crypto';
import express from "express";
import { rateLimit } from 'express-rate-limit';
import {
    loginController,
    registerController,
    testController,
} from "../controllers/authController.js";
import { isAdmin, requireSignIn } from "../middlewares/authMiddleware.js";
import mongoose from "mongoose";
import Order from "../models/orderModel.js";
import Product from "../models/Product.js";
import User from "../models/userModel.js";
import {
    sendOrderConfirmationEmail,
    sendOrderNotificationEmail,
} from "../config/sendmail.js";
import cancelOrder from '../config/cancelOrder.js';

const router = express.Router();

const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Try again later.' },
});

router.post('/register', authLimit, registerController);
router.post('/login', authLimit, loginController);

router.get("/test", requireSignIn, isAdmin, testController);

router.get('/profile', requireSignIn, async (req, res, next) => {
    try {
        const profile = await User.findById(req.user._id).select('name email phone address');
        if (!profile) return res.status(404).json({ message: 'Account not found.' });
        res.json(profile);
    } catch (error) { next(error); }
});

router.patch('/profile', requireSignIn, async (req, res, next) => {
    const { name, phone, address = '' } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
        typeof phone !== 'string' || !/^01[3-9][0-9]{8}$/.test(phone) ||
        typeof address !== 'string' || address.length > 300) {
        return res.status(400).json({ message: 'Enter a valid name, mobile number and address.' });
    }
    try {
        const profile = await User.findByIdAndUpdate(req.user._id,
            { name: name.trim(), phone, address: address.trim() },
            { new: true, runValidators: true }).select('name email phone address');
        if (!profile) return res.status(404).json({ message: 'Account not found.' });
        res.json(profile);
    } catch (error) { next(error); }
});

router.post('/orders/:id/cancel', requireSignIn, async (req, res, next) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).json({ message: 'Invalid order.' });
    }
    try {
        const order = await cancelOrder({ _id: req.params.id, userId: req.user._id });
        if (!order) return res.status(409).json({ message: 'This order is unavailable for cancellation.' });
        res.json({ status: order.status });
    } catch (error) { next(error); }
});

router.get('/orders', requireSignIn, async (req, res) => {
    try {
        const orders = await Order.find({ userId: req.user._id })
            .sort({ createdAt: -1 })
            .populate({
                path: 'items.productId',
                select: 'name image' // Specify the fields to retrieve
            });
        res.status(200).json(orders);
    } catch (error) {
        console.error(error);
        res.status(500).send({ success: false, message: "Error fetching orders." });
    }
});

router.get('/product-stats', async (req, res) => {
    try {
        // Aggregate orders to calculate total quantities for each product
        const productStats = await Order.aggregate([
            { $match: { status: "delivered" } },
            { $unwind: "$items" }, // Flatten the array of items
            {
                $group: {
                    _id: "$items.productId", // Group by productId
                    totalQuantity: { $sum: "$items.quantity" } // Sum the quantities
                }
            },
            {
                $lookup: {
                    from: "products", // Assuming your product collection is named "products"
                    localField: "_id", // Use the productId from the group
                    foreignField: "_id", // Match it with the product's _id
                    as: "productInfo" // Store product info
                }
            },
            { $unwind: "$productInfo" }, // Flatten product info
            {
                $project: {
                    _id: 1,
                    totalQuantity: 1,
                    productName: "$productInfo.name" // Project product name and total quantity
                }
            }
        ]);

        res.status(200).json(productStats);
    } catch (error) {
        console.error("Error fetching product stats:", error);
        res.status(500).json({ success: false, message: "Error fetching product stats" });
    }
});


router.post("/confirm-order", requireSignIn, async (req, res) => {
    const { checkoutKey, delivery, paymentMethod } = req.body || {};
    const fees = { dhaka: 60, nationwide: 120 };
    if (paymentMethod !== 'cod') {
        return res.status(400).json({ message: 'Choose cash on delivery. Online payment is not active.' });
    }
    if (typeof checkoutKey !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(checkoutKey) ||
        !Object.hasOwn(fees, delivery?.zone) ||
        typeof delivery.address !== 'string' || delivery.address.trim().length < 10 ||
        delivery.address.length > 300 || typeof delivery.phone !== 'string' ||
        !/^01[3-9][0-9]{8}$/.test(delivery.phone)) {
        return res.status(400).json({ message: 'Enter a valid Bangladesh mobile number and full delivery address.' });
    }
    const shipping = {
        zone: delivery.zone, address: delivery.address.trim(),
        phone: delivery.phone, fee: fees[delivery.zone],
    };
    const identity = { userId: req.user._id, checkoutKey: checkoutKey.toLowerCase() };
    const requested = req.body?.order?.items;
    if (!Array.isArray(requested) || requested.length < 1 || requested.length > 100) {
        return res.status(400).json({ message: "Add between 1 and 100 products to your cart." });
    }

    const quantities = new Map();
    for (const item of requested) {
        if (!mongoose.isObjectIdOrHexString(item?.productId) ||
            !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
            return res.status(400).json({ message: "Invalid product or quantity." });
        }
        const id = item.productId.toLowerCase();
        if (quantities.has(id)) {
            return res.status(400).json({ message: "Each product may appear once per order." });
        }
        quantities.set(id, item.quantity);
    }

    const checkoutFingerprint = createHash('sha256')
        .update(JSON.stringify({ items: [...quantities].sort(), shipping })).digest('hex');
    function replay(order) {
        if (order.checkoutFingerprint && order.checkoutFingerprint !== checkoutFingerprint) {
            return res.status(409).json({ message: 'This checkout key was used for another order. Review My Orders.' });
        }
        const previous = order.toObject();
        delete previous.checkoutFingerprint;
        return res.json({ message: 'Order already confirmed.', order: previous });
    }

    try {
        const existing = await Order.findOne(identity).select('+checkoutFingerprint');
        if (existing) return replay(existing);
        const customer = await User.findById(req.user._id).select('name email');
        if (!customer) return res.status(401).json({ message: 'Please sign in again.' });

        const order = await mongoose.connection.transaction(async session => {
            const items = [];
            for (const [productId, quantity] of [...quantities].sort()) {
                const active = { _id: productId, archived: { $ne: true } };
                const reserved = await Product.findOneAndUpdate(
                    { ...active, stock: { $gte: quantity } },
                    { $inc: { stock: -quantity } }, { session },
                );
                const product = reserved ?? await Product.findOne({
                    ...active, stock: { $exists: false },
                }).session(session);
                if (!product || !Number.isFinite(product.price) || product.price < 0) {
                    throw Object.assign(new Error('Unavailable product'), { status: 409 });
                }
                items.push({
                    productId, quantity, price: Math.round(product.price * 100) / 100,
                    productName: product.name, productImage: product.image, stockReserved: Boolean(reserved),
                });
            }
            const total = (items.reduce((sum, item) =>
                sum + Math.round(item.price * 100) * item.quantity, 0) + shipping.fee * 100) / 100;
            const [saved] = await Order.create(
                [{ ...identity, checkoutFingerprint, items, total, delivery: shipping, paymentMethod }], { session },
            );
            return saved;
        });
        const receipt = order.toObject();
        delete receipt.checkoutFingerprint;

        if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
            const notifications = [sendOrderConfirmationEmail(receipt, customer.email)];
            if (process.env.ADMIN_EMAIL) {
                notifications.push(sendOrderNotificationEmail({
                    ...receipt,
                    customerName: customer.name,
                    customerEmail: customer.email,
                    customerPhone: shipping.phone,
                }));
            }
            await Promise.allSettled(notifications);
        }
        return res.status(201).json({ message: "Order confirmed.", order: receipt });
    } catch (error) {
        if (error.code === 11000 || error.status === 409) {
            const existing = await Order.findOne(identity).select('+checkoutFingerprint').catch(() => null);
            if (existing) return replay(existing);
        }
        if (error.status === 409) {
            return res.status(409).json({ message: 'One or more products no longer have enough stock.' });
        }
        console.error("Order creation failed:", error.name);
        return res.status(500).json({ message: "Error confirming order." });
    }
});

export default router;
