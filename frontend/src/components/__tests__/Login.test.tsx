import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Login from '../Login';

const { mockRequest, mockSetToken } = vi.hoisted(() => ({
  mockRequest: vi.fn(),
  mockSetToken: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  apiRequest: mockRequest,
  setAuthToken: mockSetToken,
}));

describe('Login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('authenticates through the school API and persists its JWT', async () => {
    mockRequest.mockResolvedValue({
      token: 'signed-jwt',
      user: {
        id: 'user-id',
        email: 'student@example.com',
        full_name: 'Student Example',
        role: 'student',
      },
    });
    const onLogin = vi.fn();

    render(<Login onLogin={onLogin} />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(onLogin).toHaveBeenCalledWith({
      id: 'user-id',
      email: 'student@example.com',
      full_name: 'Student Example',
      role: 'student',
    }));
    expect(mockRequest).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'student@example.com', password: 'correct-password' }),
    });
    expect(mockSetToken).toHaveBeenCalledWith('signed-jwt');
  });

  it('shows API authentication errors without entering the app', async () => {
    mockRequest.mockRejectedValue(new Error('Invalid email or password'));
    const onLogin = vi.fn();

    render(<Login onLogin={onLogin} />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Invalid email or password');
    expect(onLogin).not.toHaveBeenCalled();
    expect(mockSetToken).not.toHaveBeenCalled();
  });
});
