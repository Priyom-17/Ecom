// models/Product.js
import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description:{type:String,required:true},
    price: { type: Number, required: true },
    image: { type: String },
    stock: { type: Number, min: 0 },
    archived: { type: Boolean, default: false },
});

const Product = mongoose.model('Product', productSchema);
export default Product;