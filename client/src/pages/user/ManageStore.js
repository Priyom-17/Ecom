import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/auth';

const api = `${process.env.REACT_APP_API || ''}/api/v1`;
const blank = { name: '', description: '', price: '', image: '', category: '', stock: '' };
const nextStatus = { pending: 'processing', processing: 'shipped', shipped: 'delivered' };

export default function ManageStore() {
  const [auth] = useAuth();
  const token = auth.token?.accestoken;
  const [orders, setOrders] = useState([]);
  const [tracking, setTracking] = useState({});
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('');
  const [products, setProducts] = useState([]);
  const [product, setProduct] = useState(blank);
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const headers = { Authorization: `Bearer ${token}` };
    const [orderResponse, productResponse] = await Promise.all([
      axios.get(`${api}/admin/orders`, { headers }),
      axios.get(`${api}/admin/products`, { headers }),
    ]);
    setOrders(orderResponse.data);
    setProducts(productResponse.data);
    setAuthorized(true);
  }, [token]);

  useEffect(() => {
    setAuthorized(false);
    if (!token) return;
    load().catch(() => setMessage('Sign in with an administrator account to manage the store.'));
  }, [load, token]);

  async function update(method, path, data) {
    setBusy(true);
    setMessage('');
    try {
      await axios({ method, url: `${api}/admin/${path}`, data,
        headers: { Authorization: `Bearer ${token}` } });
      await load();
      setMessage('Saved.');
      return true;
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not refresh the store. Reload before retrying.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const query = orderSearch.trim().toLowerCase();
  const matchingOrders = orders.filter(order =>
    (!orderStatus || (order.status || 'pending') === orderStatus) &&
    [order._id, order.userId?.name, order.userId?.email, order.delivery?.phone]
      .some(value => value?.toLowerCase().includes(query)));

  if (!token) return <main className="container py-4 px-3 px-md-4 my-3 rounded bg-light text-dark"><a href="/login">Sign in to manage the store</a></main>;
  return (
    <main className="container py-4 px-3 px-md-4 my-3 rounded bg-light text-dark">
      <h1>Manage store</h1>
      {message && <p role="status">{message}</p>}
      {authorized && <>
        <h2 className="text-dark text-start mt-4">Products</h2>
        <form className="mb-4" onSubmit={async event => {
          event.preventDefault();
          const requestedStock = product.stock === '' || product.stock == null ? undefined : Number(product.stock);
          const stock = requestedStock === product.originalStock ? undefined : requestedStock;
          const saved = await update(product._id ? 'put' : 'post',
            product._id ? `products/${product._id}` : 'products',
            { ...product, price: Number(product.price), stock, expectedStock: product.originalStock });
          if (saved) setProduct(blank);
        }}>
          <fieldset disabled={busy}>
            <legend>{product._id ? 'Edit product' : 'Add product'}</legend>
            <label className="d-block">Name<input className="form-control" required maxLength={120} value={product.name}
              onChange={event => setProduct({ ...product, name: event.target.value })} /></label>
            <label className="d-block">Description<textarea className="form-control" required maxLength={2000} value={product.description}
              onChange={event => setProduct({ ...product, description: event.target.value })} /></label>
            <label className="d-block">Price (৳)<input className="form-control" required type="number" min="0" max="10000000" step="0.01" value={product.price}
              onChange={event => setProduct({ ...product, price: event.target.value })} /></label>
            <label className="d-block">Category
              <input className="form-control" maxLength={80} value={product.category || ''}
                onChange={event => setProduct({ ...product, category: event.target.value })} />
            </label>
            <label className="d-block">Stock quantity
              <input className="form-control" type="number" min="0" step="1" value={product.stock ?? ''}
                onChange={event => setProduct({ ...product, stock: event.target.value })} />
            </label>
            <label className="d-block">Image URL<input className="form-control" type="url" value={product.image || ''}
              onChange={event => setProduct({ ...product, image: event.target.value })} /></label>
            <button className="btn btn-primary mt-2">Save product</button>
            {product._id && <button type="button" className="btn btn-link" onClick={() => setProduct(blank)}>Cancel edit</button>}
          </fieldset>
        </form>
        <ul>{products.map(item => <li key={item._id}>{item.name} · ৳{item.price} · {item.stock == null ? "Stock untracked" : `${item.stock} in stock`}{' '}
          <button type="button" className="btn btn-link" disabled={busy} onClick={() => setProduct({ ...item, originalStock: item.stock ?? null })}>Edit</button>
          <button type="button" className="btn btn-link" disabled={busy}
            onClick={() => update('patch', `products/${item._id}`, { archived: !item.archived })}>
            {item.archived ? 'Restore' : 'Archive'}
          </button>
          {item.archived && <span>Archived</span>}
        </li>)}</ul>
        <h2 className="text-dark text-start mt-4">Recent orders</h2>
        <div className="d-flex flex-wrap gap-3 mb-3">
          <label>Search by order ID, name, email or phone
            <input className="form-control" type="search" value={orderSearch}
              onChange={event => setOrderSearch(event.target.value)} />
          </label>
          <label>Status
            <select className="form-select" value={orderStatus} onChange={event => setOrderStatus(event.target.value)}>
              <option value="">All statuses</option>
              {['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map(status =>
                <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
        </div>
        {matchingOrders.length === 0 && <p>No matching orders.</p>}
        {matchingOrders.map(order => {
          const status = order.status || 'pending';
          return <article key={order._id} className="border rounded p-3 mb-3">
            <h3 className="h5">Order {order._id}</h3>
            <p>{order.userId?.name} · {order.userId?.email} · {order.userId?.phone}</p>
            {(order.delivery?.address || order.userId?.address) && (
              <p>{order.delivery?.address || order.userId.address}
                {order.delivery?.phone && <> · {order.delivery.phone}</>}
              </p>
            )}
            <ul>{order.items.map(item => <li key={item._id}>{item.productName || item.productId?.name || 'Product'} × {item.quantity}</li>)}</ul>
            <p>৳{order.total} · {status}</p>
            {['pending', 'processing'].includes(status) && (
              <button type="button" disabled={busy} className="btn btn-outline-danger me-2"
                onClick={() => {
                  if (window.confirm('Cancel this order?')) update('post', `orders/${order._id}/cancel`);
                }}>Cancel order</button>
            )}
            {order.trackingNumber && <p>Tracking number: {order.trackingNumber}</p>}
            {status === 'processing' && (
              <label className="d-block mb-2">Tracking number (optional)
                <input className="form-control" maxLength={80} value={tracking[order._id] || ''}
                  onChange={event => setTracking({ ...tracking, [order._id]: event.target.value })} />
              </label>
            )}
            {nextStatus[status] && <button type="button" disabled={busy} className="btn btn-outline-primary"
              onClick={() => update('patch', `orders/${order._id}`, { status: nextStatus[status], trackingNumber: status === 'processing' ? tracking[order._id]?.trim() || undefined : undefined })}>
              Mark as {nextStatus[status]}
            </button>}
          </article>;
        })}
      </>}
    </main>
  );
}
