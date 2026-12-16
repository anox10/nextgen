import { render, screen } from '@testing-library/react';
import { Sidebar } from '../Sidebar';

test('renders Sidebar with navigation items', () => {
  render(<Sidebar />);
  expect(screen.getByText('Quiet Campus')).toBeInTheDocument();
  expect(screen.getByText('Campus Menu')).toBeInTheDocument();
  expect(screen.getByText('Xerox / Print')).toBeInTheDocument();
  expect(screen.getByText('Demo Student')).toBeInTheDocument();
});

test('Sidebar has campus store and student space sections', () => {
  render(<Sidebar />);
  expect(screen.getByText('Campus Store')).toBeInTheDocument();
  expect(screen.getByText('Student Space')).toBeInTheDocument();
});
