import React, { useEffect, useState, useRef } from 'react';
import { collection, query, onSnapshot, doc, setDoc, getDocs, updateDoc, where, addDoc, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { SellerApplication, Store, SupportTicket, ChatMessage } from '../types';
import { CheckCircle, XCircle, Shield, MessageCircle, X, Send } from 'lucide-react';

export default function AdminPanel() {
  const { userData, currentUser } = useAuth();
  const [apps, setApps] = useState<SellerApplication[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [isMaintenanceActive, setIsMaintenanceActive] = useState(false);

  useEffect(() => {
    if (userData?.role !== 'admin' && currentUser?.email !== 'azxits247@gmail.com') return;

    const unsubApps = onSnapshot(collection(db, 'seller_applications'), (snap) => {
      setApps(snap.docs.map(d => ({ id: d.id, ...d.data() } as SellerApplication)));
    });

    const unsubStores = onSnapshot(collection(db, 'stores'), (snap) => {
      setStores(snap.docs.map(d => ({ id: d.id, ...d.data() } as Store)));
    });

    const unsubTickets = onSnapshot(query(collection(db, 'support_tickets'), where('status', '==', 'human')), (snap) => {
      setTickets(snap.docs.map(d => ({ id: d.id, ...d.data() } as SupportTicket)));
    });

    const unsubMaintenance = onSnapshot(doc(db, 'system', 'maintenance'), (docSnap) => {
      if (docSnap.exists()) {
        setMaintenanceMessage(docSnap.data().message || '');
        setIsMaintenanceActive(docSnap.data().active || false);
      } else {
        setMaintenanceMessage('');
        setIsMaintenanceActive(false);
      }
    });

    return () => { unsubApps(); unsubStores(); unsubTickets(); unsubMaintenance(); };
  }, [userData]);

  useEffect(() => {
    if (!activeTicket) return;
    const unsubMsgs = onSnapshot(query(collection(db, `support_tickets/${activeTicket.userId}/messages`), orderBy('createdAt', 'asc')), (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage)));
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    return () => unsubMsgs();
  }, [activeTicket]);

  const updateAppStatus = async (appId: string, userId: string, status: 'approved' | 'rejected') => {
    await setDoc(doc(db, 'seller_applications', appId), { status, updatedAt: Date.now() }, { merge: true });
    if (status === 'approved') {
      await setDoc(doc(db, 'users', userId), { role: 'seller', updatedAt: Date.now() }, { merge: true });
      await setDoc(doc(db, 'stores', userId), {
        sellerId: userId,
        name: `Loja de ${userId.slice(0, 8)}`,
        description: 'Esta loja foi recém aprovada e está aguardando personalização do vendedor.',
        color: 'blue',
        layout: 'default',
        isVerified: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      }, { merge: true });
    }
  };

  const toggleVerify = async (storeId: string, currentStatus: boolean) => {
    await setDoc(doc(db, 'stores', storeId), { isVerified: !currentStatus, updatedAt: Date.now() }, { merge: true });
  };

  const sendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeTicket || !currentUser) return;
    
    await addDoc(collection(db, `support_tickets/${activeTicket.userId}/messages`), {
      senderId: currentUser.uid,
      text: input,
      createdAt: Date.now()
    });
    setInput('');
  };

  const closeTicket = async (ticket: SupportTicket) => {
    await setDoc(doc(db, 'support_tickets', ticket.userId), { status: 'closed', updatedAt: Date.now() }, { merge: true });
    if (activeTicket?.id === ticket.id) setActiveTicket(null);
  };

  const saveMaintenance = async () => {
    await setDoc(doc(db, 'system', 'maintenance'), {
      message: maintenanceMessage,
      active: isMaintenanceActive,
      updatedAt: Date.now()
    }, { merge: true });
    alert('Aviso de manutenção salvo!');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full flex-1 relative">
      <h1 className="text-3xl font-bold text-slate-900 mb-8 flex items-center gap-2"><Shield className="w-8 h-8 text-blue-600"/> Painel Administrativo</h1>
      
      {/* Maintenance Config */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8 flex flex-col md:flex-row gap-6 items-center">
        <div className="flex-1 w-full">
          <label className="block text-sm font-semibold text-slate-700 mb-2">Mensagem Global de Manutenção / Aviso</label>
          <input 
            type="text" 
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="Ex: Estamos em manutenção programada. Voltamos em breve."
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
          />
        </div>
        <div className="flex items-center gap-4 w-full md:w-auto mt-4 md:mt-0">
          <label className="flex items-center gap-2 cursor-pointer font-medium text-sm text-slate-700">
            <input 
              type="checkbox" 
              checked={isMaintenanceActive}
              onChange={(e) => setIsMaintenanceActive(e.target.checked)}
              className="w-5 h-5 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            Ativar Aviso
          </label>
          <button 
            onClick={saveMaintenance}
            className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors shadow-sm"
          >
            Salvar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
        {/* Applications */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-96 overflow-y-auto">
          <h2 className="text-xl font-semibold mb-6 text-slate-900">Solicitações de Vendedor</h2>
          {apps.length === 0 && <p className="text-slate-500 text-sm">Nenhuma solicitação.</p>}
          <div className="space-y-4">
            {apps.map(app => (
              <div key={app.id} className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <p className="text-sm font-medium text-slate-900 mb-1">Usuário: {app.userId}</p>
                <p className="text-sm text-slate-600 mb-3">{app.info}</p>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-2 py-1 rounded ${app.status === 'approved' ? 'bg-green-100 text-green-700' : app.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                    {app.status.toUpperCase()}
                  </span>
                  {app.status === 'pending' && (
                    <div className="ml-auto flex gap-2">
                      <button onClick={() => updateAppStatus(app.id, app.userId, 'approved')} className="text-green-600 hover:bg-green-50 p-1 rounded"><CheckCircle className="w-5 h-5"/></button>
                      <button onClick={() => updateAppStatus(app.id, app.userId, 'rejected')} className="text-red-600 hover:bg-red-50 p-1 rounded"><XCircle className="w-5 h-5"/></button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Support Tickets */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-96 overflow-y-auto">
          <h2 className="text-xl font-semibold mb-6 text-slate-900">Tickets de Suporte Abertos (Humano)</h2>
          {tickets.length === 0 && <p className="text-slate-500 text-sm">Nenhum ticket escalado para a equipe.</p>}
          <div className="space-y-4">
            {tickets.map(ticket => (
              <div key={ticket.id} className="p-4 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900 mb-1">Usuário: {ticket.userId.slice(0, 8)}</p>
                  <p className="text-xs text-slate-500 line-clamp-1">{ticket.lastMessage}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setActiveTicket(ticket)} className="text-blue-600 font-medium text-sm hover:underline flex items-center gap-1 bg-blue-50 px-2 py-1 rounded">
                    <MessageCircle className="w-4 h-4"/>
                  </button>
                  <button onClick={() => closeTicket(ticket)} className="text-slate-500 hover:text-red-600 font-medium text-sm bg-slate-100 px-2 py-1 rounded">
                    Fechar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stores */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <h2 className="text-xl font-semibold mb-6 text-slate-900">Gerenciar Lojas (Selos de Verificação)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="pb-3 font-medium text-slate-600">Loja</th>
                <th className="pb-3 font-medium text-slate-600">Status</th>
                <th className="pb-3 font-medium text-slate-600">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stores.map(store => (
                <tr key={store.id}>
                  <td className="py-4 text-sm font-medium text-slate-900">{store.name}</td>
                  <td className="py-4 text-sm">
                    {store.isVerified ? <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">Verificada</span> : <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold">Padrão</span>}
                  </td>
                  <td className="py-4 text-sm">
                    <button onClick={() => toggleVerify(store.id, store.isVerified)} className="text-blue-600 font-medium hover:underline">
                      {store.isVerified ? 'Remover Selo' : 'Dar Verificado'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Chat Modal */}
      {activeTicket && (
        <div className="fixed bottom-24 md:bottom-6 right-6 w-96 max-w-[calc(100vw-3rem)] h-[500px] max-h-[60vh] bg-white rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden z-50">
          <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
            <h3 className="font-semibold text-sm">Chat c/ {activeTicket.userId.slice(0,8)}</h3>
            <button onClick={() => setActiveTicket(null)} className="text-white hover:text-slate-300">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.senderId === currentUser?.uid ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] p-3 rounded-xl text-sm ${msg.senderId === currentUser?.uid ? 'bg-slate-900 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none'}`}>
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={sendAdminMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Responder..."
              className="flex-1 px-3 py-2 bg-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button type="submit" disabled={!input.trim()} className="bg-slate-900 text-white p-2 rounded-lg hover:bg-slate-800 disabled:opacity-50">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
