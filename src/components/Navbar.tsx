import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { ShoppingBag, LogOut, User as UserIcon, Shield } from 'lucide-react';

export default function Navbar() {
  const { currentUser, userData, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <nav className="border-b border-slate-200 bg-white sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-xl">
              <ShoppingBag className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900">Lootmax</span>
          </Link>
          
          <div className="flex items-center gap-4">
            {currentUser ? (
              <>
                <div className="hidden md:flex items-center gap-4">
                  {(userData?.role === 'admin' || currentUser.email === 'azxits247@gmail.com') && (
                    <Link to="/admin" className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-blue-600 bg-slate-50 px-3 py-2 rounded-lg">
                      <Shield className="w-4 h-4" /> Admin
                    </Link>
                  )}
                  <Link to="/dashboard" className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-blue-600">
                    <UserIcon className="w-4 h-4" /> Painel
                  </Link>
                </div>
                <button 
                  onClick={handleSignOut}
                  className="text-sm font-semibold text-slate-500 hover:text-red-600 flex items-center gap-1 bg-slate-50 px-3 py-2 rounded-lg"
                >
                  <LogOut className="w-4 h-4 md:hidden" /> 
                  <span className="hidden md:inline">Sair</span>
                </button>
              </>
            ) : (
              <Link 
                to="/login"
                className="hidden md:flex bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-xl font-semibold transition-colors"
              >
                Entrar
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
