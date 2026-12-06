import mongoose from 'mongoose';
import Order from '../models/orderModel.js';
import Product from '../models/Product.js';

export default function cancelOrder(identity) {
  return mongoose.connection.transaction(async session => {
      const cancelled = await Order.findOneAndUpdate({
        ...identity,
        $or: [{ status: { $in: ['pending', 'processing'] } }, { status: { $exists: false } }],
      }, { status: 'cancelled' }, { new: true, session });
      if (!cancelled) return null;
      for (const item of cancelled.items.filter(item => item.stockReserved)) {
        await Product.updateOne({ _id: item.productId, stock: { $type: 'number' } },
          { $inc: { stock: item.quantity } }, { session });
      }
      return cancelled;
    });
}
