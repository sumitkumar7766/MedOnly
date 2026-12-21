import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Eye,
  EyeOff,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError, apiRequest, setAccessToken } from '../../services/api';
import { MedOnlyLogo } from '../../components/layout/Layouts';
import { Button, ErrorState, Input } from '../../components/ui';

type AuthTab = 'patient' | 'register' | 'hospital' | 'admin';

const TABS: Array<{ id: AuthTab; label: string; icon: typeof User }> = [
  { id: 'patient', label: 'Patient Sign In', icon: User },
  { id: 'register', label: 'Create Account', icon: UserPlus },
  { id: 'hospital', label: 'Hospital Portal', icon: Building2 },
  { id: 'admin', label: 'Admin Console', icon: ShieldCheck },
];

function AuthShell({
  title,
  subtitle,
  wide = false,
  children,
}: {
  title: string;
  subtitle: string;
  wide?: boolean;
  children: ReactNode;
}) {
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
      <div className={`glass-card-strong w-full ${wide ? 'max-w-2xl' : 'max-w-md'} p-6 sm:p-7`}>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#172B3A]">{title}</h1>
        <p className="mt-1 text-sm text-[#667780]">{subtitle}</p>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

function parseTab(value: string | null, fallback: AuthTab): AuthTab {
  if (value === 'patient' || value === 'register' || value === 'hospital' || value === 'admin') {
    return value;
  }
  return fallback;
}

export function UnifiedAuthPage({ defaultTab = 'patient' }: { defaultTab?: AuthTab }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeTab = parseTab(params.get('tab'), defaultTab);

  // Shared login/register state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchTab = (tab: AuthTab) => {
    setError('');
    setParams({ tab }, { replace: true });
  };

  const handlePatientLogin = async (e: FormEvent) => {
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

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(
        'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.',
      );
      return;
    }
    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
      });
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

  const handleHospitalLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        redirectTo: string;
      }>('/hospital/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuthRefresh: true,
      });
      setAccessToken(res.accessToken);
      navigate(res.redirectTo || '/hospital/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hospital sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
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

  const meta: Record<AuthTab, { title: string; subtitle: string }> = {
    patient: {
      title: 'Welcome back',
      subtitle: 'Sign in to access your saved providers, reports, budgets, and bills.',
    },
    register: {
      title: 'Create patient account',
      subtitle: 'Start navigating healthcare costs and reports with confidence.',
    },
    hospital: {
      title: 'Hospital Portal Sign In',
      subtitle: 'Authorized login for registered hospitals and healthcare staff.',
    },
    admin: {
      title: 'Admin Console Sign In',
      subtitle: 'Restricted portal for authorized MedOnly administrators.',
    },
  };

  return (
    <AuthShell title={meta[activeTab].title} subtitle={meta[activeTab].subtitle} wide>
      {/* Unified Top Portal Tabs */}
      <div
        className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-[#172B3A]/8 bg-[#F4F9F8] p-1.5 sm:grid-cols-4"
        role="tablist"
        aria-label="MedOnly login portals"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#087B70] to-[#0AA58F] text-white shadow-sm'
                  : 'text-[#667780] hover:bg-white hover:text-[#172B3A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Patient Sign In */}
      {activeTab === 'patient' && (
        <form onSubmit={handlePatientLogin} className="space-y-4">
          {error && <ErrorState message={error} />}
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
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
          <Button type="submit" className="w-full" loading={loading}>
            Sign In
          </Button>
          <p className="text-center text-xs text-[#667780]">
            New to MedOnly?{' '}
            <button
              type="button"
              onClick={() => switchTab('register')}
              className="font-semibold text-[#0AA58F] hover:underline cursor-pointer"
            >
              Create an account
            </button>
          </p>
        </form>
      )}

      {/* Create Account */}
      {activeTab === 'register' && (
        <form onSubmit={handleRegister} className="space-y-4">
          {error && <ErrorState message={error} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              required
            />
            <Input
              label="Phone (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="8+ chars, upper, lower & number."
              required
            />
            <Input
              label="Confirm Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Create Account
          </Button>
          <p className="text-center text-xs text-[#667780]">
            Already registered?{' '}
            <button
              type="button"
              onClick={() => switchTab('patient')}
              className="font-semibold text-[#0AA58F] hover:underline cursor-pointer"
            >
              Sign in
            </button>
          </p>
        </form>
      )}

      {/* Hospital Portal */}
      {activeTab === 'hospital' && (
        <form onSubmit={handleHospitalLogin} className="space-y-4">
          <div className="flex items-center gap-2 rounded-2xl bg-[#DDF8EE] px-3 py-2 text-xs text-[#087B70]">
            <Building2 className="h-4 w-4 shrink-0" />
            Sign in with your authorized hospital admin or staff email.
          </div>
          {error && <ErrorState message={error} />}
          <Input
            label="Official Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@hospital.org"
            required
          />
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
          <div className="flex items-center justify-between text-xs">
            <Link to="/hospital/forgot-password" className="font-medium text-[#0AA58F] hover:underline">
              Forgot password?
            </Link>
            <Link to="/hospital/register" className="font-semibold text-[#087B70] hover:underline">
              Register a Hospital →
            </Link>
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Sign In to Hospital Portal
          </Button>
          <p className="text-center text-xs text-[#667780]">
            Want to explore onboarding first?{' '}
            <Link to="/hospital" className="font-semibold text-[#0AA58F] hover:underline">
              Visit Hospital Portal Home
            </Link>
          </p>
        </form>
      )}

      {/* Admin Console */}
      {activeTab === 'admin' && (
        <form onSubmit={handleAdminLogin} className="space-y-4">
          <div className="flex items-center gap-2 rounded-2xl bg-[#DDF8EE] px-3 py-2 text-xs text-[#087B70]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Admin accounts are provisioned strictly via secure server configuration.
          </div>
          {error && <ErrorState message={error} />}
          <Input
            label="Admin Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Sign In as Admin
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function LoginPage() {
  return <UnifiedAuthPage defaultTab="patient" />;
}

export function RegisterPage() {
  return <UnifiedAuthPage defaultTab="register" />;
}

export function AdminLoginPage() {
  return <UnifiedAuthPage defaultTab="admin" />;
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
        <Button type="submit" className="w-full" loading={loading}>
          Request Reset Link
        </Button>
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
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Update Password
        </Button>
      </form>
    </AuthShell>
  );
}
