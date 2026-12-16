import { render, screen } from '@testing-library/react';
import { Deadline } from '../Deadline';

test('renders Deadline with label and date', () => {
  render(<Deadline label="Next deadline" date="2026-12-18" />);
  expect(screen.getByText('Next deadline')).toBeInTheDocument();
  expect(screen.getByText('18 December')).toBeInTheDocument();
});
