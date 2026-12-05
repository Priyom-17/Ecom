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

  const totalPrice = cartItems.reduce((acc, item) => {
    const itemPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, '')) : item.price;
    return acc + (itemPrice || 0) * item.quantity;
  }, 0);

  const handleConfirmOrder = async () => {
    if (submitting.current || !cartItems.length) return;
    if (!auth.user || !auth.token?.accestoken) {
      navigate('/login');
      return;
    }

    submitting.current = true;
    setPending(true);
    setCheckoutError('');
    const items = cartItems.map(item => ({
      productId: item._id,
      quantity: item.quantity,
    }));

    try {
      await axios.post(
        `${process.env.REACT_APP_API || ''}/api/v1/auth/confirm-order`,
        { order: { items } },
        { headers: { Authorization: `Bearer ${auth.token.accestoken}` } },
      );
      clearCart();
      navigate('/orders');
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/login');
        return;
      }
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
                  <button className="quantity-button" disabled={pending || item.quantity >= 99} onClick={() => increaseQuantity(item._id)}>+</button>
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
        <div className="cart-total">
          <h3>Total Price: ৳{totalPrice.toFixed(2)}</h3>
          <button className="confirm-order-button" disabled={pending} onClick={handleConfirmOrder}>
            {pending ? 'Placing order…' : 'Confirm Order'}
          </button>
          {checkoutError && <p role="alert">{checkoutError}</p>}
        </div>
      )}
    </div>
  );
};

export default Cart;