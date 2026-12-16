import { render, screen } from '@testing-library/react';
import { MetricCard } from '../MetricCard';

test('renders MetricCard with title, value, status badge', () => {
  render(
    <MetricCard title="Outstanding fees" value="₹8,500" subtitle="Due soon" status="Due soon" statusVariant="due" />
  );
  expect(screen.getByText('Outstanding fees')).toBeInTheDocument();
  expect(screen.getByText('₹8,500')).toBeInTheDocument();
  expect(screen.getByText('Due soon', { selector: 'p' })).toBeInTheDocument();
  expect(screen.getByText('Due soon', { selector: 'span' })).toBeInTheDocument();
});
