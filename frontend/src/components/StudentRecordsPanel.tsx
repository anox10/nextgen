import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiDownload, apiRequest } from '../lib/api';
import { decodeAssignmentInstructions } from '../lib/assignmentInstructions';

type Section = 'orders' | 'expenses' | 'deadlines' | 'prints';

interface OrderRecord {
  id: string;
  order_number: string;
  type: string;
  amount: number | string;
  currency: string;
  status: string;
  description: string | null;
  created_at: string;
}

interface ExpenseRecord {
  id: string;
  category: string;
  amount: number | string;
  currency: string;
  description: string | null;
  expense_date: string;
}

interface DeadlineRecord {
  id: string;
  title: string;
  type: string;
  due_date: string;
  status: string;
  priority: string;
  course: string | null;
  description: string | null;
}

interface PrintRequest {
  id: string;
  document_name: string;
  pages: number;
  color_mode: string;
  binding: boolean;
  total: number | string;
  status: string;
  created_at: string;
  has_document: boolean;
}

const SECTION_TITLES: Record<Section, string> = {
  orders: 'My orders',
  expenses: 'My expenses',
  deadlines: 'My deadlines',
  prints: 'Print requests',
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function formatAmount(value: number | string, currency: string) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(value));
}

function formatOrderItems(description: string | null, type: string) {
  if (!description) return type;
  try {
    const items = JSON.parse(description) as Array<{ name?: string; qty?: number }>;
    if (Array.isArray(items) && items.length && items.every((item) => item.name)) {
      return items.map((item) => `${item.name}${item.qty && item.qty > 1 ? ` × ${item.qty}` : ''}`).join(', ');
    }
  } catch {
    // Older records may contain plain text rather than an item list.
  }
  return description;
}

export function StudentRecordsPanel({
  section,
  onOpenPrint,
  onOpenMenu,
}: {
  section: Section;
  onOpenPrint: () => void;
  onOpenMenu: () => void;
}) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [deadlines, setDeadlines] = useState<DeadlineRecord[]>([]);
  const [prints, setPrints] = useState<PrintRequest[]>([]);
  const [expenseForm, setExpenseForm] = useState({ category: 'food', amount: '', description: '', expense_date: '' });
  const [deadlineForm, setDeadlineForm] = useState({ title: '', type: 'assignment', due_date: '', priority: 'medium', course: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (section === 'orders') {
        const result = await apiRequest<{ orders: OrderRecord[] }>('/api/orders');
        setOrders(result.orders);
      } else if (section === 'expenses') {
        const result = await apiRequest<{ expenses: ExpenseRecord[] }>('/api/expenses');
        setExpenses(result.expenses);
      } else if (section === 'deadlines') {
        const result = await apiRequest<{ deadlines: DeadlineRecord[] }>('/api/deadlines');
        setDeadlines(result.deadlines);
      } else {
        const result = await apiRequest<{ requests: PrintRequest[] }>('/api/campus/print-requests');
        setPrints(result.requests);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your records.');
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => { void loadData(); }, [loadData]);

  const submitExpense = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...expenseForm,
          amount: Number(expenseForm.amount),
          currency: 'INR',
          expense_date: expenseForm.expense_date || undefined,
        }),
      });
      setExpenseForm({ category: 'food', amount: '', description: '', expense_date: '' });
      setNotice('Expense saved.');
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const submitDeadline = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/deadlines', {
        method: 'POST',
        body: JSON.stringify({
          ...deadlineForm,
          due_date: new Date(`${deadlineForm.due_date}T23:59:00`).toISOString(),
          course: deadlineForm.course || undefined,
        }),
      });
      setDeadlineForm({ title: '', type: 'assignment', due_date: '', priority: 'medium', course: '' });
      setNotice('Deadline saved.');
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save deadline.');
    } finally {
      setSaving(false);
    }
  };

  const removeRecord = async (path: string, label: string) => {
    if (!window.confirm(`Delete this ${label}?`)) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(path, { method: 'DELETE' });
      setNotice(`${label} deleted.`);
      await loadData();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : `Unable to delete ${label}.`);
    }
  };

  const downloadPrintDocument = async (request: PrintRequest) => {
    setError('');
    try {
      const blob = await apiDownload(`/api/campus/print-requests/${encodeURIComponent(request.id)}/document`);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = request.document_name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Could not download the print document.');
    }
  };

  const completeDeadline = async (id: string) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/deadlines/${id}/complete`, { method: 'POST' });
      setNotice('Deadline marked complete.');
      await loadData();
    } catch (completeError) {
      setError(completeError instanceof Error ? completeError.message : 'Unable to update deadline.');
    }
  };

  return (
    <main className="ml-0 min-h-screen bg-cream px-4 pb-6 pt-20 sm:px-6 lg:ml-72 lg:p-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-ink">{SECTION_TITLES[section]}</h1>
        <div className="flex flex-wrap gap-2">
          {section === 'orders' && <button className="rounded-lg bg-terracotta px-4 py-2 text-sm font-medium text-white" onClick={onOpenMenu}>Order food</button>}
          {section === 'prints' && <button className="rounded-lg bg-terracotta px-4 py-2 text-sm font-medium text-white" onClick={onOpenPrint}>New print request</button>}
        </div>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      {loading && <p className="mb-4 text-sm text-soft">Loading your records…</p>}

      {section === 'orders' && !loading && (
        <section className="stat-card overflow-x-auto">
          {orders.length === 0 ? <p className="text-sm text-soft">You have no orders yet.</p> : (
            <table className="w-full text-left text-sm">
              <thead><tr><th className="p-2">Order</th><th className="p-2">Items</th><th className="p-2">Amount</th><th className="p-2">Status</th><th className="p-2">Date</th></tr></thead>
              <tbody>{orders.map((order) => (
                <tr key={order.id} className="border-t border-stone/40">
                  <td className="p-2">{order.type === 'other' ? `#${order.order_number}` : order.order_number}</td>
                  <td className="p-2">{formatOrderItems(order.description, order.type)}</td>
                  <td className="p-2">{formatAmount(order.amount, order.currency || 'INR')}</td>
                  <td className="p-2 capitalize">{order.status}</td>
                  <td className="p-2">{formatDate(order.created_at)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
      )}

      {section === 'expenses' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(260px,340px)_1fr]">
          <form onSubmit={submitExpense} className="stat-card space-y-3">
            <h2 className="font-serif text-xl font-bold">Add an expense</h2>
            <label className="block text-sm">Category
              <select value={expenseForm.category} onChange={(event) => setExpenseForm({ ...expenseForm, category: event.target.value })} className="login-input mt-1">
                {['food', 'transport', 'housing', 'books', 'supplies', 'entertainment', 'health', 'other'].map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label className="block text-sm">Amount (₹)
              <input required min="0.01" step="0.01" type="number" value={expenseForm.amount} onChange={(event) => setExpenseForm({ ...expenseForm, amount: event.target.value })} className="login-input mt-1" />
            </label>
            <label className="block text-sm">Date
              <input type="date" value={expenseForm.expense_date} onChange={(event) => setExpenseForm({ ...expenseForm, expense_date: event.target.value })} className="login-input mt-1" />
            </label>
            <label className="block text-sm">Description
              <input maxLength={500} value={expenseForm.description} onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })} className="login-input mt-1" />
            </label>
            <button disabled={saving} className="login-btn" type="submit">{saving ? 'Saving…' : 'Save expense'}</button>
          </form>
          <section className="stat-card overflow-x-auto">
            <h2 className="mb-3 font-serif text-xl font-bold">Expenses</h2>
            {loading ? <p className="text-sm text-soft">Loading expenses…</p> : expenses.length === 0 ? <p className="text-sm text-soft">You have no expenses yet.</p> : (
              <table className="w-full text-left text-sm">
                <thead><tr><th className="p-2">Category</th><th className="p-2">Description</th><th className="p-2">Amount</th><th className="p-2">Date</th><th className="p-2">Action</th></tr></thead>
                <tbody>{expenses.map((expense) => (
                  <tr key={expense.id} className="border-t border-stone/40">
                    <td className="p-2 capitalize">{expense.category}</td>
                    <td className="p-2">{expense.description || '—'}</td>
                    <td className="p-2">{formatAmount(expense.amount, expense.currency || 'INR')}</td>
                    <td className="p-2">{formatDate(expense.expense_date)}</td>
                    <td className="p-2"><button className="text-red-700 underline" onClick={() => void removeRecord(`/api/expenses/${expense.id}`, 'expense')}>Delete</button></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {section === 'deadlines' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(260px,340px)_1fr]">
          <form onSubmit={submitDeadline} className="stat-card space-y-3">
            <h2 className="font-serif text-xl font-bold">Add a deadline</h2>
            <label className="block text-sm">Title
              <input required maxLength={255} value={deadlineForm.title} onChange={(event) => setDeadlineForm({ ...deadlineForm, title: event.target.value })} className="login-input mt-1" />
            </label>
            <label className="block text-sm">Type
              <select value={deadlineForm.type} onChange={(event) => setDeadlineForm({ ...deadlineForm, type: event.target.value })} className="login-input mt-1">
                {['assignment', 'exam', 'project', 'payment', 'registration', 'other'].map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="block text-sm">Due date
              <input required type="date" value={deadlineForm.due_date} onChange={(event) => setDeadlineForm({ ...deadlineForm, due_date: event.target.value })} className="login-input mt-1" />
            </label>
            <label className="block text-sm">Priority
              <select value={deadlineForm.priority} onChange={(event) => setDeadlineForm({ ...deadlineForm, priority: event.target.value })} className="login-input mt-1">
                {['low', 'medium', 'high', 'urgent'].map((priority) => <option key={priority} value={priority}>{priority}</option>)}
              </select>
            </label>
            <label className="block text-sm">Course (optional)
              <input maxLength={100} value={deadlineForm.course} onChange={(event) => setDeadlineForm({ ...deadlineForm, course: event.target.value })} className="login-input mt-1" />
            </label>
            <button disabled={saving} className="login-btn" type="submit">{saving ? 'Saving…' : 'Save deadline'}</button>
          </form>
          <section className="stat-card overflow-x-auto">
            <h2 className="mb-3 font-serif text-xl font-bold">Deadlines</h2>
            {loading ? <p className="text-sm text-soft">Loading deadlines…</p> : deadlines.length === 0 ? <p className="text-sm text-soft">You have no deadlines yet.</p> : (
              <table className="w-full text-left text-sm">
                <thead><tr><th className="p-2">Title</th><th className="p-2">Due</th><th className="p-2">Priority</th><th className="p-2">Status</th><th className="p-2">Actions</th></tr></thead>
                <tbody>{deadlines.map((deadline) => (
                  <tr key={deadline.id} className="border-t border-stone/40">
                    <td className="p-2">
                      <p>{deadline.title}{deadline.course ? ` · ${deadline.course}` : ''}</p>
                      {deadline.type === 'assignment' && (() => {
                        const instructions = decodeAssignmentInstructions(deadline.description);
                        return <div className="mt-1 space-y-1 text-xs text-[var(--muted)]">
                          {instructions.text && <p className="whitespace-pre-wrap">{instructions.text}</p>}
                          {instructions.audioDataUrl && <audio controls src={instructions.audioDataUrl} className="h-9 max-w-full" aria-label={`Audio instructions for ${deadline.title}`} />}
                        </div>;
                      })()}
                    </td>
                    <td className="p-2">{formatDate(deadline.due_date)}</td>
                    <td className="p-2 capitalize">{deadline.priority}</td>
                    <td className="p-2 capitalize">{deadline.status}</td>
                    <td className="whitespace-nowrap p-2">
                      {deadline.status !== 'completed' && <button className="mr-3 underline" onClick={() => void completeDeadline(deadline.id)}>Complete</button>}
                      <button className="text-red-700 underline" onClick={() => void removeRecord(`/api/deadlines/${deadline.id}`, 'deadline')}>Delete</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {section === 'prints' && !loading && (
        <section className="stat-card overflow-x-auto">
          {prints.length === 0 ? <p className="text-sm text-soft">You have no print requests.</p> : (
            <table className="w-full text-left text-sm">
              <thead><tr><th className="p-2">Document</th><th className="p-2">Pages</th><th className="p-2">Print</th><th className="p-2">Amount</th><th className="p-2">Status</th><th className="p-2">Requested</th><th className="p-2">File</th></tr></thead>
              <tbody>{prints.map((request) => (
                <tr key={request.id} className="border-t border-stone/40">
                  <td className="p-2">{request.document_name}</td>
                  <td className="p-2">{request.pages}</td>
                  <td className="p-2">{request.color_mode}{request.binding ? ' · bound' : ''}</td>
                  <td className="p-2">{formatAmount(request.total, 'INR')}</td>
                  <td className="p-2 capitalize">{request.status}</td>
                  <td className="p-2">{formatDate(request.created_at)}</td>
                  <td className="p-2">{request.has_document ? <button type="button" onClick={() => void downloadPrintDocument(request)} className="font-medium text-terracotta underline">Download</button> : '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
      )}
    </main>
  );
}
