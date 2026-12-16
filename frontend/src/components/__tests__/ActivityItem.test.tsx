import { render, screen } from '@testing-library/react';
import { ActivityItem } from '../ActivityItem';

test('renders ActivityItem with description and status badge', () => {
  render(
    <ActivityItem title="Lunch order" subtitle="Canteen · Today" status="Preparing" statusVariant="preparing" />
  );
  expect(screen.getByText('Lunch order')).toBeInTheDocument();
  expect(screen.getByText('Preparing')).toBeInTheDocument();
});
