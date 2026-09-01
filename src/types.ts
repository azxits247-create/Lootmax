export type Role = 'buyer' | 'seller' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: number;
  updatedAt: number;
}

export interface SellerApplication {
  id: string;
  userId: string;
  status: 'pending' | 'approved' | 'rejected';
  info: string;
  createdAt: number;
  updatedAt: number;
}

export interface Store {
  id: string;
  sellerId: string;
  name: string;
  description: string;
  color: string;
  layout: string;
  isVerified: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Product {
  id: string;
  sellerId: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  deliveryType: 'auto' | 'manual';
  content?: string;
  imageUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  productId: string;
  status: 'pending' | 'approved' | 'delivered';
  paymentMethod: 'mercadopago' | 'pix';
  paymentId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  imageUrl?: string;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  userId: string;
  status: 'ai' | 'human' | 'closed';
  lastMessage?: string;
  createdAt: number;
  updatedAt: number;
}
