// src/context/auth.js
import { createContext, useContext, useState, useEffect } from 'react';

import { isTokenExpired } from '../utils/auth';

const emptyAuth = { user: null, token: { accestoken: '' } };
const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);
export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('auth'));
      return isTokenExpired(saved?.token?.accestoken) ? emptyAuth : saved;
    } catch {
      return emptyAuth;
    }
  });

  useEffect(() => {
    localStorage.setItem('auth', JSON.stringify(auth));
    const token = auth.token?.accestoken;
    if (!token) return;
    function checkSession() {
      if (isTokenExpired(token)) setAuth(emptyAuth);
    }
    const interval = setInterval(checkSession, 15000);
    window.addEventListener('focus', checkSession);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkSession);
    };
  }, [auth]);

  return (
    <AuthContext.Provider value={[auth, setAuth]}>
      {children}
    </AuthContext.Provider>
  );
};

