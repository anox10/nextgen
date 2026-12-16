import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiDownload, apiRequest, AuthenticatedUser } from '../lib/api';

type OwnerKind = 'canteen_owner' | 'xerox_owner';
type QueueStatus = 'pending' | 'preparing' | 'processing' | 'ready' | 'completed' | 'rejected';

interface QueueRecord {
  id: string;
  order_number?: string;
  document_name?: string;
  customer: string;
  customer_email: string;
  amount?: number | string;
  total?: number | string;
  status: QueueStatus;
  description?: string | null;
  pages?: number;
  color_mode?: 'bw' | 'color';
  binding?: boolean;
  note?: string;
  has_document?: boolean;
  created_at: string;
}

interface MenuItem {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  price: number | string;
  available: boolean;
}

const money = (amount: number | string | undefined) => `₹${Number(amount || 0).toFixed(2)}`;
const timeLabel = (value: string) => new Date(value).toLocaleString();

export function ServiceOwnerPanel({ user, onLogout, kind }: { user: AuthenticatedUser; onLogout: () => void; kind: OwnerKind }) {
  const isCanteen = kind === 'canteen_owner';
  const [orders, setOrders] = useState<QueueRecord[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tab, setTab] = useState<'active' | 'completed' | 'menu'>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadQueue = useCallback(async () => {
    setError('');
    try {
      if (isCanteen) {
        const [{ orders: result }, { items }] = await Promise.all([
          apiRequest<{ orders: QueueRecord[] }>('/api/service-owners/canteen/orders'),
          apiRequest<{ items: MenuItem[] }>('/api/service-owners/menu'),
        ]);
        setOrders(result);
        setMenu(items);
      } else {
        const { jobs } = await apiRequest<{ jobs: QueueRecord[] }>('/api/service-owners/xerox/jobs');
        setOrders(jobs);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load the work queue.');
    } finally {
      setLoading(false);
    }
  }, [isCanteen]);

  useEffect(() => {
    void loadQueue();
    const timer = window.setInterval(() => void loadQueue(), 30000);
    return () => window.clearInterval(timer);
  }, [loadQueue]);

  const changeStatus = async (record: QueueRecord, status: QueueStatus) => {
    setBusyId(record.id);
    setError('');
    setNotice('');
    try {
      if (isCanteen) {
        await apiRequest(`/api/service-owners/canteen/orders/${record.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      } else {
        await apiRequest(`/api/service-owners/xerox/jobs/${record.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      }
      setNotice(isCanteen ? `Order #${record.order_number} updated.` : 'Print request updated.');
      await loadQueue();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update this request.');
    } finally {
      setBusyId('');
    }
  };

  const updateMenuItem = async (event: FormEvent<HTMLFormElement>, item: MenuItem) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusyId(item.id);
    setError('');
    try {
      await apiRequest(`/api/service-owners/menu/${item.id}`, {
        method: 'PATCH', body: JSON.stringify({ price: Number(data.get('price')), available: data.get('available') === 'on' }),
      });
      setNotice(`${item.name} saved. Students will see the updated menu.`);
      await loadQueue();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update this menu item.');
    } finally { setBusyId(''); }
  };

  const downloadDocument = async (record: QueueRecord) => {
    try {
      const file = await apiDownload(`/api/campus/print-requests/${record.id}/document`);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = record.document_name || 'print-document';
      link.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Could not download the attached file.');
    }
  };

  const activeOrders = orders.filter((order) => !['completed', 'rejected'].includes(order.status));
  const finishedOrders = orders.filter((order) => ['completed', 'rejected'].includes(order.status));
  const visibleOrders = tab === 'completed' ? finishedOrders : activeOrders;

  return (
    <main className="min-h-screen bg-cream px-4 py-6 sm:px-6 lg:ml-72 lg:px-10 lg:py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-terracotta">Campus OS · Owner workspace</p>
          <h1 className="font-serif text-3xl font-bold text-ink sm:text-4xl">{isCanteen ? 'Canteen orders' : 'Xerox requests'}</h1>
          <p className="mt-1 text-sm text-soft">{user.full_name} · {user.email}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void loadQueue()} className="rounded-xl border border-stone bg-white px-4 py-2 text-sm font-semibold text-ink">Refresh</button>
          <button type="button" onClick={onLogout} className="rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white">Sign out</button>
        </div>
      </header>

      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="stat-card"><p className="text-sm text-soft">New requests</p><p className="mt-2 font-serif text-3xl font-bold text-ink">{orders.filter((order) => order.status === 'pending').length}</p></div>
        <div className="stat-card"><p className="text-sm text-soft">In progress</p><p className="mt-2 font-serif text-3xl font-bold text-ink">{orders.filter((order) => ['preparing', 'processing'].includes(order.status)).length}</p></div>
        <div className="stat-card"><p className="text-sm text-soft">Ready for pickup</p><p className="mt-2 font-serif text-3xl font-bold text-ink">{orders.filter((order) => order.status === 'ready').length}</p></div>
      </section>

      {(error || notice) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl p-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>{error || notice}</p>}

      <nav className="mb-4 flex gap-2" aria-label="Owner sections">
        <button type="button" onClick={() => setTab('active')} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === 'active' ? 'bg-terracotta text-white' : 'bg-white text-ink'}`}>Active ({activeOrders.length})</button>
        <button type="button" onClick={() => setTab('completed')} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === 'completed' ? 'bg-terracotta text-white' : 'bg-white text-ink'}`}>Completed ({finishedOrders.length})</button>
        {isCanteen && <button type="button" onClick={() => setTab('menu')} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === 'menu' ? 'bg-terracotta text-white' : 'bg-white text-ink'}`}>Menu</button>}
      </nav>

      {tab === 'menu' && isCanteen ? (
        <section className="space-y-3">
          {menu.map((item) => <form key={item.id} onSubmit={(event) => void updateMenuItem(event, item)} className="stat-card flex flex-wrap items-center gap-4">
            <span className="text-3xl" aria-hidden="true">{item.emoji}</span>
            <div className="min-w-36 flex-1"><h2 className="font-semibold text-ink">{item.name}</h2><p className="text-sm text-soft">{item.subtitle}</p></div>
            <label className="text-sm">Price (₹)<input name="price" type="number" min="1" step="0.01" defaultValue={Number(item.price)} className="login-input mt-1 w-32" required /></label>
            <label className="flex items-center gap-2 text-sm"><input name="available" type="checkbox" defaultChecked={item.available} /> Available to order</label>
            <button disabled={busyId === item.id} className="rounded-xl bg-sage px-4 py-2 text-sm font-semibold text-white">Save</button>
          </form>)}
          {!menu.length && <p className="stat-card text-sm text-soft">No menu items yet.</p>}
        </section>
      ) : (
        <section className="space-y-4">
          {loading && <p className="stat-card text-sm text-soft">Loading requests…</p>}
          {!loading && !visibleOrders.length && <p className="stat-card text-sm text-soft">No {tab === 'completed' ? 'completed' : 'active'} requests yet. New submissions will appear here automatically.</p>}
          {visibleOrders.map((record) => {
            let foodItems: Array<{ name: string; qty: number; price: number }> = [];
            if (isCanteen && record.description) {
              try { foodItems = JSON.parse(record.description); } catch { foodItems = []; }
            }
            return <article key={record.id} className="stat-card">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone/50 pb-4">
                <div>
                  <p className="font-serif text-xl font-bold text-ink">{isCanteen ? `#${record.order_number}` : record.document_name}</p>
                  <p className="mt-1 text-sm text-soft">{record.customer} · {record.customer_email}</p>
                  <p className="mt-1 text-xs text-soft">{timeLabel(record.created_at)}</p>
                </div>
                <div className="text-right"><span className="rounded-full bg-stone/30 px-3 py-1 text-xs font-semibold capitalize text-ink">{record.status}</span>
                  <p className="mt-2 font-semibold text-ink">{money(isCanteen ? record.amount : record.total)}</p>
                </div>
              </div>
              {isCanteen ? <ul className="my-4 space-y-2">{foodItems.map((item, index) => <li key={`${item.name}-${index}`} className="flex justify-between text-sm"><span>{item.name} × {item.qty}</span><span>{money(item.price * item.qty)}</span></li>)}</ul> : <div className="my-4 space-y-1 text-sm text-soft">
                <p>{record.pages} page{record.pages === 1 ? '' : 's'} · {record.color_mode === 'bw' ? 'Black & white' : 'Colour'}{record.binding ? ' · Spiral binding' : ''}</p>
                {record.note && <p>Note: {record.note}</p>}
                {record.has_document ? <button type="button" onClick={() => void downloadDocument(record)} className="font-semibold text-terracotta underline">Download uploaded document</button> : <p>No file attached.</p>}
              </div>}
              <div className="flex flex-wrap gap-2 border-t border-stone/50 pt-4">
                {record.status === 'pending' && <button disabled={busyId === record.id} type="button" onClick={() => void changeStatus(record, isCanteen ? 'preparing' : 'processing')} className="rounded-lg bg-terracotta px-4 py-2 text-sm font-semibold text-white">Start {isCanteen ? 'preparing' : 'printing'}</button>}
                {['pending', 'preparing', 'processing'].includes(record.status) && <button disabled={busyId === record.id} type="button" onClick={() => void changeStatus(record, 'ready')} className="rounded-lg bg-sage px-4 py-2 text-sm font-semibold text-white">Mark ready</button>}
                {record.status === 'ready' && <button disabled={busyId === record.id} type="button" onClick={() => void changeStatus(record, 'completed')} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">{isCanteen ? 'Complete order' : 'Mark collected'}</button>}
                {!['completed', 'rejected'].includes(record.status) && <button disabled={busyId === record.id} type="button" onClick={() => void changeStatus(record, 'rejected')} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Reject</button>}
              </div>
            </article>;
          })}
        </section>
      )}
    </main>
  );
}
