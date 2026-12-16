import { Home, Utensils, Printer as Print, ShoppingCart, Package, FileText, CreditCard, BarChart3, Clock, Bell, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface SidebarProps {
  activeItem?: string;
  onItemClick?: (id: string) => void;
  onProfileClick?: () => void;
  onBellClick?: () => void;
  onLogout?: () => void;
  cartCount?: number;
  userName?: string;
  userRole?: string;
}

const NAV_STORE = [
  { id: 'food', label: 'Home', icon: Home },
  { id: 'menu', label: 'Campus Menu', icon: Utensils },
  { id: 'xerox', label: 'Xerox / Print', icon: Print },
  { id: 'prints', label: 'My Print Requests', icon: Print },
  { id: 'cart', label: 'My Cart', icon: ShoppingCart },
  { id: 'orders', label: 'My Orders', icon: Package },
];

const NAV_SPACE = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'fees', label: 'Fees & invoices', icon: FileText },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', icon: BarChart3 },
  { id: 'deadlines', label: 'Deadlines', icon: Clock },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export function Sidebar({
  activeItem = 'food',
  onItemClick,
  onProfileClick,
  onLogout,
  cartCount = 0,
  userName = 'Demo Student',
  userRole = 'student',
}: SidebarProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  const selectItem = (id: string) => {
    onItemClick?.(id);
    setMobileNavOpen(false);
  };

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between bg-slate-panel px-4 shadow-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta text-lg font-bold text-white">C</div>
          <span className="font-serif text-lg font-bold text-white">Campus OS</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen((open) => !open)}
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-controls="student-navigation"
          aria-expanded={mobileNavOpen}
          className="rounded-lg p-2 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {mobileNavOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}
      <aside id="student-navigation" aria-label="Student navigation" className={`fixed left-0 top-0 z-50 flex h-dvh w-72 max-w-[90vw] flex-col overflow-y-auto bg-slate-dark text-white shadow-xl transition-transform duration-200 motion-reduce:transition-none lg:h-full lg:w-72 lg:max-w-none lg:translate-x-0 ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      {/* Logo Header */}
      <div className="flex items-center gap-3 px-6 py-6 bg-slate-panel border-b border-white/10 shrink-0">
        <div className="w-9 h-9 bg-terracotta rounded-xl flex items-center justify-center font-bold text-lg text-white shadow-md">
          C
        </div>
        <div>
          <div className="font-serif text-xl font-bold tracking-tight text-white">Campus OS</div>
          <div className="text-[10px] text-white/50 tracking-wider uppercase font-medium">YOUR CAMPUS, IN ORDER</div>
        </div>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-6">
        {/* Campus Store */}
        <div>
          <div className="text-[10px] text-white/40 uppercase tracking-widest mb-3 px-3 font-bold">
            Campus Store
          </div>
          <div className="space-y-1">
            {NAV_STORE.map((item) => {
              const isActive = activeItem === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectItem(item.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-terracotta text-white shadow-md'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className="w-5 h-5 opacity-80" />
                    <span>{item.label}</span>
                  </div>
                  {item.id === 'cart' && cartCount > 0 && (
                    <span className="w-5 h-5 rounded-full bg-sage text-white text-xs flex items-center justify-center font-bold">
                      {cartCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Student Space */}
        <div>
          <div className="text-[10px] text-white/40 uppercase tracking-widest mb-3 px-3 font-bold">
            Student Space
          </div>
          <div className="space-y-1">
            {NAV_SPACE.map((item) => {
              const isActive = activeItem === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectItem(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-terracotta text-white shadow-md'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <item.icon className="w-5 h-5 opacity-80" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Footer tagline & User Profile */}
      <div className="p-4 border-t border-white/10 bg-slate-dark shrink-0">
        <div className="text-xs text-white/50 italic px-2 mb-4">
          ✨ Take it one thing at a time.<br />
          <span className="not-italic text-[11px] text-white/30">Campus tasks, kept together.</span>
        </div>
        <button
          onClick={() => { onProfileClick?.(); setMobileNavOpen(false); }}
          className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors text-left mb-3"
        >
          <div className="w-9 h-9 rounded-full bg-lavender/30 border border-lavender/50 flex items-center justify-center font-bold text-xs text-white">
            DS
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-white truncate">{userName}</div>
            <div className="text-xs text-white/50 truncate">{userRole} account</div>
          </div>
          <div className="text-white/40 text-xs">▾</div>
        </button>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-red-500/20 hover:border-red-500/50 transition-colors text-left text-red-400"
        >
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Sign out</span>
        </button>
      </div>
      </aside>
    </>
  );
}
