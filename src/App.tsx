/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import Home from './pages/Home';
import Login from './pages/Login';
import StorePage from './pages/StorePage';
import Dashboard from './pages/Dashboard';
import ProductPage from './pages/ProductPage';
import Checkout from './pages/Checkout';
import OrderChat from './pages/OrderChat';
import SupportWidget from './components/SupportWidget';
import AdminPanel from './pages/AdminPanel';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { AlertTriangle } from 'lucide-react';

const MaintenanceBanner = () => {
  const [message, setMessage] = useState('');
  const [active, setActive] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'system', 'maintenance'), (docSnap) => {
      if (docSnap.exists()) {
        setMessage(docSnap.data().message || '');
        setActive(docSnap.data().active || false);
      } else {
        setActive(false);
      }
    });
    return () => unsub();
  }, []);

  if (!active || !message) return null;

  return (
    <div className="bg-orange-500 text-white px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 shadow-md z-50 relative">
      <AlertTriangle className="w-5 h-5" />
      <span>{message}</span>
    </div>
  );
};

const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { currentUser, userData, loading } = useAuth();
  if (loading) return <div className="flex-1 flex items-center justify-center">Carregando...</div>;
  if (!currentUser) return <Navigate to="/login" />;
  if (requireAdmin && userData?.role !== 'admin' && currentUser.email !== 'azxits247@gmail.com') return <Navigate to="/" />;
  return <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-16 md:pb-0">
          <MaintenanceBanner />
          <Navbar />
          <main className="flex-1 flex flex-col w-full mx-auto">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/store/:storeId" element={<StorePage />} />
              <Route path="/product/:productId" element={<ProductPage />} />
              <Route path="/checkout/:productId" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/order/:orderId/chat" element={<ProtectedRoute><OrderChat /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute requireAdmin><AdminPanel /></ProtectedRoute>} />
            </Routes>
          </main>
          <SupportWidget />
          <BottomNav />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
