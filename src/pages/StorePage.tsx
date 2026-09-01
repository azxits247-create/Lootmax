import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { collection, query, where, getDocs, getDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { Store, Product } from '../types';
import { ShieldCheck, Package } from 'lucide-react';

export default function StorePage() {
  const { storeId } = useParams();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!storeId) return;

    const fetchStoreAndProducts = async () => {
      try {
        const storeDoc = await getDoc(doc(db, 'stores', storeId));
        if (storeDoc.exists()) {
          setStore({ id: storeDoc.id, ...storeDoc.data() } as Store);
        }

        const qProds = query(collection(db, 'products'), where('sellerId', '==', storeId));
        const prodsSnap = await getDocs(qProds);
        setProducts(prodsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchStoreAndProducts();
  }, [storeId]);

  if (loading) return <div className="p-12 text-center">Carregando loja...</div>;
  if (!store) return <div className="p-12 text-center text-red-500">Loja não encontrada.</div>;

  // Custom Colors
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-600',
    red: 'bg-red-600',
    green: 'bg-green-600',
    purple: 'bg-purple-600',
    slate: 'bg-slate-900'
  };

  const headerColor = colorMap[store.color] || colorMap.blue;

  return (
    <div className="flex-1 flex flex-col min-h-full">
      {/* Store Header */}
      <div className={`${headerColor} text-white py-16 px-4`}>
        <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
          <div className="flex items-center gap-2 mb-4">
            <h1 className="text-4xl font-extrabold">{store.name}</h1>
            {store.isVerified && <ShieldCheck className="w-8 h-8 text-white/90" title="Verificada pela comunidade" />}
          </div>
          <p className="text-white/80 max-w-2xl text-lg">{store.description}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12 w-full flex-1">
        <h2 className="text-2xl font-bold mb-8 text-slate-900">Produtos da Loja</h2>
        
        {products.length === 0 ? (
          <div className="text-center p-12 bg-slate-50 rounded-2xl border border-slate-100">
            <p className="text-slate-500 font-medium">Nenhum produto listado por esta loja.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6">
            {products.map((product) => (
              <Link key={product.id} to={`/product/${product.id}`} className="group flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-slate-400 transition-colors shadow-sm hover:shadow-md">
                <div className="aspect-video bg-slate-100 w-full flex items-center justify-center overflow-hidden">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <Package className="w-8 h-8 md:w-12 md:h-12 text-slate-300" />
                  )}
                </div>
                <div className="p-3 md:p-5 flex flex-col flex-1">
                  <div className="mb-1 md:mb-2">
                    <span className="text-[9px] md:text-xs font-bold text-blue-600 bg-blue-50 px-1.5 md:px-2 py-0.5 rounded uppercase tracking-wide truncate">{product.category || 'Outros'}</span>
                  </div>
                  <h3 className="font-semibold text-sm md:text-base text-slate-900 line-clamp-2 md:line-clamp-1 mb-2 md:mb-3">{product.name}</h3>
                  <div className="mt-auto flex items-end justify-between">
                     <span className="text-base md:text-xl font-bold text-slate-900">
                      R$ {product.price.toFixed(2)}
                    </span>
                    <span className="text-[10px] md:text-xs font-medium px-1.5 md:px-2 py-0.5 md:py-1 bg-slate-100 text-slate-600 rounded-md">
                      {product.deliveryType === 'auto' ? 'Auto' : 'Manual'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
