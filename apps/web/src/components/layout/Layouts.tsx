import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Building2,
  Calculator,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileSearch,
  FileText,
  GitCompare,
  HeartPulse,
  Home,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Tags,
  TestTubes,
  User,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { GlassDropdown } from '../ui';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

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
    <Link to={to} className="inline-flex items-center gap-2.5 font-bold text-[#172B3A]">
      <span className="bg-teal-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-[0_8px_18px_-6px_rgba(10,165,143,0.55)]">
        <HeartPulse className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="font-[Manrope] text-xl font-extrabold tracking-tight">
        Med<span className="text-[#0AA58F]">Only</span>
      </span>
    </Link>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loginMenuOpen, setLoginMenuOpen] = useState(false);
  const { t } = useTranslation();

  const portalLinks = [
    { to: '/login?tab=patient', label: 'Patient Sign In', desc: 'Dashboard, reports & budgets', icon: User },
    { to: '/login?tab=register', label: 'Create Account', desc: 'Start free as a patient', icon: UserPlus },
    { to: '/login?tab=hospital', label: 'Hospital Portal', desc: 'Provider & staff login', icon: Building2 },
    { to: '/login?tab=admin', label: 'Admin Console', desc: 'Authorized platform admins', icon: ShieldCheck },
  ];

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Subtle floating glass ambient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-glass-float absolute -left-24 top-16 h-72 w-72 rounded-full bg-[#DDF8EE]/80 blur-3xl" />
        <div className="animate-glass-float-delayed absolute -right-24 top-32 h-80 w-80 rounded-full bg-[#DCEBFF]/80 blur-3xl" />
        <div className="absolute bottom-24 left-1/3 h-72 w-72 rounded-full bg-[#EFE9FF]/70 blur-3xl" />
      </div>

      {/* Floating Capsule Glass Navbar */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 lg:px-8">
        <div className="glass-navbar mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-full px-4 py-2 sm:px-5">
          <div className="shrink-0">
            <MedOnlyLogo />
          </div>

          <nav
            className="hidden items-center gap-1 whitespace-nowrap text-sm font-medium text-[#667780] lg:flex"
            aria-label="Primary"
          >
            <GlassDropdown
              label="Features"
              items={[
                { label: 'AI Health Assistant', description: 'Guided navigation in EN, HI & Hinglish', to: '/patient/assistant' },
                { label: 'Find Hospitals & Doctors', description: 'Source-verified directory search', to: '/patient/hospitals' },
                { label: 'Cost Intelligence', description: 'Transparent room-matched ranges', to: '/patient/cost-estimator' },
                { label: 'Medical Bill Analyzer', description: 'Deterministic checks & review flags', to: '/patient/bill-analyzer' },
                { label: 'Report Simplifier', description: 'Simple-language lab & scan insights', to: '/patient/report-simplifier' },
                { label: 'Medicine Optimizer', description: 'Strict equivalence price comparisons', to: '/patient/medicines' },
                { label: 'Budget Planner', description: 'Planned vs actual expense tracking', to: '/patient/budget' },
              ]}
            />
            <a
              href="#how-it-works"
              className="whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/75 hover:text-[#0AA58F]"
            >
              How It Works
            </a>
            <a
              href="#cost-intelligence"
              className="whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/75 hover:text-[#0AA58F]"
            >
              Cost Intelligence
            </a>
            <GlassDropdown
              label="Resources"
              items={[
                { label: 'Symptom Guide', description: 'Explore potentially relevant specialties', to: '/patient/symptom-navigation' },
                { label: 'Hospital Comparison', description: 'Compare matching treatment pricing', to: '/patient/compare' },
                { label: 'Diagnostic Prices', description: 'Sourced lab & imaging ranges', to: '/patient/diagnostics' },
              ]}
            />
            <a
              href="#about"
              className="whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/75 hover:text-[#0AA58F]"
            >
              About
            </a>
          </nav>

          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <LanguageSwitcher />
            <div className="relative">
              <button
                type="button"
                onClick={() => setLoginMenuOpen((o) => !o)}
                onKeyDown={(e) => e.key === 'Escape' && setLoginMenuOpen(false)}
                aria-expanded={loginMenuOpen}
                aria-haspopup="menu"
                className="bg-teal-gradient inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-5 py-2 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(10,165,143,0.65)] transition-all hover:brightness-105 cursor-pointer"
              >
                {t('common.signIn')}
                <ChevronDown className={`h-4 w-4 transition-transform ${loginMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {loginMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setLoginMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="menu"
                    className="glass-card-strong absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden p-1.5 shadow-xl"
                  >
                    {portalLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setLoginMenuOpen(false)}
                          className="flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#EFFAF6]"
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DDF8EE] text-[#087B70]">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#172B3A]">{item.label}</p>
                            <p className="truncate text-[11px] text-[#667780]">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setMobileMenu((s) => !s)}
              className="rounded-full p-2 text-[#172B3A] hover:bg-white cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="glass-card-strong mx-auto mt-2 max-w-7xl p-4 lg:hidden">
            <div className="flex flex-col gap-1 text-sm font-medium text-[#172B3A]">
              <a href="#features" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EFFAF6]">Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EFFAF6]">How It Works</a>
              <a href="#cost-intelligence" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EFFAF6]">Cost Intelligence</a>
              <a href="#about" onClick={() => setMobileMenu(false)} className="rounded-xl px-3 py-2 hover:bg-[#EFFAF6]">About</a>
              <div className="mt-2 border-t border-[#172B3A]/8 pt-3">
                <p className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-[#899AA3]">
                  Login &amp; Portals
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {portalLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenu(false)}
                        className="flex items-center gap-2.5 rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-xs font-bold text-[#172B3A] hover:border-[#0AA58F]"
                      >
                        <Icon className="h-4 w-4 text-[#0AA58F]" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-12 px-4 pb-8 sm:px-6 lg:px-8">
        <div className="glass-card mx-auto max-w-7xl p-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <MedOnlyLogo />
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#667780]">
                Better Healthcare. Smarter Decisions. Lower Costs. Transparent healthcare navigation
                and medical cost intelligence designed for patients and families.
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#172B3A]">Platform</p>
              <ul className="mt-3 space-y-2 text-sm text-[#667780]">
                <li><a href="#features" className="hover:text-[#0AA58F]">Features</a></li>
                <li><Link to="/hospitals" className="hover:text-[#0AA58F]">Hospital Map</Link></li>
                <li><Link to="/hospitals/compare" className="hover:text-[#0AA58F]">Compare Hospitals</Link></li>
                <li><a href="#how-it-works" className="hover:text-[#0AA58F]">How It Works</a></li>
                <li><a href="#about" className="hover:text-[#0AA58F]">Transparency</a></li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#172B3A]">Portals</p>
              <ul className="mt-3 space-y-2 text-sm text-[#667780]">
                <li><Link to="/login" className="hover:text-[#0AA58F]">Patient Sign In</Link></li>
                <li><Link to="/register" className="hover:text-[#0AA58F]">Create Account</Link></li>
                <li><Link to="/hospital" className="hover:text-[#0AA58F]">Hospital Portal</Link></li>
                <li><Link to="/admin/login" className="hover:text-[#0AA58F]">Admin Console</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-[#172B3A]/8 pt-5 text-xs text-[#667780] sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} MedOnly. Informational healthcare navigation — not a substitute for professional medical care.</span>
            <span>Default currency: INR (₹)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

const NAV_GROUPS = [
  {
    label: 'Navigate',
    items: [
      { to: '/patient/dashboard', labelKey: 'nav.overview', icon: LayoutDashboard },
      { to: '/patient/assistant', labelKey: 'nav.aiAssistant', icon: Bot },
      { to: '/patient/symptom-navigation', labelKey: 'nav.symptomGuide', icon: Activity },
      { to: '/patient/hospitals', labelKey: 'nav.findHospitals', icon: Building2 },
      { to: '/patient/doctors', labelKey: 'nav.findDoctors', icon: Stethoscope },
    ],
  },
  {
    label: 'Costs & Bills',
    items: [
      { to: '/patient/cost-estimator', labelKey: 'nav.costIntelligence', icon: Calculator },
      { to: '/patient/compare', labelKey: 'nav.compareHospitals', icon: GitCompare },
      { to: '/patient/diagnostics', labelKey: 'nav.diagnostics', icon: TestTubes },
      { to: '/patient/bill-analyzer', labelKey: 'nav.billAnalyzer', icon: FileSearch },
      { to: '/patient/report-simplifier', labelKey: 'nav.reportSimplifier', icon: FileText },
      { to: '/patient/my-reports', labelKey: 'nav.myReports', icon: FileText },
      { to: '/patient/medicines', labelKey: 'nav.medicineOptimizer', icon: Pill },
      { to: '/patient/budget', labelKey: 'nav.budgetPlanner', icon: Wallet },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/patient/notifications', labelKey: 'nav.notifications', icon: Bell },
      { to: '/patient/profile', labelKey: 'nav.profileSaved', icon: User },
    ],
  },
];

export function PatientLayout({
  children,
}: {
  children: ReactNode;
  fullBleed?: boolean;
}) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="relative flex min-h-screen">
      {/* Ambient glassmorphic light orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-glass-float absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#DDF8EE]/65 blur-3xl" />
        <div className="animate-glass-float-delayed absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#DCEBFF]/65 blur-3xl" />
        <div className="absolute bottom-10 left-1/3 h-72 w-72 rounded-full bg-[#F1EBFF]/60 blur-3xl" />
      </div>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-[#172B3A]/30 backdrop-blur-[2px] lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`glass-sidebar fixed inset-y-0 left-0 z-40 flex flex-col transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          collapsed ? 'lg:w-[82px]' : 'w-[264px]'
        } ${open ? 'translate-x-0 w-[264px]' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between border-b border-[#172B3A]/6 px-4 py-4">
          {!collapsed ? (
            <MedOnlyLogo to="/patient/dashboard" />
          ) : (
            <Link
              to="/patient/dashboard"
              aria-label="MedOnly Home"
              className="bg-teal-gradient mx-auto flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-[0_8px_18px_-6px_rgba(10,165,143,0.55)]"
            >
              <HeartPulse className="h-5 w-5" />
            </Link>
          )}
          <button
            className="rounded-lg p-1.5 text-[#667780] hover:bg-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Patient navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[#899AA3]">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={collapsed ? t(item.labelKey) : undefined}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center ${
                          collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                        } rounded-xl py-2 text-sm font-medium transition-all ${
                          isActive
                            ? 'bg-gradient-to-r from-[#DDF8EE] to-[#EFFAF6] text-[#087B70] font-semibold shadow-xs'
                            : 'text-[#667780] hover:bg-white/75 hover:text-[#172B3A]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!collapsed && t(item.labelKey)}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#172B3A]/6 p-3">
          {!collapsed && (
            <div className="mb-2 flex items-center gap-2.5 rounded-2xl border border-white bg-white/75 p-2.5">
              <div className="bg-teal-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
                {initialsOf(user?.fullName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#172B3A]">{user?.fullName}</p>
                <p className="truncate text-xs text-[#667780]">{user?.email}</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="flex w-full items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2]/60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {!collapsed && t('common.signOut')}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6 lg:px-8">
          <div className="glass-navbar flex items-center justify-between rounded-full px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setOpen(true)}
                className="rounded-full p-2 text-[#667780] hover:bg-white lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <button
                onClick={() => setCollapsed((v) => !v)}
                className="hidden rounded-full p-2 text-[#667780] hover:bg-white hover:text-[#172B3A] lg:inline-flex cursor-pointer"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
              <span className="hidden text-xs font-medium text-[#667780] sm:inline">
                {t('common.tagline')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              {user?.role === 'ADMIN' && (
                <Link
                  to="/admin/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#DDF8EE] px-3 py-1.5 text-xs font-semibold text-[#087B70] hover:bg-[#C9F2E2]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}
              <Link
                to="/patient/notifications"
                className="rounded-full p-2 text-[#667780] transition-colors hover:bg-white hover:text-[#172B3A]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <Link
                to="/patient/profile"
                className="bg-teal-gradient flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                aria-label="Profile"
              >
                {initialsOf(user?.fullName)}
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-8">
          {children}
        </main>

        {/* Mobile Floating Glass Bottom Navigation */}
        <div className="pointer-events-none fixed inset-x-0 bottom-3.5 z-30 flex justify-center px-4 lg:hidden">
          <nav
            aria-label="Mobile quick navigation"
            className="glass-navbar pointer-events-auto flex items-center gap-1.5 rounded-full p-1.5"
          >
            {[
              { to: '/patient/dashboard', label: 'Overview', icon: Home },
              { to: '/patient/hospitals', label: 'Search', icon: Search },
              { to: '/patient/doctors', label: 'Doctors', icon: Calendar },
              { to: '/patient/assistant', label: 'AI Guide', icon: Sparkles },
              { to: '/patient/budget', label: 'Budget', icon: Wallet },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                      isActive
                        ? 'bg-teal-gradient text-white shadow-[0_8px_18px_-6px_rgba(10,165,143,0.65)]'
                        : 'text-[#667780] hover:bg-white hover:text-[#172B3A]'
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

const ADMIN_NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard & Health', icon: LayoutDashboard },
      { to: '/admin/patients', label: 'Patients & Users', icon: Users },
      { to: '/admin/verification', label: 'Verification Queue', icon: ClipboardCheck },
      { to: '/admin/hospital-applications', label: 'Hospital Applications', icon: Building2 },
      { to: '/admin/hospital-locations', label: 'Hospital Locations', icon: MapPin },
    ],
  },
  {
    label: 'Healthcare Catalog',
    items: [
      { to: '/admin/hospitals', label: 'Hospitals', icon: Building2 },
      { to: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
      { to: '/admin/specialties', label: 'Specialties', icon: Tags },
      { to: '/admin/treatments', label: 'Treatments', icon: Activity },
      { to: '/admin/pricing', label: 'Treatment Pricing', icon: IndianRupee },
      { to: '/admin/medicines', label: 'Medicine Catalog', icon: Pill },
      { to: '/admin/data-sources', label: 'Data Sources', icon: Database },
    ],
  },
  {
    label: 'Operations & AI',
    items: [
      { to: '/admin/bills', label: 'Bill Analysis Jobs', icon: FileSearch },
      { to: '/admin/ai-monitoring', label: 'AI Monitoring', icon: Bot },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'Governance',
    items: [
      { to: '/admin/administrators', label: 'Admins & Roles', icon: UserCog },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
      { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
    ],
  },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="relative flex min-h-screen">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-glass-float absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#DDF8EE]/60 blur-3xl" />
        <div className="animate-glass-float-delayed absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#DCEBFF]/60 blur-3xl" />
      </div>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-[#172B3A]/30 backdrop-blur-[2px] md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`glass-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col transition-transform duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#172B3A]/6 px-5 py-4">
          <div>
            <MedOnlyLogo to="/admin/dashboard" />
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#DDF8EE] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#087B70]">
              <ShieldCheck className="h-3 w-3" /> Admin Console
            </p>
          </div>
          <button
            className="rounded-lg p-1.5 text-[#667780] hover:bg-white md:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close admin navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-[#899AA3]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                          isActive
                            ? 'bg-gradient-to-r from-[#DDF8EE] to-[#EFFAF6] text-[#087B70] shadow-xs'
                            : 'text-[#667780] hover:bg-white/75 hover:text-[#172B3A]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#172B3A]/6 p-3">
          <div className="mb-2 rounded-2xl border border-white bg-white/75 px-3 py-2">
            <p className="truncate text-xs font-semibold text-[#172B3A]">{user?.fullName}</p>
            <p className="truncate text-[11px] text-[#667780]">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]/60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6 lg:px-8">
          <div className="glass-navbar flex items-center justify-between rounded-full px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setOpen(true)}
                className="rounded-full p-2 text-[#667780] hover:bg-white md:hidden"
                aria-label="Open admin navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-bold text-[#172B3A]">{t('admin.title')}</span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              <Link
                to="/patient/dashboard"
                className="rounded-full bg-[#DDF8EE] px-3.5 py-1.5 text-xs font-semibold text-[#087B70] hover:bg-[#C9F2E2]"
              >
                Switch to Patient View
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
