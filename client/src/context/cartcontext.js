// src/context/CartContext.js
import React, { createContext, useContext, useState, useEffect } from "react";

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState(() => {
        try {
            const items = JSON.parse(localStorage.getItem('cartItems'));
            return Array.isArray(items) ? items.filter(item =>
                typeof item?._id === 'string' && Number.isInteger(item.quantity) &&
                item.quantity >= 1 && item.quantity <= 99) : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        localStorage.setItem("cartItems", JSON.stringify(cartItems));
    }, [cartItems]);

    const addToCart = (product) => {
        if (product.stock === 0) return;
        setCartItems(items => items.some(item => item._id === product._id)
            ? items.map(item => item._id === product._id
                ? { ...product, quantity: Math.min(item.quantity + 1, product.stock ?? 99, 99) }
                : item)
            : [...items, { ...product, quantity: 1 }]);
    };

    const removeFromCart = (productId) => {
        setCartItems((prevItems) =>
            prevItems.filter((item) => item._id !== productId)
        );
    };

    const clearCart = () => {
        setCartItems([]);
    };

    const increaseQuantity = (productId) => {
        setCartItems(items => items.map(item =>
            item._id === productId && item.quantity < Math.min(item.stock ?? 99, 99)
                ? { ...item, quantity: item.quantity + 1 } : item));
    };

    const decreaseQuantity = (productId) => {
        setCartItems(items => items.map(item =>
            item._id === productId && item.quantity > 1
                ? { ...item, quantity: item.quantity - 1 } : item));
    };

    return (
        <CartContext.Provider
            value={{
                cartItems,
                addToCart,
                removeFromCart,
                clearCart,
                increaseQuantity,
                decreaseQuantity,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};
