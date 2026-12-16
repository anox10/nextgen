import { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import Overview from './pages/Overview';
import FoodMenu from './pages/FoodMenu';
import { TeacherLayout } from './components/TeacherLayout';
import { XeroxModal, FeesModal, CartModal, NotificationsModal, ProfileModal, CartItem } from './components/Modals';
import { AdminPanel } from './components/AdminPanel';
import { OwnerPanel } from './components/OwnerPanel';
import { StudentRecordsPanel } from './components/StudentRecordsPanel';
import Login from './components/Login';
import { apiRequest, AuthenticatedUser, clearAuthToken, getAuthToken } from './lib/api';

type StudentRecordsSection = 'orders' | 'payments' | 'expenses' | 'deadlines' | 'prints';
const STUDENT_RECORD_SECTIONS = new Set<string>(['orders', 'payments', 'expenses', 'deadlines', 'prints']);

function isStudentRecordsSection(section: string): section is StudentRecordsSection {
  return STUDENT_RECORD_SECTIONS.has(section);
}

export default function App() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeItem, setActiveItem] = useState<string>('food');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [actionError, setActionError] = useState('');

  const [xeroxOpen, setXeroxOpen] = useState(false);
  const [feesOpen, setFeesOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      setAuthLoading(false);
      return () => { active = false; };
    }

    apiRequest<{ user: AuthenticatedUser }>('/api/auth/me')
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error: Error) => {
        clearAuthToken();
        if (active) setActionError(`Your session could not be restored: ${error.message}`);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => { active = false; };
  }, []);

  const handleAddToCart = (newItem: CartItem) => {
    setCartItems((previous) => {
      const existing = previous.find((item) => item.id === newItem.id);
      if (existing) {
        return previous.map((item) => item.id === newItem.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...previous, newItem];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setCartItems((previous) => previous
      .map((item) => item.id === id ? { ...item, qty: item.qty + delta } : item)
      .filter((item) => item.qty > 0));
  };

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);

  const handleSidebarClick = (id: string) => {
    if (id === 'cart') return setCartOpen(true);
    if (id === 'fees') return setFeesOpen(true);
    if (id === 'xerox') return setXeroxOpen(true);
    if (id === 'notifications') return setNotifOpen(true);
    setActiveItem(id);
  };

  const handleQuickAction = (action: string) => {
    if (action === 'Order food') setActiveItem('menu');
    if (action === 'Request Xerox') setXeroxOpen(true);
    if (action === 'View fees') setFeesOpen(true);
    if (action === 'View orders') setActiveItem('orders');
    if (action === 'View payments') setActiveItem('payments');
    if (action === 'View deadlines') setActiveItem('deadlines');
  };

  const handleLogin = (authenticatedUser: AuthenticatedUser) => {
    setUser(authenticatedUser);
    setActiveItem('food');
    setActionError('');
  };

  const handleLogout = () => {
    clearAuthToken();
    setUser(null);
    setActiveItem('food');
    setCartItems([]);
    setXeroxOpen(false);
    setFeesOpen(false);
    setCartOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  };

  const handleCheckout = async () => {
    await apiRequest('/api/campus/orders', {
      method: 'POST',
      body: JSON.stringify({
        items: cartItems.map(({ id, name, price, qty }) => ({ id, name, price, qty })),
      }),
    });
    setCartItems([]);
  };

  const handlePrintRequest = async (request: {
    documentName: string;
    pages: number;
    colorMode: 'bw' | 'color';
    binding: boolean;
    note: string;
  }) => {
    await apiRequest('/api/campus/print-requests', {
      method: 'POST',
      body: JSON.stringify({
        document_name: request.documentName,
        pages: request.pages,
        color_mode: request.colorMode,
        binding: request.binding,
        note: request.note,
      }),
    });
  };

  const handleFeePaymentRequest = async (amount: number) => {
    await apiRequest('/api/campus/fee-payment-requests', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  };

  if (authLoading) {
    return <div className="min-h-screen bg-cream flex items-center justify-center text-soft">Checking your account…</div>;
  }

  if (!user) {
    return (
      <>
        {actionError && <p role="alert" className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 shadow">{actionError}</p>}
        <Login onLogin={handleLogin} />
      </>
    );
  }

  if (user.role === 'teacher') {
    return (
      <TeacherLayout
        onLogout={handleLogout}
        fullName={user.full_name}
        email={user.email}
        onProfileUpdated={(fullName) => setUser((currentUser) => currentUser ? { ...currentUser, full_name: fullName } : currentUser)}
      />
    );
  }
  if (user.role === 'admin') {
    return <AdminPanel user={user} onLogout={handleLogout} />;
  }
  if (user.role === 'owner') {
    return <OwnerPanel user={user} onLogout={handleLogout} />;
  }

  return (
    <div className="min-h-screen bg-cream">
      <Sidebar
        activeItem={activeItem}
        onItemClick={handleSidebarClick}
        onProfileClick={() => setProfileOpen(true)}
        onBellClick={() => setNotifOpen(true)}
        cartCount={totalCartCount}
        onLogout={handleLogout}
        userName={user.full_name}
        userRole={user.role}
      />

      {actionError && (
        <div role="alert" className="fixed top-4 right-4 z-40 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 shadow">
          {actionError}
          <button onClick={() => setActionError('')} className="ml-3 font-semibold underline">Dismiss</button>
        </div>
      )}

      {(activeItem === 'food' || activeItem === 'overview') && (
        <Overview
          userName={user.full_name}
          onQuickAction={handleQuickAction}
          onOpenFees={() => setFeesOpen(true)}
          onOpenXerox={() => setXeroxOpen(true)}
          onOpenNotif={() => setNotifOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />
      )}
      {activeItem === 'menu' && (
        <FoodMenu
          onAddToCart={handleAddToCart}
          cartCount={totalCartCount}
          onOpenCart={() => setCartOpen(true)}
        />
      )}
      {isStudentRecordsSection(activeItem) && (
        <StudentRecordsPanel
          section={activeItem}
          onOpenFees={() => setFeesOpen(true)}
          onOpenPrint={() => setXeroxOpen(true)}
          onOpenMenu={() => setActiveItem('menu')}
        />
      )}

      <XeroxModal isOpen={xeroxOpen} onClose={() => setXeroxOpen(false)} onSubmit={handlePrintRequest} />
      <FeesModal isOpen={feesOpen} onClose={() => setFeesOpen(false)} onPaySuccess={handleFeePaymentRequest} />
      <CartModal
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateQty}
        onCheckout={handleCheckout}
      />
      <NotificationsModal isOpen={notifOpen} onClose={() => setNotifOpen(false)} />
      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        fullName={user.full_name}
        email={user.email}
        role={user.role}
        onProfileUpdated={(fullName) => setUser((currentUser) => currentUser ? { ...currentUser, full_name: fullName } : currentUser)}
      />
    </div>
  );
}
