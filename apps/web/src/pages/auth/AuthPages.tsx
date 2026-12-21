import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { MedOnlyLogo } from '../../components/layout/Layouts';
import { Alert, Button, Card, ErrorState, Input } from '../../components/ui';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-glass-float absolute -left-24 top-16 h-72 w-72 rounded-full bg-[#DDF8EE]/80 blur-3xl" />
        <div className="animate-glass-float-delayed absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#DCEBFF]/80 blur-3xl" />
        <div className="absolute bottom-16 left-1/3 h-72 w-72 rounded-full bg-[#EFE9FF]/70 blur-3xl" />
      </div>
      <div className="mb-6">
        <MedOnlyLogo />
      </div>
      <div className="glass-card-strong w-full max-w-md p-7">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#172B3A]">{title}</h1>
        <p className="mt-1 text-sm text-[#667780]">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/patient/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to access your saved providers, budgets, and bills.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorState message={error} />}
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute right-3 top-9 text-[#667780] hover:text-[#172B3A]"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <div className="text-right">
          <Link to="/forgot-password" className="text-xs font-medium text-[#0AA58F] hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={loading}>Sign In</Button>
        <p className="text-center text-xs text-[#667780]">
          New to MedOnly?{' '}
          <Link to="/register" className="font-semibold text-[#0AA58F] hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.');
      return;
    }
    setLoading(true);
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), phone: phone.trim() || undefined, password });
      navigate('/patient/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError && err.errors.length > 0) {
        setError(err.errors.map((item) => item.message).join(' '));
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create patient account" subtitle="Start navigating healthcare costs with confidence.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorState message={error} />}
        <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" required />
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
        <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters with uppercase, lowercase, and a number." required />
        <Input label="Confirm Password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
        <Button type="submit" className="w-full" loading={loading}>Create Account</Button>
        <p className="text-center text-xs text-[#667780]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#0AA58F] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function AdminLoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password, 'ADMIN');
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Administrator Sign In" subtitle="Restricted portal for authorized MedOnly administrators.">
      <div className="mb-4 flex items-center gap-2 rounded-2xl bg-[#DDF8EE] px-3 py-2 text-xs text-[#087B70]">
        <ShieldCheck className="h-4 w-4" />
        Admin accounts are provisioned strictly via secure server configuration.
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorState message={error} />}
        <Input label="Admin Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" size="lg" className="w-full" loading={loading}>Sign In as Admin</Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await apiRequest<{ emailDelivered: boolean }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(
        res.emailDelivered
          ? 'If an account exists for that email, a reset link has been sent.'
          : 'Request processed. Note: SMTP email delivery is not configured in this environment.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your account email to request a reset link.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorState message={error} />}
        {message && (
          <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#1A7A50]">
            {message}
          </div>
        )}
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Button type="submit" className="w-full" loading={loading}>Request Reset Link</Button>
        <Link to="/login" className="block text-center text-xs font-medium text-[#0AA58F] hover:underline">
          Back to Sign In
        </Link>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setDone(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password for your MedOnly account.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorState message={error} />}
        {done && (
          <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#1A7A50]">
            Password updated. Redirecting to sign in...
          </div>
        )}
        <Input label="Reset Token" value={token} onChange={(e) => setToken(e.target.value)} required />
        <Input label="New Password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
        <Button type="submit" size="lg" className="w-full" loading={loading}>Update Password</Button>
      </form>
    </AuthShell>
  );
}
