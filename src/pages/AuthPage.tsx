import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/Feedback';
import { useAuth } from '../features/auth/AuthProvider';
import { errorMessage, isEmailRateLimitError, requireSupabase, supabaseConfigured } from '../lib/supabase';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register';
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const destination = (location.state as { from?: string } | null)?.from ?? '/profile';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState('');

  useEffect(() => {
    if (user) navigate(destination, { replace: true });
  }, [user, navigate, destination]);
  if (user) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const client = requireSupabase();
      if (register) {
        const submittedEmail = email.trim();
        setConfirmationEmail('');
        const { data, error: signUpError } = await client.auth.signUp({
          email: submittedEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/login`,
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setConfirmationEmail(submittedEmail);
          setMessage('Check your email to confirm your account. If it does not arrive, you can request another link below.');
        } else {
          navigate(destination, { replace: true });
        }
      } else {
        const { error: signInError } = await client.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        navigate(destination, { replace: true });
      }
    } catch (cause) {
      if (register && isEmailRateLimitError(cause)) {
        setConfirmationEmail(email.trim());
        setError('Supabase has temporarily rate-limited confirmation emails. Wait for its limit to reset, then try resending below.');
      } else {
        setError(errorMessage(cause, 'Unable to authenticate. Please try again.'));
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!confirmationEmail || busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { error: resendError } = await requireSupabase().auth.resend({
        type: 'signup',
        email: confirmationEmail,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (resendError) throw resendError;
      setMessage(`Confirmation email sent to ${confirmationEmail}. Check your inbox and spam folder.`);
    } catch (cause) {
      if (isEmailRateLimitError(cause)) {
        setError('Supabase is still limiting confirmation emails. Wait for its limit to reset before trying again.');
      } else {
        setError(errorMessage(cause, 'Unable to resend the confirmation email. Please try again.'));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-art"><span className="eyebrow eyebrow-light">YOUR NEXT CHAPTER</span><h1>PLAY<br />WITH<br /><em>PURPOSE.</em></h1><span className="auth-art-mark">Z</span></div>
      <div className="auth-form-wrap">
        <span className="eyebrow">{register ? 'JOIN THE MOVEMENT' : 'WELCOME BACK'}</span>
        <h2>{register ? 'Create your account.' : 'Sign in to your game.'}</h2>
        <p>{register ? 'Get set up to save your gear and track your orders.' : 'Your gear, your wishlist, your orders—right where you left them.'}</p>
        {!supabaseConfigured && <ErrorMessage message="Add the Supabase URL and anon key to .env.local before using authentication." />}
        {error && <ErrorMessage message={error} />}
        {message && <p className="success-message" role="status">{message}</p>}
        <form onSubmit={submit} className="stacked-form">
          {register && <label>Full name<input required autoComplete="name" minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>}
          <label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input required type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="button button-dark" disabled={busy || !supabaseConfigured}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
        </form>
        {register && confirmationEmail && (
          <button className="button button-outline" type="button" onClick={resendConfirmation} disabled={busy || !supabaseConfigured}>
            {busy ? 'Please wait…' : 'Resend confirmation email'}
          </button>
        )}
        <p className="auth-switch">{register ? 'Already have an account?' : 'New to ZENTRIX?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </div>
    </section>
  );
}
