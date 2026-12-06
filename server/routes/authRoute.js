import express from "express";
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

router.post("/register", registerController);

router.post("/login", loginController);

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
    if (typeof checkoutKey !== 'string' || !/^[a-f0-9-]{36}$/.test(checkoutKey) ||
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
    const identity = { userId: req.user._id, checkoutKey };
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

    try {
        const existing = await Order.findOne(identity);
        if (existing) return res.json({ message: 'Order already confirmed.', order: existing });

        const [customer, products] = await Promise.all([
            User.findById(req.user._id).select("name email phone"),
            Product.find({ _id: { $in: [...quantities.keys()] }, archived: { $ne: true } }).select("name image price"),
        ]);
        if (!customer) {
            return res.status(401).json({ message: "Please sign in again." });
        }
        if (products.length !== quantities.size ||
            products.some(({ price }) => !Number.isFinite(price) || price < 0)) {
            return res.status(409).json({ message: "Some items are unavailable. Refresh your cart." });
        }

        const items = products.map(product => ({
            productId: product._id,
            quantity: quantities.get(String(product._id)),
            price: Math.round(product.price * 100) / 100,
        }));
        const total = items.reduce((sum, item) =>
            sum + Math.round(item.price * 100) * item.quantity, 0) / 100 + shipping.fee;
        const order = await mongoose.connection.transaction(async session => {
            for (const item of items) {
                const product = await Product.findOneAndUpdate(
                    { _id: item.productId, archived: { $ne: true }, stock: { $gte: item.quantity } },
                    { $inc: { stock: -item.quantity } }, { session },
                );
                item.stockReserved = Boolean(product);
                if (!product) {
                    const untracked = await Product.exists({
                        _id: item.productId, archived: { $ne: true }, stock: { $exists: false },
                    }).session(session);
                    if (!untracked) throw Object.assign(new Error('Unavailable stock'), { status: 409 });
                }
            }
            const [saved] = await Order.create(
                [{ ...identity, items, total, delivery: shipping, paymentMethod }], { session },
            );
            return saved;
        });
        const productById = new Map(products.map(product => [String(product._id), product]));
        const receipt = {
            ...order.toObject(),
            items: items.map(item => ({
                ...item,
                productId: productById.get(String(item.productId)),
            })),
        };

        if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
            const notifications = [sendOrderConfirmationEmail(receipt, customer.email)];
            if (process.env.ADMIN_EMAIL) {
                notifications.push(sendOrderNotificationEmail({
                    ...receipt,
                    customerName: customer.name,
                    customerEmail: customer.email,
                    customerPhone: customer.phone,
                }));
            }
            await Promise.allSettled(notifications);
        }
        return res.status(201).json({ message: "Order confirmed.", order: receipt });
    } catch (error) {
        if (error.code === 11000 || error.status === 409) {
            const existing = await Order.findOne(identity).catch(() => null);
            if (existing) return res.json({ message: 'Order already confirmed.', order: existing });
        }
        if (error.status === 409) {
            return res.status(409).json({ message: 'One or more products no longer have enough stock.' });
        }
        console.error("Order creation failed:", error.name);
        return res.status(500).json({ message: "Error confirming order." });
    }
});

export default router;
