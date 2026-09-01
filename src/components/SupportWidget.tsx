import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { collection, query, orderBy, onSnapshot, setDoc, doc, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { SupportTicket, ChatMessage } from '../types';

export default function SupportWidget() {
  const { currentUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!currentUser || !isOpen) return;
    const q = query(collection(db, 'support_tickets', currentUser.uid, 'messages'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: ChatMessage[] = [];
      snapshot.forEach(doc => msgs.push({ id: doc.id, ...doc.data() } as ChatMessage));
      setMessages(msgs);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });

    const ticketUnsubscribe = onSnapshot(doc(db, 'support_tickets', currentUser.uid), (doc) => {
      if (doc.exists()) {
        setTicket({ id: doc.id, ...doc.data() } as SupportTicket);
      }
    });

    return () => { unsubscribe(); ticketUnsubscribe(); };
  }, [currentUser, isOpen]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !currentUser) return;

    const userText = input;
    setInput('');
    setLoading(true);

    try {
      if (!ticket) {
        await setDoc(doc(db, 'support_tickets', currentUser.uid), {
          userId: currentUser.uid,
          status: 'ai',
          lastMessage: userText,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }

      await addDoc(collection(db, 'support_tickets', currentUser.uid, 'messages'), {
        senderId: currentUser.uid,
        text: userText,
        createdAt: Date.now()
      });

      if (ticket?.status === 'human') {
        // Human will reply
        setLoading(false);
        return;
      }

      // Talk to AI
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText, history: messages })
      });
      const data = await response.json();
      
      let aiText = data.text;
      let newStatus = 'ai';
      
      if (aiText.includes('[ESCALATE]')) {
        aiText = 'Não consegui resolver sua dúvida. Estou transferindo você para a nossa equipe de suporte (Admin). Por favor, aguarde.';
        newStatus = 'human';
        await setDoc(doc(db, 'support_tickets', currentUser.uid), {
          userId: currentUser.uid,
          status: 'human',
          lastMessage: userText,
          updatedAt: Date.now()
        }, { merge: true });
      }

      await addDoc(collection(db, 'support_tickets', currentUser.uid, 'messages'), {
        senderId: 'system',
        text: aiText,
        createdAt: Date.now()
      });

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!currentUser) return null;

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-24 md:bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-xl flex items-center justify-center hover:bg-blue-700 transition-transform z-50 ${isOpen ? 'scale-0' : 'scale-100'}`}
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {isOpen && (
        <div className="fixed bottom-24 md:bottom-6 right-6 w-80 h-96 max-h-[60vh] bg-white rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden z-50">
          <div className="bg-blue-600 text-white p-4 flex justify-between items-center">
            <h3 className="font-semibold">Suporte</h3>
            <button onClick={() => setIsOpen(false)} className="text-white hover:text-slate-200">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {messages.length === 0 && (
              <p className="text-center text-sm text-slate-500 mt-4">Olá! Como posso ajudar você hoje?</p>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.senderId === currentUser.uid ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] p-3 rounded-xl text-sm ${msg.senderId === currentUser.uid ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none'}`}>
                  {msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 text-slate-500 p-3 rounded-xl rounded-tl-none text-sm">
                  Digitando...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={sendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Digite sua mensagem..."
              className="flex-1 px-3 py-2 bg-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button type="submit" disabled={!input.trim() || loading} className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
