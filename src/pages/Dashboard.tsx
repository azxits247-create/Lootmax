import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, setDoc, addDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { Store, Product, SellerApplication, Order } from '../types';
import { Store as StoreIcon, Package, Clock, ShieldCheck, CheckCircle, X, Palette, Star, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const STORE_COLORS = [
  { id: 'blue', label: 'Azul', hex: 'bg-blue-600' },
  { id: 'red', label: 'Vermelho', hex: 'bg-red-600' },
  { id: 'green', label: 'Verde', hex: 'bg-green-600' },
  { id: 'purple', label: 'Roxo', hex: 'bg-purple-600' },
  { id: 'slate', label: 'Cinza', hex: 'bg-slate-900' },
  { id: 'orange', label: 'Laranja', hex: 'bg-orange-600' },
  { id: 'pink', label: 'Rosa', hex: 'bg-pink-600' }
];

export default function Dashboard() {
  const { currentUser, userData, refreshUserData } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const orders = Array.from(new Map([...buyerOrders, ...sellerOrders].map(item => [item.id, item])).values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const [application, setApplication] = useState<SellerApplication | null>(null);
  
  // Store form state
  const [storeName, setStoreName] = useState('');
  const [storeDesc, setStoreDesc] = useState('');
  const [storeColor, setStoreColor] = useState('blue');
  
  // Product form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('1');
  const [prodContent, setProdContent] = useState('');
  const [prodImage, setProdImage] = useState('');

  // App form
  const [appInfo, setAppInfo] = useState('');

  useEffect(() => {
    if (!currentUser) return;

    if (userData?.role === 'seller' || userData?.role === 'admin') {
      const unsubStore = onSnapshot(doc(db, 'stores', currentUser.uid), (docSnap) => {
        if (docSnap.exists()) {
          const st = { id: docSnap.id, ...docSnap.data() } as Store;
          setStore(st);
          setStoreName(st.name);
          setStoreDesc(st.description);
          setStoreColor(st.color || 'blue');
        }
      });

      const qProds = query(collection(db, 'products'), where('sellerId', '==', currentUser.uid));
      const unsubProds = onSnapshot(qProds, (snap) => {
        setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      });

      return () => { unsubStore(); unsubProds(); };
    } else if (userData?.role === 'buyer') {
      const checkApp = async () => {
        try {
          const appQuery = query(collection(db, 'seller_applications'), where('userId', '==', currentUser.uid));
          const appSnap = await getDocs(appQuery);
          if (!appSnap.empty) {
            setApplication({ id: appSnap.docs[0].id, ...appSnap.docs[0].data() } as SellerApplication);
          }
        } catch (e) {
          console.error(e);
        }
      };
      checkApp();
    }

    const unsubBuyerOrders = onSnapshot(
      query(collection(db, 'orders'), where('buyerId', '==', currentUser.uid)), 
      (snap) => {
        setBuyerOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
      }
    );

    const unsubSellerOrders = onSnapshot(
      query(collection(db, 'orders'), where('sellerId', '==', currentUser.uid)), 
      (snap) => {
        setSellerOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
      }
    );

    return () => { unsubBuyerOrders(); unsubSellerOrders(); };
  }, [currentUser, userData]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const appRef = doc(collection(db, 'seller_applications'));
      await setDoc(appRef, {
        userId: currentUser.uid,
        status: 'pending',
        info: appInfo,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      setApplication({ id: appRef.id, userId: currentUser.uid, status: 'pending', info: appInfo, createdAt: Date.now(), updatedAt: Date.now() });
    } catch(e) {
      handleFirestoreError(e, OperationType.CREATE, 'seller_applications');
    }
  };

  const handleUpdateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      await setDoc(doc(db, 'stores', currentUser.uid), {
        sellerId: currentUser.uid,
        name: storeName,
        description: storeDesc,
        color: storeColor,
        layout: 'default',
        isVerified: store?.isVerified || false,
        createdAt: store?.createdAt || Date.now(),
        updatedAt: Date.now()
      });
      alert('Loja atualizada com sucesso!');
    } catch(e) {
      handleFirestoreError(e, OperationType.CREATE, `stores/${currentUser.uid}`);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const productRef = editingProductId ? doc(db, 'products', editingProductId) : doc(collection(db, 'products'));
      
      const payload: any = {
        sellerId: currentUser.uid,
        name: prodName,
        category: prodCategory || 'Outros',
        description: prodDesc || 'Sem descrição',
        price: Number(prodPrice),
        stock: Number(prodStock),
        deliveryType: 'auto',
        updatedAt: Date.now()
      };
      
      if (!editingProductId) {
        payload.createdAt = Date.now();
      }

      if (prodImage) payload.imageUrl = prodImage;
      if (prodContent) payload.content = prodContent;

      await setDoc(productRef, payload, { merge: true });
      
      setProdName(''); setProdCategory(''); setProdDesc(''); setProdPrice(''); setProdStock('1'); setProdImage(''); setProdContent('');
      setEditingProductId(null);
      alert(editingProductId ? 'Produto atualizado!' : 'Produto adicionado!');
    } catch(e) {
      handleFirestoreError(e, editingProductId ? OperationType.UPDATE : OperationType.CREATE, 'products');
    }
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdCategory(p.category || '');
    setProdDesc(p.description);
    setProdPrice(p.price.toString());
    setProdStock((p.stock ?? 1).toString());
    setProdContent(p.content || '');
    setProdImage(p.imageUrl || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Deseja realmente excluir este produto?')) return;
    try {
      const { deleteDoc } = await import('firebase/firestore');
      await deleteDoc(doc(db, 'products', id));
    } catch(e) {
      handleFirestoreError(e, OperationType.DELETE, `products/${id}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-12 w-full flex-1">
      <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mb-6 md:mb-8">Seu Painel</h1>
      
      {userData?.role === 'buyer' && (
        <div className="mb-8 md:mb-12 bg-gradient-to-br from-blue-600 to-indigo-700 p-6 md:p-8 rounded-3xl shadow-lg text-white">
          <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold mb-2 flex items-center gap-2"><Star className="w-6 h-6 text-yellow-300"/> Quero vender no Lootmax</h2>
              <p className="text-blue-100 mb-6 leading-relaxed">
                Transforme seus itens e contas em dinheiro. Envie uma solicitação para a nossa equipe de administração e comece a vender para milhares de gamers!
              </p>
              
              {application ? (
                <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl border border-white/20 flex items-center gap-4">
                  {application.status === 'pending' && <Clock className="w-8 h-8 text-yellow-300" />}
                  {application.status === 'rejected' && <X className="w-8 h-8 text-red-400" />}
                  <div>
                    <p className="font-bold text-white text-lg">Status: {application.status.toUpperCase()}</p>
                    <p className="text-sm text-blue-100">Seu pedido foi encaminhado para um administrador.</p>
                  </div>
                </div>
              ) : (
                 <form onSubmit={handleApply} className="bg-white p-5 rounded-2xl shadow-xl w-full">
                    <div className="mb-4">
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Fale sobre você e o que deseja vender</label>
                      <textarea required value={appInfo} onChange={e => setAppInfo(e.target.value)} className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 h-28 text-slate-900 resize-none transition-shadow" placeholder="Ex: Vendo contas de Valorant e itens de CS:GO..." />
                    </div>
                    <button type="submit" className="w-full bg-blue-600 text-white px-6 py-4 rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-md text-lg active:scale-[0.98]">Enviar Solicitação ao Admin</button>
                 </form>
              )}
            </div>
            <div className="hidden md:flex justify-center items-center opacity-80">
              <StoreIcon className="w-48 h-48 text-white/50" strokeWidth={1} />
            </div>
          </div>
        </div>
      )}

      {(userData?.role === 'seller' || userData?.role === 'admin') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8 mb-12">
          {/* Store Config */}
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-200">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-8">
              <h2 className="text-xl font-bold flex items-center gap-2 text-slate-900"><Palette className="w-6 h-6 text-blue-600"/> Personalizar Loja</h2>
              {store?.isVerified && <span className="flex items-center w-fit gap-1 text-sm bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full font-bold"><ShieldCheck className="w-4 h-4"/> Verificada</span>}
            </div>
            
            <form onSubmit={handleUpdateStore} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Nome da Loja</label>
                <input required type="text" value={storeName} onChange={e=>setStoreName(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900" placeholder="Minha Loja Épica" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Descrição da sua loja</label>
                <textarea required value={storeDesc} onChange={e=>setStoreDesc(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900 h-24 resize-none" placeholder="Bem-vindo! Aqui você encontra..." />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-3">Cor Tema da Vitrine</label>
                <div className="flex flex-wrap gap-3">
                  {STORE_COLORS.map(color => (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => setStoreColor(color.id)}
                      className={`w-12 h-12 rounded-full ${color.hex} flex items-center justify-center transition-transform hover:scale-110 active:scale-95 shadow-sm`}
                      aria-label={color.label}
                    >
                      {storeColor === color.id && <CheckCircle className="w-6 h-6 text-white drop-shadow-md" />}
                    </button>
                  ))}
                </div>
              </div>
              
              <button type="submit" className="w-full mt-4 bg-slate-900 text-white px-4 py-4 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow-md active:scale-[0.98]">Salvar Personalização</button>
            </form>
            
            {store && (
              <div className="mt-6 text-center">
                <Link to={`/store/${store.sellerId}`} className="inline-flex items-center justify-center gap-1 text-blue-600 hover:text-blue-700 font-bold bg-blue-50 px-6 py-3 rounded-xl transition-colors">
                  Ver minha vitrine pública <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>

          {/* Add Product */}
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-xl font-bold mb-8 flex items-center gap-2 text-slate-900"><Package className="w-6 h-6 text-blue-600"/> {editingProductId ? 'Editar Produto' : 'Adicionar Produto'}</h2>
            <form onSubmit={handleSaveProduct} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Nome do Produto</label>
                  <input required type="text" value={prodName} onChange={e=>setProdName(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900" placeholder="Ex: Conta nível 50..." />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Categoria (Jogo)</label>
                  <select required value={prodCategory} onChange={e=>setProdCategory(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900 appearance-none">
                    <option value="" disabled>Selecione uma categoria...</option>
                    <option value="Valorant">Valorant</option>
                    <option value="League of Legends">League of Legends</option>
                    <option value="Roblox">Roblox</option>
                    <option value="Minecraft">Minecraft</option>
                    <option value="CS2">CS2</option>
                    <option value="Fortnite">Fortnite</option>
                    <option value="Free Fire">Free Fire</option>
                    <option value="GTA V">GTA V</option>
                    <option value="EA FC / FIFA">EA FC / FIFA</option>
                    <option value="Call of Duty">Call of Duty</option>
                    <option value="Genshin Impact">Genshin Impact</option>
                    <option value="Apex Legends">Apex Legends</option>
                    <option value="Overwatch 2">Overwatch 2</option>
                    <option value="Rainbow Six Siege">Rainbow Six Siege</option>
                    <option value="PUBG">PUBG</option>
                    <option value="Dota 2">Dota 2</option>
                    <option value="Rocket League">Rocket League</option>
                    <option value="Brawl Stars">Brawl Stars</option>
                    <option value="Clash of Clans">Clash of Clans</option>
                    <option value="Pokémon GO">Pokémon GO</option>
                    <option value="World of Warcraft">World of Warcraft</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Preço (R$)</label>
                  <input required type="number" step="0.01" value={prodPrice} onChange={e=>setProdPrice(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900" placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Estoque</label>
                  <input required type="number" min="0" step="1" value={prodStock} onChange={e=>setProdStock(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900" placeholder="1" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Conteúdo Automático (Enviado após pagamento)</label>
                <textarea required value={prodContent} onChange={e=>setProdContent(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900 h-20 resize-none" placeholder="Login, Senha, Link, etc..." />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">URL da Imagem</label>
                <input type="url" value={prodImage} onChange={e=>setProdImage(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all font-medium text-slate-900" placeholder="https://..." />
              </div>
              <div className="flex gap-4 mt-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white px-4 py-4 rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-md active:scale-[0.98]">
                  {editingProductId ? 'Salvar Alterações' : 'Publicar Produto'}
                </button>
                {editingProductId && (
                  <button type="button" onClick={() => {
                    setEditingProductId(null);
                    setProdName(''); setProdDesc(''); setProdPrice(''); setProdStock('1'); setProdImage(''); setProdContent('');
                  }} className="bg-slate-200 text-slate-700 px-6 py-4 rounded-xl font-bold hover:bg-slate-300 transition-colors">
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Seller Products List */}
      {(userData?.role === 'seller' || userData?.role === 'admin') && products.length > 0 && (
        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-200 mb-12">
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-900"><Package className="w-6 h-6 text-blue-600"/> Seus Produtos</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-100">
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Produto</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Preço</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Estoque</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map(product => (
                  <tr key={product.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 text-sm font-semibold text-slate-900 flex items-center gap-3">
                      {product.imageUrl && <img src={product.imageUrl} alt={product.name} className="w-10 h-10 object-cover rounded-lg" />}
                      {product.name}
                    </td>
                    <td className="py-4 text-sm font-medium text-slate-600">R$ {product.price.toFixed(2)}</td>
                    <td className="py-4 text-sm font-medium text-slate-600">{product.stock ?? 1} und</td>
                    <td className="py-4 text-sm">
                      <div className="flex items-center gap-3">
                        <button onClick={() => handleEditProduct(product)} className="text-blue-600 hover:text-blue-800 font-bold">Editar</button>
                        <button onClick={() => handleDeleteProduct(product.id)} className="text-red-600 hover:text-red-800 font-bold">Excluir</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Orders List */}
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-200">
        <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-900"><CheckCircle className="w-6 h-6 text-blue-600"/> Suas Compras e Vendas</h2>
        {orders.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-100 border-dashed">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">Nenhum pedido encontrado ainda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-100">
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Tipo</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">ID do Pedido</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Produto</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider">Status</th>
                  <th className="pb-4 font-semibold text-slate-500 text-sm uppercase tracking-wider text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map(order => {
                  const isSale = order.sellerId === currentUser?.uid;
                  return (
                  <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-5 text-sm">
                      <span className={`px-3 py-1 rounded-lg text-xs font-bold tracking-wide ${isSale ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                        {isSale ? 'VENDA' : 'COMPRA'}
                      </span>
                    </td>
                    <td className="py-5 text-sm text-slate-600 font-mono font-medium">{order.id.slice(0,8)}</td>
                    <td className="py-5 text-sm font-semibold text-slate-900">
                      <Link to={`/product/${order.productId}`} className="hover:text-blue-600 transition-colors flex items-center gap-2">
                        Ver Produto
                      </Link>
                    </td>
                    <td className="py-5 text-sm">
                      <span className={`px-3 py-1.5 rounded-lg text-xs font-bold tracking-wide ${order.status === 'delivered' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                        {order.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-5 text-sm text-right">
                      <Link to={`/order/${order.id}/chat`} className="inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold px-4 py-2 rounded-lg transition-colors">
                        Ver Detalhes / Chat
                      </Link>
                    </td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
