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

export default function Homepage({ filteredProducts, catalogStatus }) {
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
        {catalogStatus === 'ready' && filteredProducts.length === 0 && <p>No matching products.</p>}
        <div className="storefront-grid">
          {filteredProducts.map(product => (
            <article className="storefront-card" key={product._id}>
              <ProductImage product={product} />
              <div className="storefront-details">
                <h2><button type="button" onClick={() => setSelected(product)}>{product.name}</button></h2>
                <p>{product.description}</p>
                <strong>{formatPrice(product.price)}</strong>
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
