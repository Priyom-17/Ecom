// server.js
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Order from './models/orderModel.js';
import mongoose from 'mongoose';
import express from 'express';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import seedPreviewCatalog from './config/seedPreviewCatalog.js';
import adminRoutes from './routes/adminRoute.js';
import authRoutes from './routes/authRoute.js';
import cors from 'cors';
import displayData from './routes/displayData.js';
import User from './models/userModel.js';

dotenv.config();
if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
  throw new Error('JWT_SECRET must be at least 32 bytes.');
}
await connectDB();
await Promise.all([Order.init(), User.init()]);
await seedPreviewCatalog();
const app = express();
app.disable('x-powered-by');
app.set('query parser', 'simple');
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  next();
});
if (process.env.CLIENT_ORIGIN) app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '32kb', inflate: false }));
// Routes
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', displayData); 
// Base route
app.get('/api/health', async (req, res) => {
  try {
    await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 3000 });
    res.json({ ready: true, revision: process.env.RENDER_GIT_COMMIT || null });
  } catch {
    res.status(503).json({ ready: false });
  }
});
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

app.use((error, req, res, next) => {
  console.error('Request failed:', error.name);
  res.status([400, 413].includes(error.status) ? error.status : 500).json({ message: 'Request could not be completed.' });
});

const storefront = fileURLToPath(new URL('../client/build/', import.meta.url));
const index = fileURLToPath(new URL('../client/build/index.html', import.meta.url));
if (existsSync(index)) {
  app.use(express.static(storefront));
  app.get('/{*path}', (req, res) => res.sendFile(index));
}
// Start the server
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Server Running on port ${PORT}`);
});
