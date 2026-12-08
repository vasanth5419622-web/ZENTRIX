import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPage } from './AuthPage';

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  resend: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock('../features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('../lib/supabase', () => ({
  requireSupabase: () => ({ auth: authMocks }),
  supabaseConfigured: true,
  errorMessage: (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback,
  isEmailRateLimitError: (error: unknown) => (
    typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 'over_email_send_rate_limit'
  ),
}));

describe('AuthPage confirmation email recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lets a user resend confirmation to the same email after a rate-limit error', async () => {
    const user = userEvent.setup();
    authMocks.signUp.mockResolvedValue({
      data: { session: null },
      error: { code: 'over_email_send_rate_limit', message: 'Email rate limit exceeded' },
    });
    authMocks.resend.mockResolvedValue({ error: null });

    render(
      <MemoryRouter>
        <AuthPage mode="register" />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Full name'), 'Test User');
    await user.type(screen.getByLabelText('Email address'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/temporarily rate-limited confirmation emails/i)).toBeInTheDocument();
    expect(authMocks.signUp).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'secure-password',
      options: {
        data: { full_name: 'Test User' },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    await user.click(screen.getByRole('button', { name: 'Resend confirmation email' }));

    await waitFor(() => {
      expect(authMocks.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'test@example.com',
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
    });
    expect(await screen.findByText(/confirmation email sent to test@example.com/i)).toBeInTheDocument();
  });
});
