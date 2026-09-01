import React, { useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { doc, onSnapshot, collection, query, orderBy, addDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { Order, Product, ChatMessage } from '../types';
import { Send, Image as ImageIcon, Copy, CheckCircle } from 'lucide-react';

export default function OrderChat() {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const isPix = searchParams.get('pix') === 'true';
  const { currentUser, userData } = useAuth();
  
  const [order, setOrder] = useState<Order | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [imgUrl, setImgUrl] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!orderId) return;

    const unsubOrder = onSnapshot(doc(db, 'orders', orderId), async (docSnap) => {
      if (docSnap.exists()) {
        const o = { id: docSnap.id, ...docSnap.data() } as Order;
        setOrder(o);
        
        // Fetch product
        onSnapshot(doc(db, 'products', o.productId), (pSnap) => {
          if (pSnap.exists()) {
            setProduct({ id: pSnap.id, ...pSnap.data() } as Product);
          }
        });
      }
    });

    const unsubMsgs = onSnapshot(query(collection(db, `order_chats/${orderId}/messages`), orderBy('createdAt', 'asc')), (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage)));
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });

    return () => { unsubOrder(); unsubMsgs(); };
  }, [orderId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !imgUrl) || !currentUser || !orderId) return;

    const payload: any = {
      senderId: currentUser.uid,
      text: input || 'Imagem enviada',
      createdAt: Date.now()
    };
    if (imgUrl) payload.imageUrl = imgUrl;

    await addDoc(collection(db, `order_chats/${orderId}/messages`), payload);
    setInput('');
    setImgUrl('');
  };

  const markAsDelivered = async () => {
    if (!orderId) return;
    await setDoc(doc(db, 'orders', orderId), { status: 'delivered', updatedAt: Date.now() }, { merge: true });
    alert('Produto marcado como entregue!');
  };

  const approveOrder = async () => {
    if (!orderId) return;
    await setDoc(doc(db, 'orders', orderId), { status: 'approved', updatedAt: Date.now() }, { merge: true });
    alert('Pagamento aprovado!');
  };

  if (!order || !product) return <div className="p-12 text-center">Carregando detalhes...</div>;

  const isSeller = currentUser?.uid === order.sellerId;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 w-full flex-1 flex flex-col md:flex-row gap-6 h-[calc(100vh-80px)]">
      
      {/* Sidebar Info */}
      <div className="md:w-1/3 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col overflow-y-auto">
        <h2 className="text-xl font-bold mb-4">Detalhes do Pedido</h2>
        
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 mb-6">
          <p className="font-medium text-slate-900">{product.name}</p>
          <p className="text-2xl font-bold text-blue-600 mt-2">R$ {product.price.toFixed(2)}</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-sm font-medium text-slate-500">Status:</span>
            <span className={`px-2 py-1 rounded-md text-xs font-bold ${order.status === 'delivered' ? 'bg-green-100 text-green-700' : order.status === 'approved' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
              {order.status.toUpperCase()}
            </span>
          </div>
        </div>

        {isPix && order.status === 'pending' && (
          <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl mb-6">
            <h3 className="font-semibold text-blue-900 mb-2">Instruções Pix</h3>
            <p className="text-sm text-blue-800 mb-2">Transfira o valor exato para a chave abaixo e envie o comprovante no chat.</p>
            <div className="flex items-center gap-2 bg-white p-2 rounded border border-blue-100">
              <code className="text-sm flex-1">azxits247@gmail.com</code>
              <button onClick={() => navigator.clipboard.writeText('azxits247@gmail.com')} className="p-1 text-blue-600 hover:bg-blue-50 rounded"><Copy className="w-4 h-4"/></button>
            </div>
          </div>
        )}

        {(order.status === 'approved' || order.status === 'delivered') && product.deliveryType === 'auto' && !isSeller && (
          <div className="bg-green-50 border border-green-200 p-4 rounded-xl mb-6">
            <h3 className="font-semibold text-green-900 mb-2 flex items-center gap-2"><CheckCircle className="w-5 h-5"/> Pagamento Aprovado</h3>
            <p className="text-sm text-green-800 mb-2">Aqui está o seu produto:</p>
            <div className="bg-white p-3 rounded border border-green-100 whitespace-pre-wrap text-sm font-mono text-slate-800">
              {product.content}
            </div>
          </div>
        )}

        {isSeller && (
          <div className="mt-auto space-y-3 pt-6 border-t border-slate-100">
            {order.status === 'pending' && order.paymentMethod === 'pix' && (
               <button onClick={approveOrder} className="w-full bg-blue-600 text-white font-medium py-2 rounded-lg hover:bg-blue-700">Aprovar Pagamento Pix</button>
            )}
            {order.status === 'approved' && product.deliveryType === 'manual' && (
               <button onClick={markAsDelivered} className="w-full bg-green-600 text-white font-medium py-2 rounded-lg hover:bg-green-700">Marcar como Entregue</button>
            )}
          </div>
        )}
      </div>

      {/* Chat Area */}
      <div className="md:w-2/3 bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 p-4">
          <h2 className="font-semibold text-slate-900">Chat com {isSeller ? 'Comprador' : 'Vendedor'}</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
          {messages.length === 0 ? (
             <div className="text-center text-slate-400 mt-10">Envie uma mensagem para começar.</div>
          ) : (
            messages.map(msg => (
              <div key={msg.id} className={`flex ${msg.senderId === currentUser?.uid ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[70%] p-3 rounded-xl text-sm ${msg.senderId === currentUser?.uid ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none'}`}>
                  {msg.imageUrl && <img src={msg.imageUrl} alt="Anexo" className="rounded-lg mb-2 max-w-full" />}
                  {msg.text && <p>{msg.text}</p>}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={sendMessage} className="p-4 bg-white border-t border-slate-200">
          {imgUrl && (
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">Imagem anexada: {imgUrl.slice(0, 20)}...</span>
              <button type="button" onClick={() => setImgUrl('')} className="text-red-500 text-xs hover:underline">Remover</button>
            </div>
          )}
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="Digite sua mensagem..." 
              value={input}
              onChange={e => setInput(e.target.value)}
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            <div className="relative">
              <button type="button" onClick={() => {
                const url = prompt("Cole a URL da imagem:");
                if (url) setImgUrl(url);
              }} className="p-2 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50">
                <ImageIcon className="w-5 h-5" />
              </button>
            </div>
            <button type="submit" className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700">
              <Send className="w-5 h-5" />
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}
