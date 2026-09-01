import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Product, Store } from '../types';
import { Package, ShieldCheck, ArrowLeft, ShoppingCart } from 'lucide-react';
import { useAuth } from '../AuthContext';

export default function ProductPage() {
  const { productId } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!productId) return;
    const fetchData = async () => {
      const pDoc = await getDoc(doc(db, 'products', productId));
      if (pDoc.exists()) {
        const p = { id: pDoc.id, ...pDoc.data() } as Product;
        setProduct(p);
        const sDoc = await getDoc(doc(db, 'stores', p.sellerId));
        if (sDoc.exists()) {
          setStore({ id: sDoc.id, ...sDoc.data() } as Store);
        }
      }
      setLoading(false);
    };
    fetchData();
  }, [productId]);

  if (loading) return <div className="p-12 text-center text-slate-500">Carregando produto...</div>;
  if (!product) return <div className="p-12 text-center text-red-500">Produto não encontrado.</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
      <Link to="/" className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 mb-8 font-medium">
        <ArrowLeft className="w-4 h-4" /> Voltar
      </Link>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden flex flex-col md:flex-row">
        <div className="md:w-1/2 aspect-square bg-slate-100 flex items-center justify-center p-8">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} className="w-full h-full object-contain rounded-xl" />
          ) : (
            <Package className="w-32 h-32 text-slate-300" />
          )}
        </div>
        
        <div className="md:w-1/2 p-8 flex flex-col">
          <div className="mb-2 flex items-center gap-2">
            <Link to={`/store/${product.sellerId}`} className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline font-medium">
              Vendido por {store?.name || 'Loja Desconhecida'}
              {store?.isVerified && <ShieldCheck className="w-4 h-4 text-blue-500" />}
            </Link>
            <span className="text-slate-300">•</span>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{product.category || 'Outros'}</span>
          </div>
          
          <h1 className="text-3xl font-bold text-slate-900 mb-4">{product.name}</h1>
          <div className="text-4xl font-extrabold text-slate-900 mb-6">
            R$ {product.price.toFixed(2)}
          </div>

          <div className="prose prose-slate mb-8 flex-1">
            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-2">Descrição</h3>
            <p className="text-slate-600 whitespace-pre-wrap">{product.description}</p>
          </div>

          <div className="mt-auto space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span className="font-medium bg-slate-100 px-2 py-1 rounded-md">
                Entrega: {product.deliveryType === 'auto' ? 'Automática (Imediata)' : 'Manual (Via Chat)'}
              </span>
              <span className={`font-medium px-2 py-1 rounded-md ${(product.stock ?? 1) > 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                Estoque: {(product.stock ?? 1)}
              </span>
            </div>
            <button 
              disabled={(product.stock ?? 1) <= 0}
              onClick={() => {
                if (!currentUser) {
                  navigate('/login');
                } else {
                  navigate(`/checkout/${product.id}`);
                }
              }}
              className={`w-full font-semibold py-4 rounded-xl text-lg flex justify-center items-center gap-2 transition-transform ${
                (product.stock ?? 1) > 0 
                  ? 'bg-blue-600 hover:bg-blue-700 text-white active:scale-95' 
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
            >
              <ShoppingCart className="w-6 h-6" />
              {(product.stock ?? 1) > 0 ? 'Comprar Agora' : 'Esgotado'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
