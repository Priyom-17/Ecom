import { comparePassword, hashPassword } from '../helpers/authHelper.js';
import User from '../models/userModel.js';
import JWT from 'jsonwebtoken';

function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

export async function registerController(req, res, next) {
  const { name, password, phone, address = '' } = req.body || {};
  const email = normalizeEmail(req.body?.email);
  if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 ||
      typeof phone !== 'string' || !/^01[3-9][0-9]{8}$/.test(phone) ||
      typeof address !== 'string' || address.length > 300) {
    return res.status(400).json({ success: false, message: 'Enter a valid name, email, Bangladesh mobile number, and an 8-character or longer password (up to 72 bytes).' });
  }
  try {
    const existing = await User.exists({ email }).collation({ locale: 'en', strength: 2 });
    if (existing) return res.status(409).json({ success: false, message: 'An account already uses this email.' });
    await User.create({ name: name.trim(), email, phone, address: address.trim(), password: await hashPassword(password) });
    res.status(201).json({ success: true, message: 'Account created. Sign in to continue.' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'An account already uses this email.' });
    next(error);
  }
}

export async function loginController(req, res, next) {
  const { password } = req.body || {};
  const email = normalizeEmail(req.body?.email);
  const invalid = () => res.status(401).json({ success: false, message: 'Invalid email or password.' });
  if (!email || email.length > 254 || typeof password !== 'string' || Buffer.byteLength(password) > 72) return invalid();
  try {
    const user = await User.findOne({ email }) ??
      await User.findOne({ email }).collation({ locale: 'en', strength: 2 });
    if (!user || !await comparePassword(password, user.password)) return invalid();
    const accestoken = JWT.sign({ _id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.json({
      success: true, message: 'Signed in.',
      user: { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role },
      accestoken,
    });
  } catch (error) {
    next(error);
  }
}

export const testController = (req, res) => res.send('protected Route');
