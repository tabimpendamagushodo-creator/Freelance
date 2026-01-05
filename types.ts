
export type PageType = 'home' | 'tasks' | 'projects' | 'messages' | 'notifications' | 'account' | 'admin' | 'post-job' | 'task-detail' | 'bid' | 'work-submission' | 'add-funds' | 'convert-funds' | 'withdraw';

export interface User {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  balance: number;
  credit: number;
  isAdmin: boolean;
  email: string;
  unreadNotifications?: number;
  unreadMessages?: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  budget: number;
  postedBy: string;
  posterName: string;
  createdAt: any;
  bids: Bid[];
  category: string;
  status?: 'active' | 'completed';
}

export interface Bid {
  id: string;
  taskId: string;
  bidderId: string;
  bidderName: string;
  amount: number;
  days: number;
  message: string;
  status: 'pending' | 'accepted' | 'submitted' | 'under-review' | 'approved' | 'rejected';
  createdAt: any;
  taskTitle?: string;
  clientName?: string;
  description?: string;
  submissionText?: string;
}

export interface Message {
  id: string;
  fromId: string;
  text: string;
  timestamp: any;
  read?: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'FINANCE' | 'PROJECT' | 'SYSTEM';
  read: boolean;
  createdAt: any;
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'DEPOSIT' | 'SEND' | 'RECEIVE' | 'CONVERT' | 'WITHDRAW';
  amount: number;
  reference?: string;
  status: 'PENDING' | 'COMPLETED' | 'REJECTED';
  createdAt: any;
  credits?: number;
}
