import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError, apiRequest, setAccessToken } from '../../services/api';
import { MedOnlyLogo } from '../../components/layout/Layouts';
import { Button, ErrorState, Input } from '../../components/ui';

type AuthTab = 'patient' | 'register' | 'hospital' | 'admin';

const TABS: Array<{ id: AuthTab; shortLabel: string; label: string; icon: typeof User }> = [
  { id: 'patient', shortLabel: 'Patient', label: 'Patient Sign In', icon: User },
  { id: 'register', shortLabel: 'Register', label: 'Create Account', icon: UserPlus },
  { id: 'hospital', shortLabel: 'Hospital', label: 'Hospital Portal', icon: Building2 },
  { id: 'admin', shortLabel: 'Admin', label: 'Admin Console', icon: ShieldCheck },
];

const PORTAL_HIGHLIGHTS: Record<AuthTab, { badge: string; heading: string; points: string[] }> = {
  patient: {
    badge: 'Patient Portal',
    heading: 'Your healthcare journey in one place.',
    points: [
      'AI Health Assistant in English, Hindi & Hinglish',
      'Compare equivalent medicines & treatment costs',
      'Simplify lab reports & analyze medical bills privately',
    ],
  },
  register: {
    badge: 'Free Patient Account',
    heading: 'Start making smarter healthcare decisions.',
    points: [
      'Save favorite hospitals, doctors & medicines',
      'Create personalized healthcare budgets & estimates',
      'Your medical reports stay private & owner-only',
    ],
  },
  hospital: {
    badge: 'Provider Portal',
    heading: 'Connect your hospital with patients transparently.',
    points: [
      'Manage hospital profile, map location & facilities',
      'Invite authorized hospital staff with scoped roles',
      'Submit pricing & verification documents securely',
    ],
  },
  admin: {
    badge: 'Restricted Access',
    heading: 'Platform governance & data verification.',
    points: [
      'Review hospital onboarding & location approvals',
      'Monitor catalog pricing, medicines & audit logs',
      'Strict role-based access for authorized admins only',
    ],
  },
};

function PasswordField({
  label,
  value,
  onChange,
  placeholder = '••••••••',
  hint,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  hint?: string;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        label={label}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        hint={hint}
        required={required}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-9 rounded-lg p-1 text-[#667780] hover:bg-[#F1F6F6] hover:text-[#172B3A] cursor-pointer"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-glass-float absolute -left-24 top-16 h-72 w-72 rounded-full bg-[#DDF8EE]/80 blur-3xl" />
        <div className="animate-glass-float-delayed absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#DCEBFF]/80 blur-3xl" />
        <div className="absolute bottom-16 left-1/3 h-72 w-72 rounded-full bg-[#EFE9FF]/70 blur-3xl" />
      </div>
      <div className="mb-5 flex w-full max-w-md items-center justify-between">
        <MedOnlyLogo />
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-semibold text-[#667780] hover:text-[#0AA58F]">
          <ArrowLeft className="h-3.5 w-3.5" /> Home
        </Link>
      </div>
      <div className="glass-card-strong w-full max-w-md p-6 sm:p-7">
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

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
      const res = await apiRequest<{ accessToken: string; redirectTo: string }>(
        '/hospital/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
          skipAuthRefresh: true,
        },
      );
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
      subtitle: 'Sign in to access your health dashboard, reports & budgets.',
    },
    register: {
      title: 'Create your account',
      subtitle: 'Free patient access to transparent costs & AI navigation.',
    },
    hospital: {
      title: 'Hospital Portal',
      subtitle: 'Sign in with your authorized hospital admin or staff email.',
    },
    admin: {
      title: 'Admin Console',
      subtitle: 'Authorized MedOnly administrator access only.',
    },
  };

  const info = PORTAL_HIGHLIGHTS[activeTab];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-glass-float absolute -left-24 top-16 h-72 w-72 rounded-full bg-[#DDF8EE]/80 blur-3xl" />
        <div className="animate-glass-float-delayed absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#DCEBFF]/80 blur-3xl" />
        <div className="absolute bottom-16 left-1/3 h-72 w-72 rounded-full bg-[#EFE9FF]/70 blur-3xl" />
      </div>

      {/* Top row: logo + back link */}
      <div className="mb-5 flex w-full max-w-4xl items-center justify-between">
        <MedOnlyLogo />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#172B3A]/10 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#667780] backdrop-blur-md transition hover:bg-white hover:text-[#0AA58F]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
      </div>

      {/* Split Glass Card */}
      <div className="glass-card-strong grid w-full max-w-4xl overflow-hidden md:grid-cols-12">
        {/* Left Brand Panel (desktop) */}
        <aside className="hidden flex-col justify-between bg-gradient-to-br from-[#075E66] via-[#087B70] to-[#0AA58F] p-8 text-white md:col-span-5 md:flex">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-[#DDF8EE]">
              <Sparkles className="h-3.5 w-3.5" />
              {info.badge}
            </span>
            <h2 className="mt-5 font-[Manrope] text-2xl font-extrabold leading-snug tracking-tight">
              {info.heading}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/80">
              Better Healthcare. Smarter Decisions. Lower Costs.
            </p>
            <ul className="mt-7 space-y-3 text-xs text-white/90">
              {info.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7CE7CB]" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-8 flex items-center gap-2 border-t border-white/15 pt-4 text-[11px] text-white/75">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>Encrypted sessions &amp; strict role-based isolation</span>
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="p-5 sm:p-8 md:col-span-7">
          {/* Clean Single-Line Portal Tabs */}
          <div
            className="mb-6 grid grid-cols-4 gap-1 rounded-2xl border border-[#172B3A]/8 bg-[#F2F7F6] p-1"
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
                  className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#087B70] shadow-sm ring-1 ring-[#0AA58F]/20'
                      : 'text-[#667780] hover:text-[#172B3A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="mb-5">
            <h1 className="font-[Manrope] text-2xl font-extrabold tracking-tight text-[#172B3A]">
              {meta[activeTab].title}
            </h1>
            <p className="mt-1 text-sm text-[#667780]">{meta[activeTab].subtitle}</p>
          </div>

          {/* Patient Sign In */}
          {activeTab === 'patient' && (
            <form onSubmit={handlePatientLogin} className="space-y-4">
              {error && <ErrorState message={error} />}
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
              <PasswordField label="Password" value={password} onChange={setPassword} />
              <div className="flex items-center justify-end">
                <Link to="/forgot-password" className="text-xs font-semibold text-[#0AA58F] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Sign In to Patient Portal
              </Button>
              <p className="pt-1 text-center text-xs text-[#667780]">
                New to MedOnly?{' '}
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className="font-bold text-[#0AA58F] hover:underline cursor-pointer"
                >
                  Create a free account
                </button>
              </p>
            </form>
          )}

          {/* Create Account */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              {error && <ErrorState message={error} />}
              <div className="grid gap-3.5 sm:grid-cols-2">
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
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
              <div className="grid gap-3.5 sm:grid-cols-2">
                <PasswordField
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  hint="8+ chars, upper, lower & number"
                />
                <PasswordField
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                />
              </div>
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Create Patient Account
              </Button>
              <p className="pt-1 text-center text-xs text-[#667780]">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchTab('patient')}
                  className="font-bold text-[#0AA58F] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {/* Hospital Portal */}
          {activeTab === 'hospital' && (
            <form onSubmit={handleHospitalLogin} className="space-y-4">
              {error && <ErrorState message={error} />}
              <Input
                label="Official Hospital Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@hospital.org"
                required
              />
              <PasswordField label="Password" value={password} onChange={setPassword} />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <Link to="/hospital/forgot-password" className="font-semibold text-[#0AA58F] hover:underline">
                  Forgot password?
                </Link>
                <Link to="/hospital/register" className="font-bold text-[#087B70] hover:underline">
                  Register a new hospital →
                </Link>
              </div>
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Sign In to Hospital Portal
              </Button>
              <p className="pt-1 text-center text-xs text-[#667780]">
                Learn about onboarding at{' '}
                <Link to="/hospital" className="font-bold text-[#0AA58F] hover:underline">
                  Hospital Portal Home
                </Link>
              </p>
            </form>
          )}

          {/* Admin Console */}
          {activeTab === 'admin' && (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="flex items-center gap-2 rounded-2xl border border-[#0AA58F]/20 bg-[#EFFAF6] px-3.5 py-2.5 text-xs font-medium text-[#087B70]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Admin accounts are provisioned strictly via secure server configuration.
              </div>
              {error && <ErrorState message={error} />}
              <Input
                label="Admin Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@medonly.in"
                required
              />
              <PasswordField label="Password" value={password} onChange={setPassword} />
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Sign In as Administrator
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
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
        <PasswordField label="New Password" value={newPassword} onChange={setNewPassword} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Update Password
        </Button>
      </form>
    </AuthShell>
  );
}
