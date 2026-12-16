import { render, screen } from '@testing-library/react';
import { QuickAction } from '../QuickAction';

test('renders QuickAction button with icon and label', () => {
  render(<QuickAction label="Order food" primary />);
  expect(screen.getByRole('button', { name: /order food/i })).toBeInTheDocument();
});
