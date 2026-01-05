
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  LayoutDashboard, 
  Briefcase, 
  Layers, 
  MessageSquare, 
  Plus, 
  ArrowLeft,
  Send,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCcw,
  Wallet,
  Clock,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Check,
  Bell,
  Banknote,
  FileCheck,
  Activity,
  History,
  Target,
  Zap,
  UploadCloud
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  serverTimestamp,
  doc,
  getDoc,
  updateDoc,
  increment,
  arrayUnion,
  where,
  setDoc,
  runTransaction,
  limit
} from 'firebase/firestore';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import { PageType, User, Task, Bid, Transaction as TransactionType, Notification as AppNotification } from './types';
import { JOB_CATEGORIES, STATUS_STEPS } from './constants';
import { geminiService } from './services/geminiService';

const firebaseConfig = {
    apiKey: "AIzaSyBcDTGnbIcPRcJ7hVQCqfTgIcB3ecnQ55U",
    authDomain: "freelancingplatform-a6b9e.firebaseapp.com",
    projectId: "freelancingplatform-a6b9e",
    storageBucket: "freelancingplatform-a6b9e.firebasestorage.app",
    messagingSenderId: "159493123020",
    appId: "1:159493123020:web:bb6970d99ab291a79b4b69",
    measurementId: "G-0R06QCM54P"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

export default function App() {
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authError, setAuthError] = useState('');
  const [currentPage, setCurrentPage] = useState<PageType>('home');
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [myBids, setMyBids] = useState<Bid[]>([]);
  const [transactions, setTransactions] = useState<TransactionType[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [chatPartnerName, setChatPartnerName] = useState('Contact');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [aiPitchLoading, setAiPitchLoading] = useState(false);
  const [proposalPitch, setProposalPitch] = useState('');
  const [allPendingRequests, setAllPendingRequests] = useState<TransactionType[]>([]);
  const [pendingMilestones, setPendingMilestones] = useState<Bid[]>([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const selectedTask = useMemo(() => tasks.find(t => t.id === selectedTaskId) || null, [tasks, selectedTaskId]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      if (!user) {
        setLoading(false);
        setUserData(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authUser) return;

    const unsubUser = onSnapshot(doc(db, 'users', authUser.uid), (snap) => {
      if (snap.exists()) {
        setUserData({ id: snap.id, ...snap.data() } as User);
      }
      setLoading(false);
    });

    const unsubTasks = onSnapshot(query(collection(db, 'tasks'), orderBy('createdAt', 'desc')), (snap) => {
      setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() } as Task)));
    });

    const unsubBids = onSnapshot(query(collection(db, 'users', authUser.uid, 'bids'), orderBy('createdAt', 'desc')), (snap) => {
      setMyBids(snap.docs.map(d => ({ id: d.id, ...d.data() } as Bid)));
    });

    const unsubConv = onSnapshot(query(collection(db, 'conversations'), where('participants', 'array-contains', authUser.uid), orderBy('lastUpdatedAt', 'desc')), (snap) => {
      setConversations(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubNotif = onSnapshot(query(collection(db, 'users', authUser.uid, 'notifications'), orderBy('createdAt', 'desc'), limit(30)), (snap) => {
      setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() } as AppNotification)));
    });

    const unsubTx = onSnapshot(query(collection(db, 'users', authUser.uid, 'transactions'), orderBy('createdAt', 'desc'), limit(15)), (snap) => {
      setTransactions(snap.docs.map(d => ({ id: d.id, ...d.data() } as TransactionType)));
    });

    return () => {
      unsubUser(); unsubTasks(); unsubBids(); unsubConv(); unsubNotif(); unsubTx();
    };
  }, [authUser]);

  useEffect(() => {
    if (!userData?.isAdmin) return;
    const unsubAdminRequests = onSnapshot(query(collection(db, 'admin_verification_queue'), where('status', '==', 'PENDING'), orderBy('createdAt', 'desc')), (snap) => {
      setAllPendingRequests(snap.docs.map(d => ({ id: d.id, ...d.data() } as TransactionType)));
    });
    const unsubMilestones = onSnapshot(query(collection(db, 'admin_milestone_queue'), where('status', '==', 'submitted')), (snap) => {
      setPendingMilestones(snap.docs.map(d => ({ id: d.id, ...d.data() } as Bid)));
    });
    return () => { unsubAdminRequests(); unsubMilestones(); };
  }, [userData?.isAdmin]);

  useEffect(() => {
    if (!activeChatId) return;
    const unsubMessages = onSnapshot(query(collection(db, 'conversations', activeChatId, 'messages'), orderBy('timestamp', 'asc')), (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    return () => unsubMessages();
  }, [activeChatId]);

  const handleAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError('');
    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    try {
      if (authMode === 'signup') {
        const username = formData.get('username') as string;
        const firstName = formData.get('firstName') as string;
        const lastName = formData.get('lastName') as string;
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(doc(db, 'users', cred.user.uid), {
          username, firstName, lastName, email,
          balance: 0, credit: 0, isAdmin: false, createdAt: serverTimestamp(),
          unreadNotifications: 0, unreadMessages: 0
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) { setAuthError(err.message); }
  };

  const handleSignOut = () => signOut(auth);

  const markNotificationsAsRead = async () => {
    if (!authUser || !userData || userData.unreadNotifications === 0) return;
    await updateDoc(doc(db, 'users', authUser.uid), { unreadNotifications: 0 });
  };

  const handlePageChange = (page: PageType) => {
    if (page === 'notifications') {
      markNotificationsAsRead();
    }
    setCurrentPage(page);
  };

  const notifyUser = async (userId: string, title: string, message: string, type: 'FINANCE' | 'PROJECT' | 'SYSTEM') => {
    const notifRef = collection(db, 'users', userId, 'notifications');
    await addDoc(notifRef, {
      userId, title, message, type, read: false, createdAt: serverTimestamp()
    });
    await updateDoc(doc(db, 'users', userId), {
      unreadNotifications: increment(1)
    });
  };

  const openChatWithUser = async (targetUserId: string, targetName: string) => {
    if (!authUser || !userData) return;
    const convId = [authUser.uid, targetUserId].sort().join('_');
    const convRef = doc(db, 'conversations', convId);
    const convSnap = await getDoc(convRef);
    if (!convSnap.exists()) {
      await setDoc(convRef, {
        participants: [authUser.uid, targetUserId],
        participantNames: { [authUser.uid]: userData.firstName, [targetUserId]: targetName },
        lastMessage: 'Transmission established', lastUpdatedAt: serverTimestamp()
      });
    }
    setActiveChatId(convId);
    setChatPartnerName(targetName);
    setCurrentPage('messages');
  };

  const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeChatId || !authUser) return;
    const input = e.currentTarget.elements.namedItem('msg') as HTMLInputElement;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await addDoc(collection(db, 'conversations', activeChatId, 'messages'), {
      fromId: authUser.uid, text, timestamp: serverTimestamp(), read: false
    });
    await updateDoc(doc(db, 'conversations', activeChatId), {
      lastMessage: text, lastUpdatedAt: serverTimestamp()
    });
  };

  const handlePostJob = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authUser || !userData) return;
    const formData = new FormData(e.currentTarget);
    await addDoc(collection(db, 'tasks'), {
      title: formData.get('title'),
      category: formData.get('category'),
      description: formData.get('description'),
      budget: Number(formData.get('budget')),
      postedBy: authUser.uid,
      posterName: userData.firstName + ' ' + userData.lastName,
      createdAt: serverTimestamp(),
      bids: [],
      status: 'active'
    });
    setCurrentPage('home');
  };

  const handlePlaceBid = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authUser || !userData || !selectedTask) return;
    
    const formData = new FormData(e.currentTarget);
    const amount = Number(formData.get('amount'));
    const days = Number(formData.get('days'));
    const message = proposalPitch || (formData.get('message') as string);
    const fee = Math.floor(selectedTask.budget * 0.1);
    
    if (userData.credit < fee) {
      alert(`Insufficient credits. Platform fee required: ${fee} CR.`);
      return;
    }

    try {
      const bidId = `bid_${Date.now()}`;
      const bidData = {
        id: bidId,
        taskId: selectedTask.id,
        bidderId: authUser.uid,
        bidderName: userData.firstName + ' ' + userData.lastName,
        amount,
        days,
        message,
        status: 'pending',
        createdAt: new Date().toISOString(),
        taskTitle: selectedTask.title,
        clientName: selectedTask.posterName,
        description: selectedTask.description
      };

      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', authUser.uid);
        const taskRef = doc(db, 'tasks', selectedTask.id);
        const bidInUserRef = doc(db, 'users', authUser.uid, 'bids', bidId);

        transaction.update(userRef, { credit: increment(-fee) });
        transaction.set(bidInUserRef, bidData);
        transaction.update(taskRef, { bids: arrayUnion(bidData) });
      });

      await notifyUser(selectedTask.postedBy, "Proposal Alert", `${userData.firstName} has bid $${amount} on your task: ${selectedTask.title}`, 'PROJECT');
      alert("Proposal transmitted.");
      setProposalPitch('');
      setCurrentPage('projects');
    } catch (error) {
      console.error(error);
      alert("Communication error during transmission.");
    }
  };

  const handleWorkSubmission = async (bid: Bid) => {
    if (!authUser) return;
    try {
      const updatedBid = { ...bid, status: 'submitted', submissionText: 'Work completed and submitted for review.' };
      await updateDoc(doc(db, 'users', authUser.uid, 'bids', bid.id), { status: 'submitted' });
      await setDoc(doc(db, 'admin_milestone_queue', bid.id), { ...updatedBid, status: 'submitted', createdAt: serverTimestamp() });
      alert("Submission dispatched to terminal.");
    } catch (e) { console.error(e); }
  };

  const adminApproveRequest = async (tx: TransactionType) => {
    if (!userData?.isAdmin) return;
    try {
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', tx.userId);
        const userTxRef = doc(db, 'users', tx.userId, 'transactions', tx.id);
        const adminQueueRef = doc(db, 'admin_verification_queue', tx.id);
        if (tx.type === 'DEPOSIT') transaction.update(userRef, { balance: increment(tx.amount) });
        transaction.update(userTxRef, { status: 'COMPLETED' });
        transaction.update(adminQueueRef, { status: 'COMPLETED' });
      });
      await notifyUser(tx.userId, "Vault Update", `Your ${tx.type.toLowerCase()} request for $${Math.abs(tx.amount).toFixed(2)} was verified.`, 'FINANCE');
      alert("Operation finalized.");
    } catch (e) { console.error(e); }
  };

  const adminApproveMilestone = async (bid: Bid) => {
    if (!userData?.isAdmin) return;
    try {
      const txId = `pay_${Date.now()}`;
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', bid.bidderId);
        const bidRef = doc(db, 'users', bid.bidderId, 'bids', bid.id);
        const milestoneQueueRef = doc(db, 'admin_milestone_queue', bid.id);
        
        transaction.update(userRef, { balance: increment(bid.amount) });
        transaction.update(bidRef, { status: 'approved' });
        transaction.update(milestoneQueueRef, { status: 'approved' });
        
        transaction.set(doc(db, 'users', bid.bidderId, 'transactions', txId), {
          id: txId, userId: bid.bidderId, type: 'RECEIVE', amount: bid.amount,
          reference: `Payout for: ${bid.taskTitle}`, status: 'COMPLETED', createdAt: serverTimestamp()
        });
      });
      await notifyUser(bid.bidderId, "Capital Release", `Protocol finalized. $${bid.amount.toFixed(2)} released to your vault.`, 'FINANCE');
      alert("Payout authorized.");
    } catch (e) { console.error(e); }
  };

  const handleFundRequest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authUser) return;
    const formData = new FormData(e.currentTarget);
    const amount = Number(formData.get('amount'));
    const txId = `tx_${Date.now()}`;
    const txData = { id: txId, userId: authUser.uid, type: 'DEPOSIT', amount, reference: `M-Pesa ID: ${formData.get('ref')}`, status: 'PENDING', createdAt: serverTimestamp() };
    await setDoc(doc(db, 'users', authUser.uid, 'transactions', txId), txData);
    await setDoc(doc(db, 'admin_verification_queue', txId), txData);
    alert("Deposit request logged.");
    setCurrentPage('account');
  };

  const handleWithdraw = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authUser || !userData) return;
    const amount = Number(new FormData(e.currentTarget).get('amount'));
    if (amount > userData.balance) return alert("Insufficient liquid capital.");
    const txId = `tx_${Date.now()}`;
    const txData = { id: txId, userId: authUser.uid, type: 'WITHDRAW', amount: -amount, reference: `M-Pesa Withdrawal`, status: 'PENDING', createdAt: serverTimestamp() };
    await runTransaction(db, async (transaction) => {
      transaction.update(doc(db, 'users', authUser.uid), { balance: increment(-amount) });
      transaction.set(doc(db, 'users', authUser.uid, 'transactions', txId), txData);
      transaction.set(doc(db, 'admin_verification_queue', txId), txData);
    });
    alert("Withdrawal dispatched.");
    setCurrentPage('account');
  };

  const handleConvert = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authUser || !userData) return;
    const formData = new FormData(e.currentTarget);
    const amount = Number(formData.get('amount'));
    if (amount > userData.balance) return alert("Insufficient balance.");
    const creditsToAdd = amount * 10;
    const txId = `conv_${Date.now()}`;
    try {
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', authUser.uid);
        transaction.update(userRef, { balance: increment(-amount), credit: increment(creditsToAdd) });
        transaction.set(doc(db, 'users', authUser.uid, 'transactions', txId), {
          id: txId, userId: authUser.uid, type: 'CONVERT', amount: -amount, credits: creditsToAdd,
          reference: `Balance to Credit Conversion`, status: 'COMPLETED', createdAt: serverTimestamp()
        });
      });
      alert(`Conversion successful. Added ${creditsToAdd} CR.`);
      setCurrentPage('account');
    } catch (e) { console.error(e); }
  };

  const handleAiPitch = async () => {
    if (!selectedTask) return;
    setAiPitchLoading(true);
    try {
      const pitch = await geminiService.generateProposalAssistant(selectedTask.title, selectedTask.description);
      setProposalPitch(pitch);
    } finally { setAiPitchLoading(false); }
  };

  if (!authUser && !loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 overflow-hidden relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent opacity-50"></div>
        <div className="w-full max-w-md glass p-8 rounded-[2rem] shadow-2xl relative z-10 text-center">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg mb-6 rotate-3"><Layers className="text-slate-950 w-8 h-8" /></div>
            <h1 className="text-3xl font-black text-white italic tracking-tighter">FreelanceHub Pro</h1>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'signup' && (
              <div className="space-y-4">
                <input name="username" type="text" placeholder="Username" required className="w-full h-14 bg-slate-900 border border-slate-800 rounded-xl px-6 outline-none text-white font-bold" />
                <div className="grid grid-cols-2 gap-4">
                  <input name="firstName" type="text" placeholder="First Name" required className="w-full h-14 bg-slate-900 border border-slate-800 rounded-xl px-6 outline-none text-white font-bold" />
                  <input name="lastName" type="text" placeholder="Last Name" required className="w-full h-14 bg-slate-900 border border-slate-800 rounded-xl px-6 outline-none text-white font-bold" />
                </div>
              </div>
            )}
            <input name="email" type="email" placeholder="Contact Email" required className="w-full h-14 bg-slate-900 border border-slate-800 rounded-xl px-6 outline-none text-white font-bold" />
            <input name="password" type="password" placeholder="Passkey" required className="w-full h-14 bg-slate-900 border border-slate-800 rounded-xl px-6 outline-none text-white font-bold" />
            {authError && <p className="text-rose-500 text-xs font-bold text-center bg-rose-500/10 p-4 rounded-xl">{authError}</p>}
            <button type="submit" className="w-full h-16 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-xl text-lg shadow-xl shadow-emerald-500/20 active:scale-95 transition-all">{authMode === 'signin' ? 'Verify Identity' : 'Establish Profile'}</button>
          </form>
          <button onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')} className="mt-8 text-slate-500 hover:text-white text-[10px] font-black uppercase tracking-widest underline underline-offset-8">{authMode === 'signin' ? "Request Profile" : "Existing Lead"}</button>
        </div>
      </div>
    );
  }

  if (loading || !userData) return <div className="h-screen flex items-center justify-center bg-slate-950 text-emerald-500 font-black tracking-[1em] uppercase text-[10px] animate-pulse">Synchronizing Portals...</div>;

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-200 overflow-x-hidden no-scrollbar selection:bg-emerald-500/30">
      {/* Sidebar - Desktop Only */}
      <aside className="hidden lg:flex flex-col w-72 border-r border-slate-800/20 bg-slate-950 fixed h-full z-50">
        <div className="p-10 flex items-center gap-4">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center rotate-12 shadow-lg shadow-emerald-500/20"><Layers className="text-slate-950 w-6 h-6" /></div>
          <span className="text-xl font-black tracking-tighter text-white italic">HubPro</span>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          <button onClick={() => handlePageChange('home')} className={`flex items-center gap-4 w-full px-6 py-4 rounded-xl transition-all ${currentPage === 'home' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:bg-slate-900/40'}`}><LayoutDashboard className="w-5 h-5" /><span className="font-black text-[10px] uppercase tracking-widest">Marketplace</span></button>
          <button onClick={() => handlePageChange('projects')} className={`flex items-center gap-4 w-full px-6 py-4 rounded-xl transition-all ${currentPage === 'projects' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:bg-slate-900/40'}`}><Briefcase className="w-5 h-5" /><span className="font-black text-[10px] uppercase tracking-widest">My Deck</span></button>
          <button onClick={() => handlePageChange('messages')} className={`flex items-center gap-4 w-full px-6 py-4 rounded-xl relative transition-all ${currentPage === 'messages' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:bg-slate-900/40'}`}><MessageSquare className="w-5 h-5" /><span className="font-black text-[10px] uppercase tracking-widest">Messages</span></button>
          <button onClick={() => handlePageChange('notifications')} className={`flex items-center gap-4 w-full px-6 py-4 rounded-xl relative transition-all ${currentPage === 'notifications' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:bg-slate-900/40'}`}>
            <Bell className="w-5 h-5" />
            <span className="font-black text-[10px] uppercase tracking-widest">Alerts</span>
            {(userData.unreadNotifications || 0) > 0 && <span className="absolute right-6 bg-emerald-500 text-slate-950 text-[8px] px-1.5 py-0.5 rounded-full font-black animate-pulse">{(userData.unreadNotifications || 0)}</span>}
          </button>
          <button onClick={() => handlePageChange('account')} className={`flex items-center gap-4 w-full px-6 py-4 rounded-xl transition-all ${currentPage === 'account' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:bg-slate-900/40'}`}><Wallet className="w-5 h-5" /><span className="font-black text-[10px] uppercase tracking-widest">Vault</span></button>
          {userData.isAdmin && (
            <button onClick={() => handlePageChange('admin')} className={`flex items-center gap-4 w-full px-6 py-4 rounded-xl transition-all ${currentPage === 'admin' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-500 hover:bg-slate-900/40'}`}><ShieldCheck className="w-5 h-5" /><span className="font-black text-[10px] uppercase tracking-widest">Terminal</span></button>
          )}
        </nav>
        <div className="p-6 border-t border-slate-800/20 m-4 bg-slate-900/20 rounded-2xl flex items-center justify-between">
           <div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center font-black text-slate-950 shrink-0">{userData.firstName[0]}</div><p className="text-[10px] font-black text-white truncate uppercase">{userData.firstName}</p></div>
           <button onClick={handleSignOut} className="p-2 text-slate-600 hover:text-rose-500 transition-all"><LogOut className="w-4 h-4" /></button>
        </div>
      </aside>

      {/* Main Viewport */}
      <main className="flex-1 lg:ml-72 pb-16 lg:pb-0 overflow-x-hidden no-scrollbar">
        {/* Mobile Header: Page Title at top-left, Alert on Market only */}
        <header className="sticky top-0 z-40 w-full h-14 border-b border-slate-800/20 bg-slate-950/80 backdrop-blur-xl px-4 flex items-center justify-between lg:hidden">
          <div className="flex items-center">
            <h2 className="text-[10px] font-black text-white uppercase tracking-[0.3em] italic">{currentPage.replace('-', ' ')}</h2>
          </div>
          <div className="flex items-center">
            {currentPage === 'home' && (
              <button onClick={() => handlePageChange('notifications')} className="p-1.5 text-slate-400 relative active:scale-95 transition-all">
                <Bell className="w-5 h-5" />
                {(userData.unreadNotifications || 0) > 0 && <span className="absolute top-1 right-1 bg-emerald-500 text-slate-950 text-[7px] px-1 py-0.5 rounded-full font-black">{(userData.unreadNotifications || 0)}</span>}
              </button>
            )}
          </div>
        </header>

        <div className="p-4 lg:p-10 max-w-7xl mx-auto min-h-[calc(100vh-80px)] no-scrollbar">
          {/* Marketplace */}
          {currentPage === 'home' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 animate-in fade-in duration-500">
              {tasks.map(task => (
                <div key={task.id} onClick={() => { setSelectedTaskId(task.id); handlePageChange('task-detail'); }} className="group glass rounded-2xl p-6 border border-slate-800/10 hover:border-emerald-500/20 transition-all cursor-pointer flex flex-col h-full">
                  <div className="flex justify-between items-start mb-4">
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/5 text-[7px] font-black uppercase tracking-widest text-emerald-400 border border-emerald-500/10 italic">{task.category}</span>
                    <span className="text-lg font-black text-white italic tracking-tighter leading-none">${task.budget}</span>
                  </div>
                  <h3 className="text-base font-black text-white mb-2 tracking-tight group-hover:text-emerald-400 transition-colors">{task.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2 mb-6 flex-1 italic">{task.description}</p>
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800/20">
                    <div className="flex items-center gap-2 text-[8px] font-black uppercase text-slate-400">
                      <div className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-500">{task.posterName?.[0]}</div>
                      {task.posterName}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-800 group-hover:text-emerald-500 transition-all" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Account */}
          {currentPage === 'account' && (
            <div className="space-y-6 lg:space-y-10 animate-in fade-in no-scrollbar">
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 lg:gap-8">
                <div className="xl:col-span-2 p-6 lg:p-10 glass border border-slate-800/20 rounded-2xl shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/5 blur-[100px] rounded-full" />
                  <div className="mb-10 lg:mb-16 relative z-10">
                    <p className="text-slate-600 text-[8px] lg:text-[9px] font-black uppercase tracking-[0.5em] mb-3">Total Liquid Capital</p>
                    <h2 className="text-5xl lg:text-7xl font-black text-white tracking-tighter italic leading-none">${userData.balance.toFixed(2)}</h2>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-8 relative z-10">
                    <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 shadow-xl"><p className="text-slate-600 text-[8px] font-black uppercase tracking-widest mb-1">Credits</p><p className="text-2xl font-black text-white italic">{userData.credit} CR</p></div>
                    <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 shadow-xl flex items-center gap-3"><ShieldCheck className="w-6 h-6 text-emerald-500/40" /><p className="text-xs font-black text-emerald-400 uppercase tracking-widest">Verified</p></div>
                  </div>
                  <div className="flex flex-row gap-2 relative z-10">
                    <button onClick={() => handlePageChange('add-funds')} className="flex-1 h-12 bg-emerald-500 text-slate-950 rounded-xl flex items-center justify-center transition-all shadow-lg active:scale-95"><Plus className="w-5 h-5" /><span className="hidden sm:inline ml-2 text-[10px] font-black uppercase">Deposit</span></button>
                    <button onClick={() => handlePageChange('convert-funds')} className="flex-1 h-12 bg-slate-900/80 border border-slate-800 text-white rounded-xl flex items-center justify-center transition-all active:scale-95"><RefreshCcw className="w-5 h-5 text-emerald-400" /><span className="hidden sm:inline ml-2 text-[10px] font-black uppercase">Convert</span></button>
                    <button onClick={() => handlePageChange('withdraw')} className="flex-1 h-12 bg-slate-900/80 border border-slate-800 text-white rounded-xl flex items-center justify-center transition-all active:scale-95"><Banknote className="w-5 h-5 text-amber-500" /><span className="hidden sm:inline ml-2 text-[10px] font-black uppercase">Withdraw</span></button>
                  </div>
                </div>
                <div className="p-6 glass border border-slate-800/20 rounded-2xl flex flex-col max-h-[350px] no-scrollbar overflow-hidden">
                   <h3 className="text-[10px] font-black text-white italic tracking-tighter mb-4 flex items-center gap-3 uppercase"><History className="w-4 h-4 text-slate-600" /> Log</h3>
                   <div className="space-y-2 overflow-y-auto flex-1 no-scrollbar pr-1">
                    {transactions.map(tx => (
                      <div key={tx.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/40 border border-slate-900/60">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tx.amount > 0 ? 'bg-emerald-500/5 text-emerald-400' : 'bg-rose-500/5 text-rose-400'}`}>{tx.amount > 0 ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}</div>
                        <div className="flex-1 min-w-0"><p className="text-[8px] font-black text-white uppercase tracking-widest truncate">{tx.type}</p><p className={`text-[6px] font-black uppercase mt-0.5 ${tx.status === 'COMPLETED' ? 'text-emerald-500' : 'text-amber-500'}`}>{tx.status}</p></div>
                        <p className={`text-sm font-black tracking-tighter ${tx.amount > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{tx.amount > 0 ? '+' : ''}{tx.amount.toFixed(2)}</p>
                      </div>
                    ))}
                   </div>
                </div>
              </div>
            </div>
          )}

          {/* Operation Deck */}
          {currentPage === 'projects' && (
            <div className="space-y-6 animate-in fade-in duration-500 no-scrollbar">
              <h1 className="text-2xl font-black text-white italic tracking-tighter">Operation Deck</h1>
              <div className="grid grid-cols-1 gap-6">
                {myBids.length === 0 ? (
                  <div className="py-24 text-center glass rounded-2xl border border-slate-800/20 italic text-slate-700 font-bold uppercase tracking-widest text-[10px]">Zero active signals</div>
                ) : (
                  myBids.map(bid => (
                    <div key={bid.id} className="p-6 lg:p-8 glass border border-slate-800/10 rounded-2xl shadow-xl">
                      <div className="flex flex-col lg:flex-row justify-between items-start gap-6 mb-10">
                        <div className="flex-1">
                          <p className="text-emerald-500 font-black uppercase text-[7px] tracking-[0.4em] mb-1 italic">Active Protocol</p>
                          <h2 className="text-lg lg:text-2xl font-black text-white mb-4 tracking-tighter italic leading-tight">{bid.taskTitle}</h2>
                          <div className="flex items-center gap-3">
                             <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center font-black text-emerald-500 border border-slate-800 shrink-0">{bid.clientName?.[0]}</div>
                             <p className="text-[10px] font-black uppercase text-slate-400 truncate tracking-widest">{bid.clientName}</p>
                          </div>
                        </div>
                        <div className="lg:text-right shrink-0">
                          <p className="text-slate-600 text-[7px] font-black uppercase mb-1">Contract Value</p>
                          <span className="text-3xl lg:text-5xl font-black text-white tracking-tighter italic">${bid.amount}</span>
                        </div>
                      </div>

                      <div className="mb-10 status-line">
                         <div className="flex items-center justify-between gap-2 relative">
                            {STATUS_STEPS.map((step, i) => {
                              const statusOrder = ['pending', 'accepted', 'submitted', 'under-review', 'approved'];
                              const currentIdx = statusOrder.indexOf(bid.status);
                              const isActive = i === currentIdx;
                              const isDone = i < currentIdx;
                              return (
                                <div key={step.id} className="flex flex-col items-center gap-2 relative z-10 flex-1 group">
                                   <div className={`w-6 h-6 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center font-black text-[8px] lg:text-[10px] transition-all border shadow-lg ${isDone ? 'bg-emerald-500 border-emerald-400 text-slate-950' : isActive ? 'bg-slate-950 border-emerald-500 text-emerald-500 animate-pulse' : 'bg-slate-900 border-slate-800 text-slate-800'}`}>
                                     {isDone ? <Check className="w-4 h-4" /> : i+1}
                                   </div>
                                   <p className={`hidden lg:block text-[8px] font-black uppercase tracking-widest transition-colors ${isActive ? 'text-emerald-400' : isDone ? 'text-slate-400' : 'text-slate-800'}`}>{step.label}</p>
                                </div>
                              );
                            })}
                         </div>
                      </div>
                      
                      <div className="flex flex-col sm:flex-row gap-3">
                         <button onClick={() => openChatWithUser(bid.clientName === userData.firstName ? bid.bidderId : 'poster', bid.clientName || 'Lead')} className="lg:w-48 h-12 bg-slate-900 border border-slate-800 text-white rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center gap-2"><MessageSquare className="w-4 h-4" /> Connect</button>
                         {bid.status === 'accepted' && (
                           <button onClick={() => handleWorkSubmission(bid)} className="flex-1 h-12 bg-emerald-500 text-slate-950 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-95 transition-all shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-2"><UploadCloud className="w-4 h-4" /> Dispatch Assets</button>
                         )}
                         {bid.status === 'approved' && (
                           <div className="flex-1 flex items-center justify-center gap-2 text-emerald-500 font-black text-[9px] uppercase tracking-[0.3em] italic bg-emerald-500/5 rounded-xl border border-emerald-500/10"><Check className="w-4 h-4" /> Project Authorized</div>
                         )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Deposit Page */}
          {currentPage === 'add-funds' && (
             <div className="max-w-md mx-auto animate-in fade-in duration-500">
                <button onClick={() => handlePageChange('account')} className="flex items-center gap-2 text-slate-600 hover:text-white mb-6 text-[8px] font-black uppercase tracking-widest"><ArrowLeft className="w-3 h-3"/> Vault</button>
                <div className="glass rounded-2xl p-6 lg:p-10 border border-slate-800/10 shadow-2xl">
                   <h2 className="text-2xl font-black text-white mb-8 italic tracking-tighter">Vault Ingress</h2>
                   <div className="bg-emerald-500/5 p-6 rounded-xl mb-8 border border-emerald-500/10">
                      <p className="text-[8px] font-black text-emerald-500 uppercase tracking-[0.3em] mb-4">M-Pesa Ledger entry</p>
                      <p className="text-xs text-slate-400 italic">Buy Goods Till: <span className="text-white font-black">5429182</span></p>
                   </div>
                   <form onSubmit={handleFundRequest} className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-[8px] font-black uppercase text-slate-500 tracking-widest">Amount ($)</label>
                        <input name="amount" type="number" required placeholder="0.00" className="w-full h-12 bg-slate-950 border border-slate-900 rounded-lg px-4 text-white font-black text-2xl outline-none" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[8px] font-black uppercase text-slate-500 tracking-widest">M-Pesa Reference</label>
                        <input name="ref" type="text" required placeholder="REFERENCE ID" className="w-full h-12 bg-slate-950 border border-slate-900 rounded-lg px-4 text-white font-black text-xl uppercase outline-none" />
                      </div>
                      <button type="submit" className="w-full h-14 bg-emerald-500 text-slate-950 font-black rounded-xl shadow-xl uppercase tracking-widest text-[9px] active:scale-95 transition-all">Authorize Ingress</button>
                   </form>
                </div>
             </div>
          )}

          {/* Withdraw Page */}
          {currentPage === 'withdraw' && (
             <div className="max-w-md mx-auto animate-in fade-in duration-500">
                <button onClick={() => handlePageChange('account')} className="flex items-center gap-2 text-slate-600 hover:text-white mb-6 text-[8px] font-black uppercase tracking-widest"><ArrowLeft className="w-3 h-3"/> Vault</button>
                <div className="glass rounded-2xl p-6 lg:p-10 border border-slate-800/10 shadow-2xl">
                   <h2 className="text-2xl font-black text-white mb-8 italic tracking-tighter">Disburse Capital</h2>
                   <form onSubmit={handleWithdraw} className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-[8px] font-black uppercase text-slate-500 tracking-widest">Withdrawal Amount ($)</label>
                        <input name="amount" type="number" required placeholder="0.00" className="w-full h-12 bg-slate-950 border border-slate-900 rounded-lg px-4 text-white font-black text-2xl outline-none" />
                        <p className="text-[7px] text-slate-600 font-bold uppercase tracking-widest mt-1">Available: ${userData.balance.toFixed(2)}</p>
                      </div>
                      <button type="submit" className="w-full h-14 bg-emerald-500 text-slate-950 font-black rounded-xl shadow-xl uppercase tracking-widest text-[9px] active:scale-95 transition-all">Authorize Payout</button>
                   </form>
                </div>
             </div>
          )}

          {/* Convert Page */}
          {currentPage === 'convert-funds' && (
            <div className="max-w-md mx-auto animate-in fade-in duration-500">
               <button onClick={() => handlePageChange('account')} className="flex items-center gap-2 text-slate-600 hover:text-white mb-6 text-[8px] font-black uppercase tracking-widest transition-all"><ArrowLeft className="w-3 h-3"/> Vault</button>
               <div className="glass rounded-2xl p-6 lg:p-10 border border-slate-800/10 shadow-2xl">
                 <h2 className="text-2xl font-black text-white mb-8 italic tracking-tighter">Convert Capital</h2>
                 <div className="bg-emerald-500/5 p-5 rounded-xl mb-8 border border-emerald-500/10 flex items-center justify-between">
                    <div>
                       <p className="text-[8px] font-black text-emerald-500 uppercase tracking-widest mb-1">Exchange Rate</p>
                       <p className="text-xs text-white font-bold italic">$1.00 = 10.00 CR</p>
                    </div>
                    <Zap className="w-6 h-6 text-emerald-500 opacity-30" />
                 </div>
                 <form onSubmit={handleConvert} className="space-y-6">
                    <div className="space-y-2">
                       <label className="text-[8px] font-black uppercase text-slate-500 tracking-widest">Amount ($)</label>
                       <input name="amount" type="number" required placeholder="0.00" className="w-full h-12 bg-slate-950 border border-slate-900 rounded-lg px-4 text-white font-black text-2xl shadow-inner outline-none focus:ring-1 focus:ring-emerald-500/50" />
                       <p className="text-[7px] text-slate-600 font-bold uppercase tracking-widest mt-1">Available: ${userData.balance.toFixed(2)}</p>
                    </div>
                    <button type="submit" className="w-full h-14 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-xl shadow-xl shadow-emerald-500/20 uppercase tracking-widest text-[9px] active:scale-95 transition-all">Execute Conversion</button>
                 </form>
               </div>
            </div>
          )}

          {/* Task Detail */}
          {currentPage === 'task-detail' && selectedTask && (
             <div className="max-w-3xl mx-auto animate-in fade-in">
                <button onClick={() => handlePageChange('home')} className="flex items-center gap-2 text-slate-600 hover:text-white mb-6 text-[8px] font-black uppercase tracking-widest"><ArrowLeft className="w-3 h-3" /> Marketplace</button>
                <div className="glass rounded-2xl p-6 lg:p-10 border border-slate-800/10 shadow-2xl relative">
                   <div className="flex flex-col md:flex-row justify-between gap-6 mb-10">
                      <div className="flex-1">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/5 text-emerald-400 text-[7px] font-black uppercase tracking-widest mb-4 inline-block border border-emerald-500/10 italic">{selectedTask.category}</span>
                        <h1 className="text-3xl font-black text-white leading-tight mb-4 tracking-tighter italic">{selectedTask.title}</h1>
                        <p className="text-slate-500 text-[8px] font-black uppercase">Client: <span className="text-emerald-500">{selectedTask.posterName}</span></p>
                      </div>
                      <div className="md:text-right shrink-0">
                        <p className="text-slate-600 text-[7px] font-black uppercase mb-1">Max Allocation</p>
                        <p className="text-4xl font-black text-emerald-400 tracking-tighter italic leading-none">${selectedTask.budget}</p>
                      </div>
                   </div>
                   
                   <div className="bg-slate-950/40 p-6 rounded-xl border border-slate-900 shadow-inner mb-6 italic text-slate-400 leading-relaxed text-sm lg:text-base">
                      {selectedTask.description}
                   </div>

                   {/* Bidding Fee Display - Restored as requested */}
                   <div className="mb-10 p-4 bg-slate-950/60 border border-emerald-500/10 rounded-xl flex items-center justify-between">
                      <div className="flex flex-col">
                         <span className="text-[7px] font-black uppercase text-slate-500 tracking-widest">Protocol Entry Fee</span>
                         <span className="text-[6px] text-slate-600 font-bold italic tracking-tighter">Required for application deployment</span>
                      </div>
                      <span className="text-xl font-black text-emerald-500 italic">{Math.floor(selectedTask.budget * 0.1)} CR</span>
                   </div>

                   <div className="flex flex-row gap-2">
                      <button onClick={() => handlePageChange('bid')} className="flex-1 h-12 lg:h-14 bg-emerald-500 text-slate-950 font-black rounded-xl uppercase tracking-widest text-[8px] lg:text-[9px] active:scale-95 transition-all">Apply Engagement</button>
                      <button onClick={() => openChatWithUser(selectedTask.postedBy, selectedTask.posterName)} className="flex-1 h-12 lg:h-14 bg-slate-900 border border-slate-800 text-white font-black rounded-xl uppercase tracking-widest text-[8px] lg:text-[9px] active:scale-95 transition-all">Signal Dispatch</button>
                   </div>
                </div>
             </div>
          )}

          {/* Notifications Page */}
          {currentPage === 'notifications' && (
             <div className="max-w-2xl mx-auto space-y-2 animate-in fade-in duration-500 no-scrollbar">
                <h2 className="text-2xl font-black text-white mb-6 italic tracking-tighter">Activity Stream</h2>
                {notifications.length === 0 ? <div className="py-24 text-center glass rounded-2xl text-slate-700 uppercase tracking-widest text-[10px] font-black">Zero signal interrupts</div> :
                  notifications.map(n => (
                    <div key={n.id} className="p-4 glass border border-slate-800/10 rounded-xl flex gap-4 items-center">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${n.type === 'FINANCE' ? 'bg-amber-500/5 text-amber-400' : 'bg-emerald-500/5 text-emerald-400'}`}>{n.type === 'FINANCE' ? <Activity className="w-4 h-4" /> : <Target className="w-4 h-4" />}</div>
                      <div className="min-w-0 flex-1"><p className="text-[9px] font-black text-white uppercase tracking-widest truncate">{n.title}</p><p className="text-xs text-slate-500 italic truncate leading-tight">{n.message}</p></div>
                    </div>
                  ))
                }
             </div>
          )}

          {/* Other Views (Messages, Admin, etc.) - Consistency maintained */}
          {currentPage === 'messages' && (
             <div className="animate-in fade-in h-[75vh] flex flex-col no-scrollbar">
                {!activeChatId ? (
                   <div className="space-y-3">
                      <h2 className="text-2xl font-black text-white mb-6 italic tracking-tighter">Signals</h2>
                      {conversations.length === 0 ? <div className="py-24 text-center glass rounded-2xl italic text-slate-700 font-bold uppercase tracking-widest text-[10px]">Empty</div> :
                         conversations.map(conv => {
                           const otherId = conv.participants.find((p: string) => p !== authUser?.uid);
                           const name = conv.participantNames?.[otherId] || 'Agent';
                           return (
                             <button key={conv.id} onClick={() => { setActiveChatId(conv.id); setChatPartnerName(name); }} className="w-full glass p-4 rounded-xl flex items-center gap-4 border border-slate-800/10 transition-all text-left">
                                <div className="w-10 h-10 rounded-lg bg-slate-900 flex items-center justify-center font-black text-emerald-500 border border-slate-800">{name[0]}</div>
                                <div className="flex-1 min-w-0"><p className="text-[10px] font-black uppercase text-white truncate">{name}</p><p className="text-[8px] text-slate-500 truncate italic font-bold mt-0.5">{conv.lastMessage}</p></div>
                                <ChevronRight className="w-4 h-4 text-slate-800" />
                             </button>
                           )
                         })
                      }
                   </div>
                ) : (
                   <div className="flex-1 flex flex-col glass border border-slate-800/10 rounded-2xl overflow-hidden shadow-2xl">
                      <div className="p-4 border-b border-slate-800/20 flex items-center gap-4 bg-slate-950/20 backdrop-blur-md">
                         <button onClick={() => setActiveChatId(null)} className="p-1 text-slate-500 hover:text-white transition-all"><ArrowLeft className="w-5 h-5" /></button>
                         <h4 className="font-black text-white uppercase tracking-widest text-[10px]">{chatPartnerName}</h4>
                      </div>
                      <div className="flex-1 p-6 overflow-y-auto space-y-4 no-scrollbar">
                         {messages.map((m, i) => (
                            <div key={i} className={`flex ${m.fromId === authUser?.uid ? 'justify-end' : 'justify-start'}`}>
                               <div className={`max-w-[85%] p-4 rounded-xl text-xs ${m.fromId === authUser?.uid ? 'bg-emerald-500 text-slate-950 font-bold rounded-br-none shadow-lg' : 'bg-slate-900 text-slate-300 border border-slate-800 rounded-bl-none'}`}>{m.text}</div>
                            </div>
                         ))}
                         <div ref={chatEndRef} />
                      </div>
                      <form onSubmit={sendMessage} className="p-4 flex gap-3 bg-slate-950/20 border-t border-slate-800/20">
                         <input name="msg" type="text" placeholder="Draft protocol..." className="flex-1 h-10 bg-slate-900 border border-slate-800 rounded-lg px-4 outline-none text-white text-xs font-bold" />
                         <button type="submit" className="w-10 h-10 bg-emerald-500 text-slate-950 rounded-lg flex items-center justify-center shadow-lg active:scale-90 transition-all"><Send className="w-4 h-4" /></button>
                      </form>
                   </div>
                )}
             </div>
          )}

          {currentPage === 'admin' && userData.isAdmin && (
             <div className="space-y-6 animate-in fade-in duration-500 no-scrollbar">
                <h1 className="text-2xl font-black text-white italic tracking-tighter">Terminal Command</h1>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="glass p-6 rounded-2xl border border-slate-800/10 shadow-xl">
                    <h3 className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-6 flex items-center gap-3"><Activity className="w-4 h-4" /> Ledger Validation</h3>
                    <div className="space-y-2">
                       {allPendingRequests.length === 0 ? <div className="text-center py-10 italic text-slate-800 uppercase text-[9px]">Idle</div> :
                          allPendingRequests.map(tx => (
                             <div key={tx.id} className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl flex items-center justify-between gap-4">
                                <div><p className={`text-[8px] font-black uppercase ${tx.type === 'DEPOSIT' ? 'text-emerald-400' : 'text-amber-400'}`}>{tx.type}</p><h4 className="text-xs font-black text-white italic truncate max-w-[150px]">{tx.reference}</h4></div>
                                <div className="flex items-center gap-4"><p className="text-xl font-black text-white italic">${Math.abs(tx.amount).toFixed(2)}</p><button onClick={() => adminApproveRequest(tx)} className="h-8 px-4 bg-emerald-500 text-slate-950 font-black rounded-lg uppercase text-[8px] active:scale-95 transition-all">OK</button></div>
                             </div>
                          ))
                       }
                    </div>
                  </div>
                  <div className="glass p-6 rounded-2xl border border-slate-800/10 shadow-xl">
                    <h3 className="text-[10px] font-black text-cyan-500 uppercase tracking-widest mb-6 flex items-center gap-3"><FileCheck className="w-4 h-4" /> Release Auth</h3>
                    <div className="space-y-2">
                       {pendingMilestones.length === 0 ? <div className="text-center py-10 italic text-slate-800 uppercase text-[9px]">Idle</div> :
                          pendingMilestones.map(bid => (
                             <div key={bid.id} className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl flex items-center justify-between gap-4">
                                <div className="min-w-0 flex-1"><p className="text-[8px] font-black text-cyan-400 uppercase truncate">{bid.taskTitle}</p><h4 className="text-[9px] font-black text-slate-500 uppercase truncate">By: {bid.bidderName}</h4></div>
                                <div className="flex items-center gap-4"><p className="text-xl font-black text-white italic shrink-0">${bid.amount}</p><button onClick={() => adminApproveMilestone(bid)} className="h-8 px-4 bg-cyan-500 text-slate-950 font-black rounded-lg uppercase text-[8px] active:scale-95 transition-all shrink-0">RELEASE</button></div>
                             </div>
                          ))
                       }
                    </div>
                  </div>
                </div>
             </div>
          )}

          {/* Application Form */}
          {currentPage === 'bid' && selectedTask && (
             <div className="max-w-xl mx-auto animate-in slide-in-from-right-4 duration-500">
                <button onClick={() => handlePageChange('task-detail')} className="mb-6 text-slate-600 hover:text-white flex items-center gap-2 text-[8px] font-black uppercase tracking-widest"><ArrowLeft className="w-3 h-3"/> Back</button>
                <div className="glass rounded-2xl p-6 border border-slate-800/10 shadow-2xl">
                   <h2 className="text-2xl font-black text-white mb-8 italic tracking-tighter">Propose Engagement</h2>
                   <form onSubmit={handlePlaceBid} className="space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2"><label className="text-[8px] font-black uppercase text-slate-500">Rate ($)</label><input name="amount" type="number" required placeholder="0.00" className="w-full h-12 bg-slate-950 border border-slate-900 rounded-lg px-4 text-white font-black text-xl outline-none" /></div>
                        <div className="space-y-2"><label className="text-[8px] font-black uppercase text-slate-500">Days</label><input name="days" type="number" required placeholder="0" className="w-full h-12 bg-slate-950 border border-slate-900 rounded-lg px-4 text-white font-black text-xl outline-none" /></div>
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center"><label className="text-[8px] font-black uppercase text-slate-500">Pitch</label><button type="button" onClick={handleAiPitch} disabled={aiPitchLoading} className="text-[7px] font-black text-emerald-400 uppercase tracking-widest bg-emerald-500/5 px-2 py-1 rounded-lg border border-emerald-500/10">{aiPitchLoading ? 'Synthesizing...' : 'AI Assistant'}</button></div>
                        <textarea name="message" value={proposalPitch} onChange={(e) => setProposalPitch(e.target.value)} required rows={4} className="w-full bg-slate-950 border border-slate-900 rounded-xl p-4 text-slate-300 resize-none text-xs italic outline-none"></textarea>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/10 flex items-center justify-between"><p className="text-[7px] font-black uppercase text-slate-500">Entry Cost (10%)</p><p className="text-xl font-black text-emerald-500 italic">{Math.floor(selectedTask.budget * 0.1)} CR</p></div>
                      <button type="submit" className="w-full h-14 bg-emerald-500 text-slate-950 font-black rounded-xl uppercase tracking-widest text-[9px] active:scale-95 transition-all shadow-xl shadow-emerald-500/20">Submit Protocol</button>
                   </form>
                </div>
             </div>
          )}

          {/* Job Post */}
          {currentPage === 'post-job' && (
             <div className="max-w-xl mx-auto animate-in slide-in-from-top-4 duration-500">
                <button onClick={() => handlePageChange('home')} className="mb-6 text-slate-600 hover:text-white flex items-center gap-2 text-[8px] font-black uppercase tracking-widest"><ArrowLeft className="w-3 h-3"/> Back</button>
                <div className="glass rounded-2xl p-6 lg:p-10 border border-slate-800/10 shadow-2xl">
                   <h2 className="text-2xl font-black text-white mb-8 italic tracking-tighter">Deploy Task</h2>
                   <form onSubmit={handlePostJob} className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <select name="category" required className="w-full h-10 bg-slate-950 border border-slate-900 rounded-lg px-2 text-white font-bold text-[8px] appearance-none uppercase tracking-widest">{JOB_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}</select>
                        <input name="budget" type="number" required placeholder="Budget ($)" className="w-full h-10 bg-slate-950 border border-slate-900 rounded-lg px-3 text-white font-black text-lg outline-none" />
                      </div>
                      <input name="title" type="text" required placeholder="Protocol Name" className="w-full h-10 bg-slate-950 border border-slate-900 rounded-lg px-3 text-white font-bold text-xs outline-none" />
                      <textarea name="description" required rows={6} placeholder="Technical roadmap..." className="w-full bg-slate-950 border border-slate-900 rounded-xl p-3 text-slate-300 resize-none text-xs italic outline-none"></textarea>
                      <button type="submit" className="w-full h-14 bg-emerald-500 text-slate-950 font-black rounded-xl text-sm uppercase tracking-widest active:scale-95 transition-all shadow-xl shadow-emerald-500/20">Launch Signal</button>
                   </form>
                </div>
             </div>
          )}
        </div>
      </main>

      {/* Mobile Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-slate-950/95 backdrop-blur-3xl border-t border-slate-900/50 flex items-center justify-around px-2 z-50 shadow-[0_-8px_30px_rgb(0,0,0,0.5)]">
        <button onClick={() => handlePageChange('home')} className={`p-2 transition-all ${currentPage === 'home' ? 'text-emerald-400 scale-110' : 'text-slate-600'}`}><LayoutDashboard className="w-6 h-6" /></button>
        <button onClick={() => handlePageChange('projects')} className={`p-2 transition-all ${currentPage === 'projects' ? 'text-emerald-400 scale-110' : 'text-slate-600'}`}><Briefcase className="w-6 h-6" /></button>
        <button onClick={() => handlePageChange('post-job')} className="w-11 h-11 bg-emerald-500 rounded-xl flex items-center justify-center -mt-6 shadow-xl border-2 border-slate-950 active:scale-90 transition-all rotate-45"><Plus className="w-7 h-7 text-slate-950 -rotate-45" /></button>
        <button onClick={() => { setActiveChatId(null); handlePageChange('messages'); }} className={`p-2 relative transition-all ${currentPage === 'messages' ? 'text-emerald-400 scale-110' : 'text-slate-600'}`}><MessageSquare className="w-6 h-6" />{(userData.unreadMessages || 0) > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full border border-slate-950"></span>}</button>
        <button onClick={() => handlePageChange('account')} className={`p-2 transition-all ${currentPage === 'account' ? 'text-emerald-400 scale-110' : 'text-slate-600'}`}><Wallet className="w-6 h-6" /></button>
      </nav>
    </div>
  );
}
