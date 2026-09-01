import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, onSnapshot, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Product, Store } from '../types';
import { Link } from 'react-router-dom';
import { BadgeCheck, Package, ShoppingCart, Search, Filter } from 'lucide-react';

const CATEGORIES = [
  "Todos", "Valorant", "League of Legends", "Roblox", "Minecraft", "CS2", 
  "Fortnite", "Free Fire", "GTA V", "EA FC / FIFA", "Call of Duty", 
  "Genshin Impact", "Apex Legends", "Overwatch 2", "Rainbow Six Siege", 
  "PUBG", "Dota 2", "Rocket League", "Brawl Stars", "Clash of Clans", 
  "Pokémon GO", "World of Warcraft", "Outros"
];

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Record<string, Store>>({});
  const [loading, setLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');

  useEffect(() => {
    // Fetch verified stores first to display badges
    const fetchStores = async () => {
      const storesSnap = await getDocs(collection(db, 'stores'));
      const storeMap: Record<string, Store> = {};
      storesSnap.forEach(doc => {
        storeMap[doc.data().sellerId] = { id: doc.id, ...doc.data() } as Store;
      });
      setStores(storeMap);
    };

    fetchStores().then(() => {
      const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const prods: Product[] = [];
        snapshot.forEach((doc) => {
          prods.push({ id: doc.id, ...doc.data() } as Product);
        });
        setProducts(prods);
        setLoading(false);
      });
      return unsubscribe;
    });
  }, []);

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          product.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'Todos' || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return <div className="p-12 text-center flex flex-col items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div><p className="mt-4 text-slate-500 font-medium">Carregando marketplace...</p></div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 w-full">
      <div className="text-center mb-8 md:mb-12">
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-slate-900 mb-4 px-2">
          O Maior Marketplace para Gamers
        </h1>
        <p className="text-base md:text-xl text-slate-600 max-w-2xl mx-auto font-medium">
          Compre e venda itens e contas virtuais com segurança total.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="mb-8 md:mb-12 space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input 
              type="text" 
              placeholder="Pesquisar produtos, contas, itens..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900 shadow-sm"
            />
          </div>
          <div className="relative w-full md:w-64">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <select 
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900 appearance-none shadow-sm cursor-pointer"
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
        
        {/* Category Pills (Desktop) */}
        <div className="hidden md:flex flex-wrap gap-2 items-center justify-center">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
                selectedCategory === cat 
                  ? 'bg-blue-600 text-white shadow-md' 
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-400 hover:text-blue-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="text-center p-12 bg-white rounded-3xl shadow-sm border border-slate-100 mt-8">
          <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 font-bold text-lg">Nenhum produto encontrado.</p>
          <p className="text-slate-400">Tente buscar por outros termos ou limpar os filtros.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-6 lg:gap-8">
          {filteredProducts.map((product) => {
            const store = stores[product.sellerId];
            return (
              <Link key={product.id} to={`/product/${product.id}`} className="group flex flex-col bg-white rounded-3xl border border-slate-100 overflow-hidden hover:border-blue-500 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 shadow-sm">
                <div className="aspect-[4/3] bg-slate-50 w-full flex items-center justify-center overflow-hidden relative">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  ) : (
                    <Package className="w-16 h-16 text-slate-300" />
                  )}
                  {/* Delivery Badge over image */}
                  <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2 py-1 md:px-3 md:py-1.5 rounded-full shadow-sm text-[10px] md:text-xs font-bold text-slate-700">
                    {product.deliveryType === 'auto' ? 'Auto' : 'Manual'}
                  </div>
                </div>
                
                <div className="p-3 md:p-5 flex flex-col flex-1">
                  <div className="flex items-center gap-1.5 mb-1 md:mb-2 flex-wrap">
                    <span className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wide truncate">{store?.name || 'Loja Anônima'}</span>
                    {store?.isVerified && (
                       <BadgeCheck className="w-3 h-3 md:w-4 md:h-4 text-blue-500 shrink-0" aria-label="Loja Verificada pela comunidade" />
                    )}
                    <span className="text-slate-300 mx-0 md:mx-1 hidden md:inline">•</span>
                    <span className="text-[9px] md:text-xs font-bold text-blue-600 bg-blue-50 px-1.5 md:px-2 py-0.5 rounded uppercase tracking-wide truncate">{product.category || 'Outros'}</span>
                  </div>
                  
                  <h3 className="font-bold text-sm md:text-lg text-slate-900 line-clamp-2 mb-2 md:mb-4 group-hover:text-blue-600 transition-colors leading-tight">
                    {product.name}
                  </h3>
                  
                  <div className="mt-auto pt-3 md:pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-lg md:text-2xl font-black text-slate-900 tracking-tight">
                      <span className="text-xs md:text-sm font-bold text-slate-500 mr-1">R$</span>
                      {product.price.toFixed(2)}
                    </span>
                    
                    <button className="bg-slate-900 group-hover:bg-blue-600 transition-colors text-white w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center shadow-md active:scale-95 shrink-0">
                      <ShoppingCart className="w-3 h-3 md:w-4 md:h-4" />
                    </button>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
