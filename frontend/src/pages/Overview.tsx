import { useEffect, useMemo, useState } from 'react';
import { Bell, ChevronRight, CreditCard, Printer, ShoppingCart, Utensils } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Deadline } from '../components/Deadline';
import { GraduationIllustration } from '../components/GraduationIllustration';

interface Order {
  id: string;
  order_number: string;
  amount: number | string;
  currency: string;
  status: string;
  created_at: string;
}

interface Expense {
  id: string;
  category: string;
  amount: number | string;
  currency: string;
  expense_date: string;
  description: string | null;
}

interface DeadlineRecord {
  id: string;
  title: string;
  due_date: string;
  status: string;
}

interface FeeRequest {
  id: string;
  amount: number | string;
  status: string;
  created_at: string;
}

interface PrintRequest {
  id: string;
  document_name: string;
  status: string;
  created_at: string;
}

interface Activity {
  id: string;
  title: string;
  subtitle: string;
  status: string;
  date: string;
}

interface OverviewData {
  orders: Order[];
  expenses: Expense[];
  deadlines: DeadlineRecord[];
  payments: FeeRequest[];
  prints: PrintRequest[];
}

const QUICK_ACTIONS = [
  { label: 'Order food', icon: Utensils, action: 'Order food' },
  { label: 'Request print', icon: Printer, action: 'Request Xerox' },
  { label: 'View payments', icon: CreditCard, action: 'View payments' },
  { label: 'View deadlines', icon: Bell, action: 'View deadlines' },
];

function formatAmount(value: number | string, currency: string) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(value));
}

export default function Overview({
  userName = 'Student',
  onQuickAction = () => {},
  onOpenFees = () => {},
  onOpenXerox = () => {},
  onOpenNotif = () => {},
  onOpenProfile = () => {},
}: {
  userName?: string;
  onQuickAction?: (action: string) => void;
  onOpenFees?: () => void;
  onOpenXerox?: () => void;
  onOpenNotif?: () => void;
  onOpenProfile?: () => void;
} = {}) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const firstName = userName.split(/\s+/)[0] || 'there';
  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ orders: Order[] }>('/api/orders?limit=10'),
      apiRequest<{ expenses: Expense[] }>('/api/expenses?limit=10'),
      apiRequest<{ deadlines: DeadlineRecord[] }>('/api/deadlines?limit=10'),
      apiRequest<{ requests: FeeRequest[] }>('/api/campus/fee-payment-requests'),
      apiRequest<{ requests: PrintRequest[] }>('/api/campus/print-requests'),
    ])
      .then(([orders, expenses, deadlines, payments, prints]) => {
        if (active) setData({
          orders: orders.orders,
          expenses: expenses.expenses,
          deadlines: deadlines.deadlines,
          payments: payments.requests,
          prints: prints.requests,
        });
      })
      .catch((loadError: Error) => {
        if (active) setError(`Could not load your overview: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const activities = useMemo(() => {
    if (!data) return [];
    const items: Activity[] = [
      ...data.orders.map((order) => ({
        id: `order-${order.id}`,
        title: `Order ${order.order_number}`,
        subtitle: formatAmount(order.amount, order.currency || 'INR'),
        status: order.status,
        date: order.created_at,
      })),
      ...data.expenses.map((expense) => ({
        id: `expense-${expense.id}`,
        title: `${expense.category} expense`,
        subtitle: expense.description || formatAmount(expense.amount, expense.currency || 'INR'),
        status: 'recorded',
        date: expense.expense_date,
      })),
      ...data.deadlines.map((deadline) => ({
        id: `deadline-${deadline.id}`,
        title: deadline.title,
        subtitle: `Due ${new Date(deadline.due_date).toLocaleDateString()}`,
        status: deadline.status,
        date: deadline.due_date,
      })),
      ...data.payments.map((request) => ({
        id: `payment-${request.id}`,
        title: 'Fee payment request',
        subtitle: formatAmount(request.amount, 'INR'),
        status: request.status,
        date: request.created_at,
      })),
      ...data.prints.map((request) => ({
        id: `print-${request.id}`,
        title: `Print request: ${request.document_name}`,
        subtitle: 'Campus print centre',
        status: request.status,
        date: request.created_at,
      })),
    ];
    return items
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 4);
  }, [data]);

  const nextDeadline = data?.deadlines
    .filter((deadline) => deadline.status !== 'completed' && new Date(deadline.due_date).getTime() >= Date.now())
    .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())[0];
  const metrics = [
    { title: 'Pending orders', value: data ? data.orders.filter((order) => order.status === 'pending').length.toString() : '—', detail: 'Your active food orders', icon: ShoppingCart },
    { title: 'Total expenses', value: data ? formatAmount(data.expenses.reduce((total, expense) => total + Number(expense.amount), 0), 'INR') : '—', detail: 'From your recent records', icon: CreditCard },
    { title: 'Upcoming deadlines', value: data ? data.deadlines.filter((deadline) => deadline.status !== 'completed' && new Date(deadline.due_date).getTime() >= Date.now()).length.toString() : '—', detail: 'Not marked complete', icon: Bell },
    { title: 'Payment requests', value: data ? data.payments.length.toString() : '—', detail: 'Requests recorded', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-cream flex justify-center">
      <main className="mx-auto ml-0 w-full max-w-[1400px] px-4 pb-6 pt-20 sm:px-6 lg:ml-72 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-terracotta font-semibold mb-1">
              CAMPUS OS · {new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date())}
            </div>
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-ink leading-tight">{greeting}, {firstName}.</h1>
            <p className="text-soft mt-1">Here’s an overview of your campus activity.</p>
          </div>
          <div className="flex items-center gap-4">
            <button aria-label="Notifications" onClick={onOpenNotif} className="relative cursor-pointer p-2.5 rounded-full bg-white border border-stone/60 hover:bg-stone/20 shadow-sm transition-colors">
              <Bell className="w-5 h-5 text-ink" />
            </button>
            <button onClick={onOpenProfile} className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white border border-stone/60 cursor-pointer hover:bg-stone/10 shadow-sm transition-colors">
              <div className="w-6 h-6 rounded-full bg-lavender/30 border border-lavender/50 flex items-center justify-center text-[10px] font-bold text-ink">{initials}</div>
              <span className="max-w-[48vw] truncate text-sm font-medium text-ink sm:max-w-none">{userName}</span>
              <span className="text-xs text-soft">▾</span>
            </button>
          </div>
        </div>

        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <div className="relative overflow-hidden rounded-2xl mb-8 h-64 lg:h-80 bg-slate-dark shadow-md">
          <div className="absolute inset-0 bg-[url('/images/campus.jpg')] bg-cover bg-center opacity-60" />
          <div className="relative z-10 absolute top-0 left-0 max-w-[82%] pl-5 pt-6 text-left text-white drop-shadow-lg sm:max-w-[70%] sm:pl-10 sm:pt-10 lg:max-w-[60%] lg:pl-14 lg:pt-14">
            <h2 className="font-serif text-3xl md:text-4xl font-bold mb-2">Campus life, simplified.</h2>
            <p className="text-white/90 text-sm md:text-base">Food ordering, print requests and student finances — organised in one place.</p>
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/20" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div key={metric.title} className="stat-card">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-stone/20 flex items-center justify-center"><Icon className="w-5 h-5 text-terracotta" /></div>
                  <p className="text-sm font-medium text-soft">{metric.title}</p>
                </div>
                <div className="text-3xl font-serif font-bold text-ink mb-1">{loading ? '…' : metric.value}</div>
                <p className="text-sm text-soft">{metric.detail}</p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
          <section className="lg:col-span-7">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl font-bold text-ink">Recent activity</h2>
              <button onClick={() => onQuickAction('View orders')} className="text-xs font-medium text-terracotta flex items-center gap-1 hover:underline">
                View orders <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="stat-card p-2 divide-y divide-stone/30">
              {loading && <p className="p-4 text-sm text-soft">Loading activity…</p>}
              {!loading && activities.length === 0 && <p className="p-4 text-sm text-soft">No campus activity yet.</p>}
              {!loading && activities.map((activity) => (
                <div key={activity.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{activity.title}</p>
                    <p className="text-xs text-soft">{activity.subtitle} · {new Date(activity.date).toLocaleDateString()}</p>
                  </div>
                  <span className="status-badge border shrink-0 capitalize">{activity.status}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5">
            <div className="stat-card p-6 relative overflow-hidden">
              <h2 className="font-serif text-xl font-bold text-ink mb-1">Quick actions</h2>
              <p className="text-xs text-soft mb-4">Get things done in a few clicks.</p>
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="flex-1 space-y-2.5">
                  {QUICK_ACTIONS.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.label}
                        onClick={() => {
                          if (action.action === 'Order food') onQuickAction(action.action);
                          else if (action.action === 'Request Xerox') onOpenXerox();
                          else if (action.action === 'View payments') onQuickAction(action.action);
                          else onQuickAction(action.action);
                        }}
                        className="w-full text-left quick-action"
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-xs font-medium">{action.label}</span>
                      </button>
                    );
                  })}
                  <button onClick={onOpenFees} className="w-full text-left quick-action">
                    <CreditCard className="w-4 h-4" /><span className="text-xs font-medium">Request fee payment</span>
                  </button>
                </div>
                <div className="w-32 flex items-center justify-center shrink-0"><GraduationIllustration /></div>
              </div>
              <div className="mt-4 pt-4 border-t border-stone/30">
                {nextDeadline
                  ? <Deadline label="Next deadline" date={nextDeadline.due_date} />
                  : <p className="text-sm text-soft">{loading ? 'Checking deadlines…' : 'No upcoming deadlines.'}</p>}
              </div>
            </div>
          </section>
        </div>

        <div className="relative overflow-hidden rounded-2xl p-8 lg:p-10 bg-sage-light/60 border border-sage/20 flex flex-col md:flex-row items-center gap-6 shadow-sm">
          <div className="w-16 h-16 rounded-xl bg-white/80 border border-sage/30 flex items-center justify-center text-2xl shrink-0 shadow-sm">🏛️</div>
          <div className="flex-1 text-center md:text-left">
            <h2 className="font-serif text-2xl font-bold text-ink mb-1">Campus, made simpler.</h2>
            <p className="text-sm text-soft">Food ordering, print requests and student finances — organised in one place.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
