import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Building2,
  Calculator,
  FileSearch,
  GitCompare,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  ShieldCheck,
  Stethoscope,
  TestTubes,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function MedOnlyLogo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 font-bold text-[#172B35]">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D9488] text-white">
        <HeartPulse className="h-5 w-5" />
      </span>
      <span className="text-lg tracking-tight">
        Med<span className="text-[#0D9488]">Only</span>
      </span>
    </Link>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <MedOnlyLogo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#64748B] md:flex">
            <a href="#features" className="hover:text-[#0D9488]">Features</a>
            <a href="#how-it-works" className="hover:text-[#0D9488]">How It Works</a>
            <a href="#cost-optimization" className="hover:text-[#0D9488]">Cost Intelligence</a>
            <a href="#about" className="hover:text-[#0D9488]">About</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#172B35] hover:bg-[#F1F5F9]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F766E]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <MedOnlyLogo />
            <p className="mt-1 text-xs">Better Healthcare. Smarter Decisions. Lower Costs.</p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs">
            <Link to="/login" className="hover:text-[#0D9488]">Patient Portal</Link>
            <Link to="/admin/login" className="hover:text-[#0D9488]">Admin Portal</Link>
            <span>© {new Date().getFullYear()} MedOnly</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

const PATIENT_NAV = [
  { to: '/patient/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/patient/assistant', label: 'AI Assistant', icon: Bot },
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

export function PatientLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {open && (
        <div
          className="fixed inset-0 z-30 bg-[#172B35]/30 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#E2E8F0] bg-white transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <MedOnlyLogo to="/patient/dashboard" />
          <button
            className="rounded p-1 text-[#64748B] lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {PATIENT_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E8F7F4] text-[#0F766E]'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B35]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-[#E2E8F0] p-3">
          <div className="mb-2 px-3">
            <p className="truncate text-sm font-medium text-[#172B35]">{user?.fullName}</p>
            <p className="truncate text-xs text-[#64748B]">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <p className="hidden text-xs text-[#64748B] sm:block">
            Better Healthcare. Smarter Decisions. Lower Costs.
          </p>
          <div className="flex items-center gap-3">
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin/dashboard"
                className="inline-flex items-center gap-1 rounded-lg bg-[#E8F7F4] px-2.5 py-1.5 text-xs font-medium text-[#0F766E]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <Link
              to="/patient/notifications"
              className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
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
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <aside className="hidden w-60 flex-col border-r border-[#E2E8F0] bg-white md:flex">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <MedOnlyLogo to="/admin/dashboard" />
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#0D9488]">
            Admin Console
          </p>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          <NavLink
            to="/admin/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                isActive ? 'bg-[#E8F7F4] text-[#0F766E]' : 'text-[#64748B] hover:bg-[#F8FAFC]'
              }`
            }
          >
            <ShieldCheck className="h-4 w-4" />
            Overview & Management
          </NavLink>
        </nav>
        <div className="border-t border-[#E2E8F0] p-3">
          <p className="truncate px-3 text-xs font-medium text-[#172B35]">{user?.email}</p>
          <button
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-6 py-3">
          <span className="text-sm font-semibold text-[#172B35]">MedOnly Administration</span>
          <Link to="/patient/dashboard" className="text-xs font-medium text-[#0D9488] hover:underline">
            View Patient Portal
          </Link>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
