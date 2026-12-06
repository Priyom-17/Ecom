import React, { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import DevicesOutlined from '@mui/icons-material/DevicesOutlined';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useCart } from '../context/cartcontext';
import './Storefront.css';

function ProductImage({ product }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="storefront-image">
      {product.image && !failed
        ? <img src={product.image} alt={product.name} loading="lazy" onError={() => setFailed(true)} />
        : <DevicesOutlined aria-hidden="true" />}
    </div>
  );
}

const formatPrice = price => `৳${Number(price).toLocaleString('en-BD')}`;

export default function Homepage({ filteredProducts, catalogStatus, categories }) {
  const [sort, setSort] = useState('featured');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [priceLimit, setPriceLimit] = useState('');
  const [category, setCategory] = useState('');
  const products = filteredProducts.filter(product =>
    (!category || (product.category || 'Uncategorized') === category) &&
    (!availableOnly || product.stock !== 0) &&
    (priceLimit === '' || product.price <= Number(priceLimit)));
  function resetFilters() {
    setCategory('');
    setAvailableOnly(false);
    setPriceLimit('');
    setSort('featured');
  }
  if (sort === 'low') products.sort((a, b) => a.price - b.price);
  if (sort === 'high') products.sort((a, b) => b.price - a.price);
  if (sort === 'name') products.sort((a, b) => a.name.localeCompare(b.name));
  const [selected, setSelected] = useState(null);
  const { cartItems, addToCart } = useCart();
  const inCart = product => cartItems.some(item => item._id === product._id);

  function purchaseAction(product) {
    if (product.stock === 0) return <Button disabled>Out of stock</Button>;
    return inCart(product)
      ? <Button component={Link} to="/cart" variant="outlined">View cart</Button>
      : <Button variant="contained" onClick={() => addToCart(product)}>Add to cart</Button>;
  }

  return (
    <Layout title="Shop TechMania">
      <section className="storefront">
        <div className="storefront-intro">
          <h1>Shop TechMania</h1>
          <p>Browse computer accessories, networking, audio and storage.</p>
        </div>
        {catalogStatus === 'loading' && <p role="status">Loading products…</p>}
        {catalogStatus === 'error' && <p role="alert">The catalog couldn’t load. Refresh to try again.</p>}
        {catalogStatus === 'ready' && products.length === 0 && <p>No matching products.</p>}
        {catalogStatus === 'ready' && filteredProducts.length > 0 && (
          <div className="storefront-intro bg-white text-dark py-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <label>Category
              <select className="form-select" value={category} onChange={event => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
            <span>{products.length} {products.length === 1 ? 'product' : 'products'}</span>
            <label><input type="checkbox" checked={availableOnly} onChange={event => setAvailableOnly(event.target.checked)} /> Hide sold-out products</label>
            <label className="d-flex align-items-center gap-2">
              Max price (৳)
              <input className="form-control w-auto" type="number" min="0" value={priceLimit}
                onChange={event => setPriceLimit(event.target.value)} />
            </label>
            {(category || availableOnly || priceLimit !== '' || sort !== 'featured') &&
              <button className="btn btn-outline-secondary" type="button" onClick={resetFilters}>Reset filters</button>}
            <label className="d-flex align-items-center gap-2">
              Sort by
              <select className="form-select w-auto" value={sort} onChange={event => setSort(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>
        )}
        <div className="storefront-grid">
          {products.map(product => (
            <article className="storefront-card" key={product._id}>
              <ProductImage product={product} />
              <div className="storefront-details">
                <h2><button type="button" onClick={() => setSelected(product)}>{product.name}</button></h2>
                <p>{product.description}</p>
                <strong>{formatPrice(product.price)}</strong>
                {product.stock > 0 && <small>{product.stock} in stock</small>}
                {purchaseAction(product)}
              </div>
            </article>
          ))}
        </div>
      </section>
      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="xs">
        {selected && <>
          <DialogTitle>{selected.name}</DialogTitle>
          <DialogContent>
            <ProductImage key={selected._id} product={selected} />
            <p>{selected.description}</p>
            <strong>{formatPrice(selected.price)}</strong>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelected(null)}>Close</Button>
            {purchaseAction(selected)}
          </DialogActions>
        </>}
      </Dialog>
    </Layout>
  );
}
