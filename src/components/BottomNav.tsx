import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { Home, User as UserIcon, Shield, LogIn } from 'lucide-react';

export default function BottomNav() {
  const { currentUser, userData } = useAuth();
  const location = useLocation();

  const navItems = [
    { name: 'Início', path: '/', icon: Home },
    ...(currentUser 
      ? [{ name: 'Painel', path: '/dashboard', icon: UserIcon }]
      : [{ name: 'Entrar', path: '/login', icon: LogIn }]),
    ...(userData?.role === 'admin' || currentUser?.email === 'azxits247@gmail.com'
      ? [{ name: 'Admin', path: '/admin', icon: Shield }]
      : [])
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 pb-safe z-40">
      <div className="flex justify-around items-center h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link 
              key={item.path} 
              to={item.path}
              className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'}`}
            >
              <Icon className={`w-6 h-6 ${isActive ? 'fill-blue-50' : ''}`} />
              <span className="text-[10px] font-medium">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
