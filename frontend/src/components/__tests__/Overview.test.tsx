import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Overview from '../../pages/Overview';

import { afterEach, beforeEach, vi } from 'vitest';

const mockData = {
  '/api/orders': {
    orders: [{ id: 'order-1', order_number: 'QC-1', amount: '100', currency: 'INR', status: 'pending', created_at: '2026-12-14T10:00:00.000Z' }],
  },
  '/api/expenses': {
    expenses: [{ id: 'expense-1', category: 'books', amount: '250', currency: 'INR', expense_date: '2026-12-11', description: null }],
  },
  '/api/deadlines': {
    deadlines: [{ id: 'deadline-1', title: 'Final exam', due_date: '2026-12-18T23:59:00.000Z', status: 'pending' }],
  },
  '/api/campus/fee-payment-requests': {
    requests: [{ id: 'payment-1', amount: '500', status: 'pending', created_at: '2026-12-12T10:00:00.000Z' }],
  },
  '/api/campus/print-requests': {
    requests: [{ id: 'print-1', document_name: 'Notes.pdf', status: 'ready', created_at: '2026-12-13T10:00:00.000Z' }],
  },
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = new URL(String(input), 'http://localhost').pathname;
    return new Response(JSON.stringify(mockData[path as keyof typeof mockData]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('renders database-backed student metrics and activity', async () => {
  render(<Overview userName="Demo Student" />);
  expect(await screen.findByText(/Good (morning|afternoon|evening), Demo\./)).toBeInTheDocument();
  expect(screen.getByText('Pending orders')).toBeInTheDocument();
  expect(screen.getByText('Total expenses')).toBeInTheDocument();
  expect(screen.getByText('Upcoming deadlines')).toBeInTheDocument();
  expect(await screen.findByText('Order QC-1')).toBeInTheDocument();
  expect(screen.getByText('Final exam')).toBeInTheDocument();
});

test('quick actions open the matching student workflows', async () => {
  const onQuickAction = vi.fn();
  const onOpenXerox = vi.fn();
  const onOpenFees = vi.fn();
  render(<Overview onQuickAction={onQuickAction} onOpenXerox={onOpenXerox} onOpenFees={onOpenFees} />);

  expect(screen.getByRole('button', { name: /order food/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /request print/i }));
  fireEvent.click(screen.getByRole('button', { name: /view payments/i }));
  fireEvent.click(screen.getByRole('button', { name: /view deadlines/i }));
  fireEvent.click(screen.getByRole('button', { name: /request fee payment/i }));
  await waitFor(() => {
    expect(onOpenXerox).toHaveBeenCalledOnce();
    expect(onQuickAction).toHaveBeenCalledWith('View payments');
    expect(onQuickAction).toHaveBeenCalledWith('View deadlines');
    expect(onOpenFees).toHaveBeenCalledOnce();
  });
});
