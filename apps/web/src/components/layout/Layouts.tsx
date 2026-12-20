import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Building2,
  Calculator,
  Calendar,
  FileSearch,
  GitCompare,
  HeartPulse,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TestTubes,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function initialsOf(name?: string) {
  if (!name) return 'MO';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');
}

export function MedOnlyLogo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 font-bold text-[#10231C]">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2EB872] text-white shadow-[0_8px_18px_-6px_rgba(46,184,114,0.6)]">
        <HeartPulse className="h-5 w-5" />
      </span>
      <span className="font-[Manrope] text-xl font-extrabold tracking-tight">
        med<span className="text-[#2EB872]">only</span>
      </span>
    </Link>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#F4FAF7]">
      <header className="sticky top-0 z-30 border-b border-[#E2ECE6] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <MedOnlyLogo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#5A6B63] md:flex" aria-label="Primary">
            <a href="#features" className="hover:text-[#2EB872] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[#2EB872] transition-colors">How It Works</a>
            <a href="#trust" className="hover:text-[#2EB872] transition-colors">Transparency</a>
          </nav>
          <div className="hidden items-center gap-2.5 md:flex">
            <Link
              to="/login"
              className="rounded-full px-4 py-2 text-sm font-semibold text-[#10231C] hover:bg-[#EAF8F0] transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-full bg-[#2EB872] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1F9359] shadow-[0_8px_18px_-8px_rgba(46,184,114,0.6)] transition-all"
            >
              Get Started
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenu((s) => !s)}
            className="rounded-xl p-2 text-[#5A6B63] hover:bg-[#EAF8F0] md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileMenu && (
          <div className="border-t border-[#E2ECE6] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1.5 text-sm font-medium text-[#10231C]">
              <a href="#features" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EAF8F0]">Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EAF8F0]">How It Works</a>
              <a href="#trust" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EAF8F0]">Transparency</a>
              <div className="mt-2 flex gap-2 border-t border-[#E2ECE6] pt-3">
                <Link to="/login" className="flex-1 rounded-full border border-[#E2ECE6] py-2.5 text-center font-semibold">Sign In</Link>
                <Link to="/register" className="flex-1 rounded-full bg-[#2EB872] py-2.5 text-center font-semibold text-white">Get Started</Link>
              </div>
            </div>
          </div>
        )}
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[#E2ECE6] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-[#5A6B63] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <MedOnlyLogo />
            <p className="mt-1.5 text-xs">Better Healthcare. Smarter Decisions. Lower Costs.</p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium">
            <Link to="/login" className="hover:text-[#556E4F]">Patient Portal</Link>
            <Link to="/admin/login" className="hover:text-[#556E4F]">Admin Portal</Link>
            <span>© {new Date().getFullYear()} MedOnly</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

const PATIENT_NAV = [
  { to: '/patient/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/patient/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/patient/symptom-navigation', label: 'Symptom Guide', icon: Activity },
  { to: '/patient/hospitals', label: 'Hospitals', icon: Building2 },
  { to: '/patient/doctors', label: 'Doctors', icon: Stethoscope },
  { to: '/patient/cost-estimator', label: 'Cost Estimator', icon: Calculator },
  { to: '/patient/compare', label: 'Compare Hospitals', icon: GitCompare },
  { to: '/patient/diagnostics', label: 'Diagnostics', icon: TestTubes },
  { to: '/patient/budget', label: 'Budget Planner', icon: Wallet },
  { to: '/patient/bill-analyzer', label: 'Bill Analyzer', icon: FileSearch },
  { to: '/patient/medicines', label: 'Medicine Optimizer', icon: Pill },
  { to: '/patient/notifications', label: 'Notifications', icon: Bell },
  { to: '/patient/profile', label: 'Profile', icon: User },
];

// Matches the 5-icon floating pill bottom navigation bar from the reference UI
const FLOATING_DOCK_ITEMS = [
  { to: '/patient/dashboard', label: 'Home', icon: Home },
  { to: '/patient/hospitals', label: 'Search', icon: Search },
  { to: '/patient/doctors', label: 'Appointments', icon: Calendar },
  { to: '/patient/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/patient/medicines', label: 'Pharmacy', icon: Truck },
];

export function PatientLayout({
  children,
  fullBleed = false,
}: {
  children: ReactNode;
  fullBleed?: boolean;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="sage-shell-bg flex min-h-screen">
      {open && (
        <div
          className="fixed inset-0 z-40 bg-[#141B16]/25 backdrop-blur-xs lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/70 bg-white/75 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#DCE4DA]/70 px-5 py-4">
          <MedOnlyLogo to="/patient/dashboard" />
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#5F6B62] shadow-xs lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {PATIENT_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#6E8967] text-white shadow-[0_8px_18px_-8px_rgba(92,117,86,0.65)]'
                      : 'text-[#5F6B62] hover:bg-white/80 hover:text-[#141B16]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-[#DCE4DA]/70 p-3.5">
          <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl bg-white/80 px-3 py-2.5">
            <img
              src="/images/user-avatar.jpg"
              alt={user?.fullName || 'Patient avatar'}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-[#DCE6D9]"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#141B16]">{user?.fullName || 'Patient'}</p>
              <p className="truncate text-[11px] text-[#5F6B62]">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FCE8E9] px-3 py-2 text-xs font-semibold text-[#9E2D34] hover:bg-[#F9D5D8] cursor-pointer transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/60 bg-white/55 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141B16] shadow-xs lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden rounded-full bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#556E4F] shadow-xs border border-white sm:inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6E8967]" />
              Smart HealthCare • MedOnly
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE6D9] px-3 py-1.5 text-xs font-semibold text-[#3F553B] hover:bg-[#CEDCCE]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Console
              </Link>
            )}
            <Link
              to="/patient/notifications"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141B16] shadow-[0_6px_16px_-8px_rgba(20,27,22,0.2)] hover:bg-[#EFF3EE] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
            </Link>
            <Link
              to="/patient/profile"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E7F5F4] text-xs font-bold text-[#075E66] hover:bg-[#DDF4EC]"
              aria-label="Profile"
            >
              {initialsOf(user?.fullName)}
            </Link>
          </div>
        </header>

        <main
          className={
            fullBleed
              ? 'mx-auto w-full max-w-6xl flex-1 p-3 pb-28 sm:p-6 lg:pb-8'
              : 'mx-auto w-full max-w-6xl flex-1 p-4 pb-28 sm:p-6 lg:pb-8'
          }
        >
          {children}
        </main>

        {/* Floating frosted pill bottom navigation bar (matching Screen 1 in uploaded design) */}
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 lg:hidden">
          <nav
            aria-label="Quick navigation"
            className="floating-pill-shadow pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/80 bg-white/80 p-1.5 backdrop-blur-xl"
          >
            {FLOATING_DOCK_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={item.label}
                  title={item.label}
                  className={({ isActive }) =>
                    `flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 ${
                      isActive
                        ? 'bg-[#6E8967] text-white shadow-[0_6px_16px_-4px_rgba(92,117,86,0.7)] scale-105'
                        : 'text-[#141B16]/75 hover:bg-[#E4ECE2] hover:text-[#141B16]'
                    }`
                  }
                >
                  <Icon className="h-[19px] w-[19px]" />
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="sage-shell-bg flex min-h-screen">
      <aside className="hidden w-64 flex-col border-r border-white/70 bg-white/75 backdrop-blur-xl md:flex">
        <div className="border-b border-[#DCE4DA]/70 px-5 py-4">
          <MedOnlyLogo to="/admin/dashboard" />
          <p className="mt-2 inline-flex rounded-full bg-[#DCE6D9] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#3F553B]">
            Admin Console
          </p>
        </div>
        <nav className="flex-1 space-y-1 p-3.5">
          <NavLink
            to="/admin/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-[#6E8967] text-white shadow-[0_8px_18px_-8px_rgba(92,117,86,0.65)]'
                  : 'text-[#5F6B62] hover:bg-white/80'
              }`
            }
          >
            <LayoutDashboard className="h-4 w-4" />
            Overview & Health
          </NavLink>
          <a href="#integrations" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#61727C] hover:bg-[#F1F6F6]">
            <Activity className="h-4 w-4" />
            Data Providers
          </a>
          <a href="#users" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#61727C] hover:bg-[#F1F6F6]">
            <User className="h-4 w-4" />
            Users Directory
          </a>
        </nav>
        <div className="border-t border-[#DCE4DA]/70 p-3.5">
          <p className="truncate px-2 text-xs font-semibold text-[#141B16]">{user?.email}</p>
          <button
            onClick={handleLogout}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full bg-[#FCE8E9] px-3 py-2 text-xs font-semibold text-[#9E2D34] hover:bg-[#F9D5D8] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/60 bg-white/55 px-6 py-3.5 backdrop-blur-xl">
          <span className="text-sm font-semibold text-[#141B16]">MedOnly Administration</span>
          <Link to="/patient/dashboard" className="rounded-full bg-[#DCE6D9] px-3.5 py-1.5 text-xs font-semibold text-[#3F553B] hover:bg-[#CEDCCE]">
            View Patient Portal
          </Link>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
