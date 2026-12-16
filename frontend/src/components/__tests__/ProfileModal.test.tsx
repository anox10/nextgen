import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileModal } from '../Modals';

const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(String(input), 'http://localhost').pathname;
  const profile = path === '/api/panels/student/profile'
    ? { student: { full_name: 'Updated Student' } }
    : { student: { full_name: 'Demo Student', phone: '555-0100', address: 'College Road', date_of_birth: '2008-05-12' } };
  return new Response(JSON.stringify(profile), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProfileModal', () => {
  it('loads and saves the authenticated student profile', async () => {
    const onProfileUpdated = vi.fn();
    render(
      <ProfileModal
        isOpen
        onClose={vi.fn()}
        fullName="Demo Student"
        email="student@example.com"
        role="student"
        onProfileUpdated={onProfileUpdated}
      />,
    );

    const nameInput = await screen.findByDisplayValue('Demo Student');
    fireEvent.change(nameInput, { target: { value: 'Updated Student' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() => expect(onProfileUpdated).toHaveBeenCalledWith('Updated Student'));
    expect(screen.getByRole('status')).toHaveTextContent('Profile saved.');
    const updateCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(updateCall).toBeDefined();
    expect(JSON.parse(String(updateCall?.[1]?.body))).toMatchObject({
      full_name: 'Updated Student',
      phone: '555-0100',
      address: 'College Road',
      date_of_birth: '2008-05-12',
    });
  });
});
