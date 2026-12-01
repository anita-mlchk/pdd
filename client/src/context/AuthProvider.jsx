import { useState } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { AuthContext } from './AuthContext';

export default function AuthProvider({ children }) {

  const [user, setUser] = useLocalStorage('user', null);
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  const login = (data) => {
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  const value = { user, token, isAdmin: user?.role === 'admin', login, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}