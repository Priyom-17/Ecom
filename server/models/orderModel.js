import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'user',
      required: true,
    },
    items: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        productName: String,
        productImage: String,
        stockReserved: Boolean,
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
      },
    ],
    status: { type: String, enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'], default: 'pending' },
    trackingNumber: String,
    checkoutKey: String,
    checkoutFingerprint: { type: String, select: false },
    paymentMethod: { type: String, enum: ['cod'], default: 'cod' },
    delivery: {
      zone: String,
      address: String,
      phone: String,
      fee: Number,
    },
    total: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, checkoutKey: 1 }, {
  unique: true,
  partialFilterExpression: { checkoutKey: { $type: 'string' } },
});

export default mongoose.model('order', orderSchema);