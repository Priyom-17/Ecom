// src/App.js

import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Homepage from './pages/Homepage';
import About from './pages/About';
import Contact from './pages/Contact';
import Policy from './pages/Policy';
import Pagenotfound from './pages/Pagenotfound';
import Register from './pages/Auth/Register';
import Login from './pages/Auth/Login';
import ManageStore from './pages/user/ManageStore';
import Profile from './pages/user/Profile';
import Dashboard from './pages/user/Dashboard';
import Header from './components/Layout/Header';
import Cart from './pages/Cart';
import Orders from './pages/Orders'; // New Orders page to show confirmed orders
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axios from 'axios';

function App() {
  const [products, setProducts] = useState([]);
  const [catalogStatus, setCatalogStatus] = useState('loading'); // All products fetched from the backend
  const [searchTerm, setSearchTerm] = useState(''); // State for search term

  // Fetch products from the backend
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await axios.get(`${process.env.REACT_APP_API || ''}/api/v1/products/productData`);
        setProducts(response.data);
        setCatalogStatus('ready');
      } catch (error) {
        setCatalogStatus('error');
      }
    };

    fetchProducts();
  }, []);

  const query = searchTerm.trim().toLowerCase();
  const filteredProducts = products.filter(product =>
    [product.name, product.description, product.category].some(field => field?.toLowerCase().includes(query)));
  const categories = [...new Set(products.map(product => product.category || 'Uncategorized'))].sort();

  return (
    <>
      <Header onSearch={setSearchTerm} />
      <Routes>
        <Route
          path="/"
          element={<Homepage categories={categories} filteredProducts={filteredProducts} catalogStatus={catalogStatus} />} /> {/* Pass filtered products */}
        <Route
          path="/dashboard"
          element={<Dashboard /> }
        />
        <Route path="/profile" element={<Profile />} />
        <Route path="/manage" element={<ManageStore />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/policy" element={<Policy />} />
        <Route path="/cart" element={<Cart />} /> {/* Pass the confirm order function */}
        <Route path="/orders" element={<Orders />} /> {/* Route for Orders */}
        <Route path="*" element={<Pagenotfound />} />
      </Routes>
      <ToastContainer />
    </>
  );
}

export default App;
