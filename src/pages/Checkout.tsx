import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { doc, getDoc, setDoc, collection } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Product } from '../types';
import { useAuth } from '../AuthContext';
import { CheckCircle2, Copy } from 'lucide-react';

export default function Checkout() {
  const { productId } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState<'mercadopago' | 'pix'>('mercadopago');
  const [processing, setProcessing] = useState(false);
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Handle MP success redirect
    if (location.pathname.includes('/success') || location.search.includes('status=approved')) {
      // Typically webhook handles this, but for UX we can show success
      // Not fully secure to update here without verifying signature, but it's a prototype
    }

    const fetchProd = async () => {
      if (!productId) return;
      const docSnap = await getDoc(doc(db, 'products', productId));
      if (docSnap.exists()) {
        setProduct({ id: docSnap.id, ...docSnap.data() } as Product);
      }
      setLoading(false);
    };
    fetchProd();
  }, [productId, location]);

  const handleCheckout = async () => {
    if (!currentUser || !product) return;
    setProcessing(true);

    try {
      const orderRef = doc(collection(db, 'orders'));
      const orderData = {
        buyerId: currentUser.uid,
        sellerId: product.sellerId,
        productId: product.id,
        status: 'pending',
        paymentMethod: method,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      await setDoc(orderRef, orderData);

      if (method === 'mercadopago') {
        const res = await fetch('/api/create_preference', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: product.name,
            price: product.price,
            quantity: 1,
            productId: product.id,
            buyerEmail: currentUser.email,
            sellerId: product.sellerId
          })
        });
        const data = await res.json();
        if (data.init_point) {
          window.location.href = data.init_point;
        } else {
          // If MP fails (e.g. no token), simulate success for testing
          alert('Mercado Pago não configurado. Simulando aprovação...');
          await setDoc(doc(db, 'orders', orderRef.id), { status: 'approved', updatedAt: Date.now() }, { merge: true });
          
          // Decrement stock
          if (product.stock > 0) {
            await setDoc(doc(db, 'products', product.id), { stock: product.stock - 1, updatedAt: Date.now() }, { merge: true }).catch(console.error);
          }

          navigate(`/order/${orderRef.id}/chat`);
        }
      } else {
        // PIX manual
        if (product.stock > 0) {
          await setDoc(doc(db, 'products', product.id), { stock: product.stock - 1, updatedAt: Date.now() }, { merge: true }).catch(console.error);
        }
        navigate(`/order/${orderRef.id}/chat?pix=true`);
      }
    } catch(e) {
      console.error(e);
      alert('Erro ao processar pagamento');
      setProcessing(false);
    }
  };

  if (loading) return <div className="p-12 text-center">Carregando checkout...</div>;
  if (!product) return <div className="p-12 text-center">Produto não encontrado.</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 w-full">
      <h1 className="text-3xl font-bold mb-8">Finalizar Compra</h1>
      
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-6">
        <h2 className="text-lg font-semibold mb-4">Resumo do Pedido</h2>
        <div className="flex justify-between items-center py-4 border-b border-slate-100">
          <div>
            <p className="font-medium text-slate-900">{product.name}</p>
            <p className="text-sm text-slate-500">Entrega {product.deliveryType === 'auto' ? 'Automática' : 'Manual'}</p>
          </div>
          <span className="font-bold text-lg">R$ {product.price.toFixed(2)}</span>
        </div>
        <div className="flex justify-between items-center py-4">
          <span className="font-medium text-slate-900">Total</span>
          <span className="font-bold text-2xl text-blue-600">R$ {product.price.toFixed(2)}</span>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
        <h2 className="text-lg font-semibold mb-4">Forma de Pagamento</h2>
        <div className="space-y-3">
          <label className={`flex items-center p-4 border rounded-xl cursor-pointer transition-colors ${method === 'mercadopago' ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}>
            <input type="radio" name="payment" value="mercadopago" checked={method === 'mercadopago'} onChange={() => setMethod('mercadopago')} className="w-4 h-4 text-blue-600" />
            <div className="ml-3 flex-1 flex justify-between items-center">
              <span className="font-medium text-slate-900">Mercado Pago (Cartão, Boleto, Pix)</span>
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded font-medium">Automático</span>
            </div>
          </label>
          <label className={`flex items-center p-4 border rounded-xl cursor-pointer transition-colors ${method === 'pix' ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}>
            <input type="radio" name="payment" value="pix" checked={method === 'pix'} onChange={() => setMethod('pix')} className="w-4 h-4 text-blue-600" />
            <div className="ml-3 flex-1 flex justify-between items-center">
              <div>
                <p className="font-medium text-slate-900">Pix Manual (azxits247@gmail.com)</p>
                <p className="text-xs text-slate-500">Envie o comprovante no chat</p>
              </div>
            </div>
          </label>
        </div>
      </div>

      <button 
        onClick={handleCheckout}
        disabled={processing}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-xl text-lg flex justify-center items-center gap-2 transition-transform disabled:opacity-50"
      >
        {processing ? 'Processando...' : (method === 'mercadopago' ? 'Pagar com Mercado Pago' : 'Confirmar e Ver Chave Pix')}
      </button>
    </div>
  );
}
