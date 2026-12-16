import { FormEvent, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle, Printer } from 'lucide-react';

interface PrintRequest {
  documentName: string;
  pages: number;
  colorMode: 'bw' | 'color';
  binding: boolean;
  note: string;
}

export function XeroxPrintPage({
  onSubmit,
  onNavigate,
}: {
  onSubmit: (request: PrintRequest) => Promise<void>;
  onNavigate: (destination: 'food' | 'prints') => void;
}) {
  const [colorMode, setColorMode] = useState<'bw' | 'color' | null>(null);
  const [binding, setBinding] = useState(false);
  const [pages, setPages] = useState(1);
  const [documentName, setDocumentName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const pricePerPage = colorMode === 'color' ? 10 : 2;
  const total = useMemo(() => pages * pricePerPage + (binding ? 40 : 0), [pages, pricePerPage, binding]);

  const submitRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!colorMode) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ documentName: documentName.trim(), pages, colorMode, binding, note: note.trim() });
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save your print request.');
    } finally {
      setSubmitting(false);
    }
  };

  const products = [
    { id: 'bw' as const, icon: '📄', name: 'B/W Print', description: 'A4 single side', price: '₹2 / page', selected: colorMode === 'bw', onClick: () => { setColorMode('bw'); setSubmitted(false); } },
    { id: 'color' as const, icon: '🎨', name: 'Colour Print', description: 'A4 high quality', price: '₹10 / page', selected: colorMode === 'color', onClick: () => { setColorMode('color'); setSubmitted(false); } },
    { id: 'binding' as const, icon: '📚', name: 'Spiral Binding', description: 'Cover + lamination', price: '₹40', selected: binding, onClick: () => { setBinding((value) => !value); setSubmitted(false); } },
  ];

  return (
    <main className="ml-0 min-h-screen bg-cream px-4 pb-8 pt-20 sm:px-6 lg:ml-72 lg:p-8">
      <section className="mx-auto max-w-5xl">
        <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-terracotta">Campus OS · Print centre</p>
            <h1 className="font-serif text-3xl font-bold text-ink sm:text-4xl">Xerox / Print</h1>
            <p className="mt-2 text-sm text-soft">Choose a service and prepare a request for the campus print centre.</p>
          </div>
          <button type="button" onClick={() => onNavigate('prints')} className="rounded-lg border border-stone/50 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-stone/10">My print requests</button>
        </header>

        {submitted ? (
          <div role="status" className="stat-card py-12 text-center">
            <CheckCircle className="mx-auto mb-4 h-14 w-14 text-green-700" />
            <h2 className="font-serif text-2xl font-bold text-ink">Print request submitted</h2>
            <p className="mt-2 text-sm text-soft">Your request was saved. Check its progress in My Print Requests.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => onNavigate('prints')} className="rounded-lg bg-terracotta px-5 py-2.5 text-sm font-semibold text-white">View my requests</button>
              <button type="button" onClick={() => { setSubmitted(false); setColorMode(null); setBinding(false); setPages(1); setDocumentName(''); setNote(''); }} className="rounded-lg border border-stone/50 px-5 py-2.5 text-sm font-semibold text-ink">Create another</button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  aria-pressed={product.selected}
                  onClick={product.onClick}
                  className={`rounded-2xl border p-5 text-center transition-all hover:-translate-y-0.5 hover:shadow-md ${product.selected ? 'border-green-700 bg-green-50 shadow-sm ring-2 ring-green-700/20' : 'border-orange-200 bg-orange-50/80'}`}
                >
                  <span className="mb-3 block text-5xl" aria-hidden="true">{product.icon}</span>
                  <span className="block text-xl font-bold text-ink">{product.name}</span>
                  <span className="mt-2 block text-sm text-soft">{product.description}</span>
                  <span className="mt-4 block text-xl font-bold text-green-700">{product.price}</span>
                  <span className={`mx-auto mt-4 flex min-h-10 w-fit items-center gap-1 rounded-xl px-5 text-sm font-semibold text-white ${product.selected ? 'bg-green-800' : 'bg-green-600'}`}>
                    {product.selected ? <><CheckCircle className="h-4 w-4" /> Added</> : 'Add +'}</span>
                </button>
              ))}
            </div>

            {binding && !colorMode && <p role="status" className="mt-4 rounded-xl bg-white p-4 text-sm text-soft">Spiral binding is added. Choose B/W Print or Colour Print to continue with a print request.</p>}

            {colorMode && (
              <form onSubmit={submitRequest} className="stat-card mt-6 space-y-5">
                <div className="flex items-center gap-3 border-b border-stone/30 pb-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage/15 text-green-800"><Printer className="h-5 w-5" /></span>
                  <div><h2 className="font-serif text-xl font-bold text-ink">Request details</h2><p className="text-sm text-soft">{colorMode === 'bw' ? 'B/W Print · ₹2 per page' : 'Colour Print · ₹10 per page'}</p></div>
                </div>
                <label className="block text-sm font-medium text-ink">Document name
                  <input required maxLength={255} value={documentName} onChange={(event) => setDocumentName(event.target.value)} placeholder="e.g. Assignment_Final.pdf" className="login-input mt-1" />
                  <span className="mt-1 block text-xs font-normal text-soft">Enter the filename to identify your document at the print centre. File uploads are not available yet.</span>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl border border-stone/40 bg-white p-3">
                    <span className="text-sm font-medium text-ink">Total pages</span>
                    <div className="flex items-center gap-3">
                      <button type="button" aria-label="Remove one page" onClick={() => setPages((value) => Math.max(1, value - 1))} className="h-8 w-8 rounded-lg bg-stone/20 font-bold text-ink">−</button>
                      <span className="min-w-6 text-center font-semibold">{pages}</span>
                      <button type="button" aria-label="Add one page" onClick={() => setPages((value) => Math.min(1000, value + 1))} className="h-8 w-8 rounded-lg bg-stone/20 font-bold text-ink">+</button>
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-stone/40 bg-white p-3 text-sm font-medium text-ink">
                    <input type="checkbox" checked={binding} onChange={(event) => setBinding(event.target.checked)} className="h-4 w-4 accent-green-700" />
                    Add spiral binding (+₹40)
                  </label>
                </div>
                <label className="block text-sm font-medium text-ink">Note <span className="font-normal text-soft">(optional, {note.length}/200)</span>
                  <textarea maxLength={200} rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add any printing instructions" className="login-input mt-1 resize-y" />
                </label>
                <div className="flex items-center justify-between border-t border-stone/30 pt-4"><span className="text-sm text-soft">Estimated total</span><span className="font-serif text-2xl font-bold text-ink">₹{total}</span></div>
                {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <button type="submit" disabled={submitting} className="w-full rounded-xl bg-terracotta py-3.5 font-bold text-white shadow-sm hover:bg-terracotta/90 disabled:opacity-50">{submitting ? 'Submitting…' : 'Submit print request'}</button>
              </form>
            )}
          </>
        )}

        <button type="button" onClick={() => onNavigate('food')} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-terracotta hover:underline"><ArrowLeft className="h-4 w-4" />Back to Home</button>
      </section>
    </main>
  );
}
