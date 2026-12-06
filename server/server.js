// server.js
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Order from './models/orderModel.js';
import mongoose from 'mongoose';
import express from 'express';
import dotenv from 'dotenv';
import morgan from 'morgan';
import connectDB from './config/db.js';
import seedPreviewCatalog from './config/seedPreviewCatalog.js';
import adminRoutes from './routes/adminRoute.js';
import authRoutes from './routes/authRoute.js';
import cors from 'cors';
import displayData from './routes/displayData.js';
dotenv.config();
await connectDB();
await Order.createIndexes();
await seedPreviewCatalog();
const app = express();
if (process.env.CLIENT_ORIGIN) app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
app.use(express.json());
app.use(morgan('dev'));
// Routes
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', displayData); 
// Base route
app.get('/api/health', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

app.use((error, req, res, next) => {
  console.error('Request failed:', error.name);
  res.status(error.status === 400 ? 400 : 500).json({ message: 'Request could not be completed.' });
});

const storefront = fileURLToPath(new URL('../client/build/', import.meta.url));
const index = fileURLToPath(new URL('../client/build/index.html', import.meta.url));
if (existsSync(index)) {
  app.use(express.static(storefront));
  app.get('*', (req, res) => res.sendFile(index));
}
// Start the server
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Server Running on port ${PORT}`);
});
