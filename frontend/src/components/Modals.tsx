import React, { useEffect, useState } from 'react';
import { X, CheckCircle, Upload, CreditCard, ShoppingBag, Bell, Printer } from 'lucide-react';
import { apiRequest } from '../lib/api';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  emoji: string;
}

// 1. Xerox / Print Request Modal
interface PrintRequest {
  documentName: string;
  pages: number;
  colorMode: 'bw' | 'color';
  binding: boolean;
  note: string;
  total: number;
}

export function XeroxModal({ isOpen, onClose, onSubmit }: { isOpen: boolean; onClose: () => void; onSubmit: (request: PrintRequest) => Promise<void> }) {
  const [docType, setDocType] = useState<'bw' | 'color'>('bw');
  const [pages, setPages] = useState<number>(5);
  const [binding, setBinding] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [fileName, setFileName] = useState<string>('Assignment_Final.pdf');
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const costPerPage = docType === 'bw' ? 2 : 10;
  const total = (pages * costPerPage) + (binding ? 40 : 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        documentName: fileName,
        pages,
        colorMode: docType,
        binding,
        note,
        total,
      });
      setSubmitted(true);
      setNote('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save your print request.');
    } finally {
      setSubmitting(false);
    }
  };

  const closeAfterRequest = () => {
    setSubmitted(false);
    setNote('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-stone/50 bg-cream p-5 shadow-2xl sm:p-8">
        <button onClick={onClose} className="absolute top-6 right-6 p-2 rounded-full hover:bg-stone/20 text-soft">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-sage/20 text-sage flex items-center justify-center">
            <Printer className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-serif text-3xl font-bold text-ink">Request Xerox / Print</h2>
            <p className="text-xs text-soft">Delivered or ready for pickup at Xerox Centre</p>
          </div>
        </div>

        {submitted ? (
          <div className="py-12 text-center">
            <CheckCircle className="w-16 h-16 text-sage mx-auto mb-4 animate-bounce" />
            <h3 className="font-serif text-2xl font-bold text-ink">Print Request Submitted!</h3>
            <p className="text-sm text-soft mt-1">Your request has been saved. Check its status with the Xerox Centre.</p>
            <button onClick={closeAfterRequest} className="mt-5 rounded-xl bg-terracotta px-5 py-2 text-sm font-bold text-white">Done</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block border-2 border-dashed border-stone/50 rounded-2xl p-4 text-center bg-white/60">
              <Upload className="w-6 h-6 text-terracotta mx-auto mb-1.5" />
              <span className="sr-only">Document filename</span>
              <input
                value={fileName}
                onChange={(event) => setFileName(event.target.value)}
                className="w-full bg-transparent text-center text-sm font-semibold text-ink outline-none"
                aria-label="Document filename"
              />
              <span className="text-xs text-soft">The request saves this filename; file uploads are not configured.</span>
            </label>

            {/* Type selector */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDocType('bw')}
                className={`p-3 rounded-xl border text-sm font-semibold transition-all ${
                  docType === 'bw' ? 'bg-terracotta text-white border-terracotta shadow-sm' : 'bg-white border-stone/40 text-ink'
                }`}
              >
                Black & White (₹2 / pg)
              </button>
              <button
                type="button"
                onClick={() => setDocType('color')}
                className={`p-3 rounded-xl border text-sm font-semibold transition-all ${
                  docType === 'color' ? 'bg-terracotta text-white border-terracotta shadow-sm' : 'bg-white border-stone/40 text-ink'
                }`}
              >
                Colour Print (₹10 / pg)
              </button>
            </div>

            {/* Number of Pages */}
            <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-stone/40">
              <span className="text-sm font-medium text-ink">Total Pages</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPages(Math.max(1, pages - 1))}
                  className="w-7 h-7 rounded-lg bg-stone/20 flex items-center justify-center font-bold text-ink hover:bg-stone/30"
                >
                  -
                </button>
                <span className="w-8 text-center font-bold text-ink">{pages}</span>
                <button
                  type="button"
                  onClick={() => setPages(pages + 1)}
                  className="w-7 h-7 rounded-lg bg-stone/20 flex items-center justify-center font-bold text-ink hover:bg-stone/30"
                >
                  +
                </button>
              </div>
            </div>

            {/* Spiral Binding */}
            <label className="flex items-center gap-3 p-3 bg-white rounded-xl border border-stone/40 cursor-pointer">
              <input
                type="checkbox"
                checked={binding}
                onChange={(e) => setBinding(e.target.checked)}
                className="w-4 h-4 accent-terracotta"
              />
              <span className="text-sm font-medium text-ink flex-1">Add Spiral Binding (+₹40)</span>
            </label>

            {/* Note (Optional) */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs text-soft px-1">
                <span>Note (Optional)</span>
                <span>{note.length}/200</span>
              </div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 200))}
                placeholder="Any special instructions? (e.g. double sided, border...)"
                rows={2}
                className="w-full p-3 bg-white rounded-xl border border-stone/40 text-sm text-ink placeholder:text-soft/60 focus:outline-none focus:border-terracotta resize-none"
              />
            </div>

            {/* Summary */}
            <div className="flex items-center justify-between pt-2 border-t border-stone/30">
              <span className="text-sm text-soft">Estimated Total</span>
              <span className="font-serif text-2xl font-bold text-ink">₹{total}</span>
            </div>

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-terracotta text-white font-bold text-base hover:bg-terracotta/90 shadow-md transition-colors"
            >
              {submitting ? 'Saving Request…' : 'Confirm Print Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

// 2. Fees & Invoices Modal
export function FeesModal({ isOpen, onClose, onPaySuccess }: { isOpen: boolean; onClose: () => void; onPaySuccess: (amt: number) => Promise<void> }) {
  const [paying, setPaying] = useState(false);
  const [requestRecorded, setRequestRecorded] = useState(false);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handlePay = async () => {
    const requestedAmount = Number(amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      setError('Enter a valid payment request amount.');
      return;
    }
    setPaying(true);
    setError('');
    try {
      await onPaySuccess(requestedAmount);
      setRequestRecorded(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not record your payment request.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-stone/50 bg-cream p-5 shadow-2xl sm:p-8">
        <button onClick={onClose} className="absolute top-6 right-6 p-2 rounded-full hover:bg-stone/20 text-soft">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-terracotta/20 text-terracotta flex items-center justify-center">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-serif text-3xl font-bold text-ink">Fees & Invoices</h2>
            <p className="text-xs text-soft">Academic Year 2026-2027 · Semester V</p>
          </div>
        </div>

        {requestRecorded ? (
          <div className="py-12 text-center">
            <CheckCircle className="w-16 h-16 text-sage mx-auto mb-4" />
            <h3 className="font-serif text-2xl font-bold text-ink">Payment Request Recorded</h3>
            <p className="text-sm text-soft mt-1">Your request is pending. No payment was processed.</p>
            <button onClick={() => { setRequestRecorded(false); setAmount(''); onClose(); }} className="mt-5 rounded-xl bg-terracotta px-5 py-2 text-sm font-bold text-white">Done</button>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="block text-sm font-medium text-ink">
              Amount from your fee notice (₹)
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="login-input mt-2"
              />
            </label>
            <p className="text-xs text-soft">This records a payment request only. No online payment is processed.</p>

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button
              onClick={handlePay}
              disabled={paying || !amount || Number(amount) <= 0}
              className="w-full py-4 rounded-xl bg-terracotta text-white font-bold text-base hover:bg-terracotta/90 shadow-md transition-colors flex items-center justify-center gap-2"
            >
              {paying ? (
                <span>Saving request…</span>
              ) : (
                <>
                  <CreditCard className="w-5 h-5" />
                  <span>Record Payment Request</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// 3. Cart Modal
export function CartModal({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onCheckout,
}: {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onCheckout: () => Promise<void>;
}) {
  const [ordered, setOrdered] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const handlePlaceOrder = async () => {
    setPlacingOrder(true);
    setError('');
    try {
      await onCheckout();
      setOrdered(true);
    } catch (orderError) {
      setError(orderError instanceof Error ? orderError.message : 'Could not place your order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-stone/50 bg-cream p-5 shadow-2xl sm:p-8">
        <button onClick={onClose} className="absolute top-6 right-6 p-2 rounded-full hover:bg-stone/20 text-soft">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-terracotta/20 text-terracotta flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-serif text-3xl font-bold text-ink">My Cart</h2>
            <p className="text-xs text-soft">Campus Canteen Delivery · ~15 mins</p>
          </div>
        </div>

        {ordered ? (
          <div className="py-12 text-center">
            <CheckCircle className="w-16 h-16 text-sage mx-auto mb-4 animate-bounce" />
            <h3 className="font-serif text-2xl font-bold text-ink">Order Saved!</h3>
            <p className="text-sm text-soft mt-1">Your order is saved in your campus account.</p>
            <button onClick={() => { setOrdered(false); onClose(); }} className="mt-5 rounded-xl bg-terracotta px-5 py-2 text-sm font-bold text-white">Done</button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center">
            <div className="text-5xl mb-3">🛍️</div>
            <h3 className="font-serif text-xl font-bold text-ink">Your cart is empty</h3>
            <p className="text-xs text-soft mt-1">Go to Food Menu and click 'Add' to add items.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3.5 bg-white rounded-xl border border-stone/40">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{item.emoji}</span>
                    <div>
                      <div className="font-semibold text-sm text-ink">{item.name}</div>
                      <div className="text-xs text-sage font-bold">₹{item.price} each</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onUpdateQty(item.id, -1)}
                      className="w-7 h-7 rounded-lg bg-stone/20 flex items-center justify-center font-bold text-ink hover:bg-stone/30"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-bold text-sm text-ink">{item.qty}</span>
                    <button
                      onClick={() => onUpdateQty(item.id, 1)}
                      className="w-7 h-7 rounded-lg bg-stone/20 flex items-center justify-center font-bold text-ink hover:bg-stone/30"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-stone/30">
              <span className="text-sm text-soft">Order Total</span>
              <span className="font-serif text-3xl font-bold text-ink">₹{total}</span>
            </div>

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button
              onClick={handlePlaceOrder}
              disabled={placingOrder}
              className="w-full py-4 rounded-xl bg-terracotta text-white font-bold text-base hover:bg-terracotta/90 shadow-md transition-colors"
            >
              {placingOrder ? 'Saving Order…' : `Place Order (₹${total})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// 4. Notifications Dropdown / Modal
export function NotificationsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;

  const NOTIFICATIONS = [
    { title: 'Library photocopies ready', desc: '5 pages B&W at Xerox Centre counter 2', time: '10 mins ago', unread: true },
    { title: 'Semester fee deadline', desc: 'Pay ₹8,500 before 18 Dec to avoid penalty', time: '2 hours ago', unread: true },
    { title: 'Special Lunch Offer', desc: 'Masala Dosa ₹40 only today at main canteen', time: 'Yesterday', unread: false },
    { title: 'Campus wifi maintenance', desc: 'Scheduled from 11 PM to 1 AM tonight', time: '2 days ago', unread: false },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[2rem] border border-stone/50 bg-cream p-5 shadow-2xl sm:p-6">
        <button onClick={onClose} className="absolute top-5 right-5 p-2 rounded-full hover:bg-stone/20 text-soft">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-2xl bg-stone/20 flex items-center justify-center text-terracotta">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif text-2xl font-bold text-ink">Notifications</h2>
            <p className="text-xs text-soft">2 unread campus updates</p>
          </div>
        </div>

        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {NOTIFICATIONS.map((n, i) => (
            <div key={i} className={`p-3.5 rounded-xl border transition-colors ${n.unread ? 'bg-white border-terracotta/30' : 'bg-white/50 border-stone/30'}`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-ink">{n.title}</span>
                <span className="text-[10px] text-soft">{n.time}</span>
              </div>
              <p className="text-xs text-soft mt-1">{n.desc}</p>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full mt-4 py-2.5 rounded-xl bg-stone/20 text-ink text-xs font-bold hover:bg-stone/30 transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
}

// 5. Student Profile Modal
export function ProfileModal({
  isOpen,
  onClose,
  fullName,
  email,
  role,
  onProfileUpdated,
}: {
  isOpen: boolean;
  onClose: () => void;
  fullName: string;
  email: string;
  role: string;
  onProfileUpdated?: (fullName: string) => void;
}) {
  const [name, setName] = useState(fullName);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isOpen || role !== 'student') return;
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{ student: { full_name: string; phone: string | null; address: string | null; date_of_birth: string | null } }>('/api/panels/student')
      .then(({ student }) => {
        if (!active) return;
        setName(student.full_name);
        setPhone(student.phone || '');
        setAddress(student.address || '');
        setDateOfBirth(student.date_of_birth?.slice(0, 10) || '');
      })
      .catch((loadError: Error) => {
        if (active) setError(`Could not load your profile: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isOpen, role]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const { student } = await apiRequest<{ student: { full_name: string } }>('/api/panels/student/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: name,
          phone: phone || null,
          address: address || null,
          date_of_birth: dateOfBirth || null,
        }),
      });
      setName(student.full_name);
      onProfileUpdated?.(student.full_name);
      setNotice('Profile saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[2rem] border border-stone/50 bg-cream p-5 shadow-2xl sm:p-6">
        <button onClick={onClose} className="absolute top-5 right-5 p-2 rounded-full hover:bg-stone/20 text-soft">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-4 pr-8">
          <div className="w-16 h-16 shrink-0 rounded-full bg-lavender/40 border-2 border-lavender flex items-center justify-center text-xl font-bold text-ink">{initials}</div>
          <div className="min-w-0">
            <h2 className="font-serif text-2xl font-bold text-ink">{fullName}</h2>
            <p className="break-all text-xs text-soft">{email} · {role}</p>
          </div>
        </div>

        {role === 'student' ? (
          <form onSubmit={saveProfile} className="mt-5 space-y-3">
            {loading && <p className="text-sm text-soft">Loading your profile…</p>}
            <label className="block text-sm">Full name
              <input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} className="login-input mt-1" />
            </label>
            <label className="block text-sm">Phone
              <input value={phone} onChange={(event) => setPhone(event.target.value)} className="login-input mt-1" />
            </label>
            <label className="block text-sm">Address
              <textarea value={address} onChange={(event) => setAddress(event.target.value)} className="login-input mt-1 min-h-20" />
            </label>
            <label className="block text-sm">Date of birth
              <input type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} className="login-input mt-1" />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
            <div className="flex gap-3">
              <button disabled={saving || loading} type="submit" className="flex-1 rounded-xl bg-terracotta py-3 text-xs font-bold text-white hover:bg-terracotta/90 disabled:opacity-50">
                {saving ? 'Saving…' : 'Save profile'}
              </button>
              <button type="button" onClick={onClose} className="rounded-xl border border-stone px-4 py-3 text-xs font-bold">Close</button>
            </div>
          </form>
        ) : (
          <button onClick={onClose} className="mt-5 w-full rounded-xl bg-terracotta py-3 text-xs font-bold text-white hover:bg-terracotta/90 transition-colors">Close Profile</button>
        )}
      </div>
    </div>
  );
}
