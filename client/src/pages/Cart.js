// src/components/Cart.js
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { useCart } from '../context/cartcontext';
import { Helmet } from 'react-helmet';
import axios from 'axios';
import './Cart.css';

const Cart = () => {
  const [auth] = useAuth();
  const { cartItems, removeFromCart, clearCart, increaseQuantity, decreaseQuantity } = useCart();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const [zone, setZone] = useState('dhaka');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const fee = zone === 'dhaka' ? 60 : 120;

  const totalPrice = cartItems.reduce((acc, item) => {
    const itemPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, '')) : item.price;
    return acc + (itemPrice || 0) * item.quantity;
  }, 0);

  const handleConfirmOrder = async event => {
    event.preventDefault();
    if (submitting.current || !cartItems.length) return;
    if (!auth.user || !auth.token?.accestoken) {
      navigate('/login', { state: { from: '/cart' } });
      return;
    }

    submitting.current = true;
    setPending(true);
    setCheckoutError('');
    const items = cartItems.map(item => ({
      productId: item._id,
      quantity: item.quantity,
    }));

    const checkoutStorageKey = `ecom.pendingCheckout.${auth.user._id || auth.user.email}`;
    const checkoutKey = sessionStorage.getItem(checkoutStorageKey) || crypto.randomUUID();
    sessionStorage.setItem(checkoutStorageKey, checkoutKey);
    try {
      await axios.post(
        `${process.env.REACT_APP_API || ''}/api/v1/auth/confirm-order`,
        { order: { items }, checkoutKey, paymentMethod: 'cod', delivery: { zone, address, phone } },
        { headers: { Authorization: `Bearer ${auth.token.accestoken}` } },
      );
      sessionStorage.removeItem(checkoutStorageKey);
      clearCart();
      navigate('/orders');
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/login', { state: { from: '/cart' } });
        return;
      }
      if ([400, 409].includes(error.response?.status)) sessionStorage.removeItem(checkoutStorageKey);
      setCheckoutError(error.response?.data?.message ||
        'Could not verify checkout. Check My Orders before trying again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  return (
    <div className="cart-container">
      <Helmet>
        <title>My Cart</title>
        <meta name="description" content="Review your cart and confirm your order. Make sure to log in to place an order." />
      </Helmet>
      <h2>Your Cart</h2>
      {cartItems.length > 0 ? (
        <div className="cart-grid">
          {cartItems.map((item) => (
            <div key={item._id} className="cart-item">
              <img src={item.image} alt={item.name} className="cart-item-image" />
              <div className="cart-item-details">
                <h3>{item.name}</h3>
                <p>Price: ৳{item.price}</p>
                <div className="quantity-controls">
                  <button className="quantity-button" disabled={pending} onClick={() => decreaseQuantity(item._id)}>-</button>
                  <span>{item.quantity}</span>
                  <button className="quantity-button" disabled={pending || item.quantity >= Math.min(99, item.stock ?? 99)} onClick={() => increaseQuantity(item._id)}>+</button>
                </div>
                <button className="remove-button" disabled={pending} onClick={() => removeFromCart(item._id)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty-cart-message">Your cart is empty.</p>
      )}
      {cartItems.length > 0 && (
        <form className="cart-total" onSubmit={handleConfirmOrder}>
          <fieldset disabled={pending}>
            <legend>Delivery details</legend>
            <label className="d-block">Delivery area
              <select className="form-select" value={zone} onChange={event => setZone(event.target.value)}>
                <option value="dhaka">Dhaka city · ৳60</option>
                <option value="nationwide">Outside Dhaka city · ৳120</option>
              </select>
            </label>
            <label className="d-block">Delivery address
              <textarea className="form-control" required minLength={10} maxLength={300} value={address}
                placeholder="House, road, area, district"
                onChange={event => setAddress(event.target.value)} />
            </label>
            <label className="d-block">Mobile number
              <input className="form-control" required type="tel" pattern="01[3-9][0-9]{8}"
                value={phone} onChange={event => setPhone(event.target.value)} />
            </label>
          </fieldset>
          <p>Cash on delivery.</p>
          <p>Delivery fee: ৳{fee}</p>
          <h3>Total Price: ৳{(totalPrice + fee).toFixed(2)}</h3>
          <button className="confirm-order-button" disabled={pending} type="submit">
            {pending ? 'Placing order…' : 'Confirm Order'}
          </button>
          {checkoutError && <p role="alert">{checkoutError}</p>}
        </form>
      )}
    </div>
  );
};

export default Cart;