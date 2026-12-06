import JWT from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/userModel.js';

export function requireSignIn(req, res, next) {
  const match = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') || '');
  try {
    const claims = match && JWT.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (claims && mongoose.isObjectIdOrHexString(claims._id)) {
      req.user = claims;
      return next();
    }
  } catch {
    // Invalid and expired tokens receive the same response.
  }
  res.status(401).json({ success: false, message: 'Sign in to continue.' });
}

export async function isAdmin(req, res, next) {
  try {
    if (await User.exists({ _id: req.user._id, role: 1 })) return next();
    res.status(403).json({ success: false, message: 'Administrator access is required.' });
  } catch (error) {
    next(error);
  }
}
