import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuth } from '../context/auth';
import axios from 'axios';
import './Orders.css';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [auth] = useAuth();
  const token = auth.token?.accestoken;
  const [loadedToken, setLoadedToken] = useState(null);
  const [notice, setNotice] = useState("");
  const [cancelling, setCancelling] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setLoadedToken(null);
    setFailed(false);
    axios.get(`${process.env.REACT_APP_API || ''}/api/v1/auth/orders`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setOrders(data);
      setLoadedToken(token);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setFailed(true);
      setLoadedToken(token);
    });
    return () => controller.abort();
  }, [token]);

  async function cancel(id) {
    if (!window.confirm('Cancel this order?')) return;
    setCancelling(id);
    setNotice('');
    try {
      await axios.post(`${process.env.REACT_APP_API || ''}/api/v1/auth/orders/${id}/cancel`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(current => current.map(order => order._id === id ? { ...order, status: 'cancelled' } : order));
    } catch (error) {
      setNotice(error.response?.data?.message || 'Cancellation could not be confirmed. Refresh your orders.');
    } finally {
      setCancelling(null);
    }
  }

  return (
    <Layout title="My Orders">
      <div className="orders-container">
        <h2 className="orders-title">My Orders</h2>
        {token && <Link to="/profile">My profile</Link>}
        {notice && <p role="alert">{notice}</p>}
        {!token ? (
          <p><Link to="/login">Sign in</Link> to see your orders.</p>
        ) : loadedToken !== token ? (
          <p role="status">Loading your orders…</p>
        ) : failed ? (
          <p role="alert">Orders couldn’t load. Refresh the page or sign in again.</p>
        ) : orders.length === 0 ? (
          <p className="orders-empty">You have no orders.</p>
        ) : (
          <div className="orders-list">
            {orders.map((order) => (
              <div key={order._id} className="order-card">
                <h3 className="order-id">Order ID: {order._id}</h3>
                <p className="order-date">Ordered on: {new Date(order.createdAt).toLocaleString()}</p>
                <h4 className="order-total">Total: ৳{order.total.toFixed(2)}</h4>
                {order.trackingNumber && <p>Tracking number: {order.trackingNumber}</p>}
                <p>Order status: {order.status || "pending"}</p>
                {order.delivery?.address && <p>Delivery: {order.delivery.address} · ৳{order.delivery.fee}</p>}
                {['pending', 'processing'].includes(order.status || 'pending') && (
                  <button type="button" className="btn btn-outline-danger" disabled={Boolean(cancelling)}
                    onClick={() => cancel(order._id)}>Cancel order</button>
                )}
                <div className="order-items">
                  {order.items.map((item, index) => (
                    <div key={index} className="order-item">
                      <img
                        src={item.productImage || item.productId?.image} // Access image from productId
                        alt={item.productName || item.productId?.name || "Product"} // Access name from productId
                        className="order-item-image"
                      />
                      <div className="order-item-details">
                        <h4 className="order-item-name">{item.productName || item.productId?.name || "Product"}</h4>
                        <p className="order-item-price">৳{item.price}</p>
                        <p className="order-item-quantity">Quantity: {item.quantity}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Orders;