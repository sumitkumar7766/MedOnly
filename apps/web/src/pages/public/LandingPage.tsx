import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  Calculator,
  Calendar,
  ChevronRight,
  FileSearch,
  GitCompare,
  Heart,
  Home,
  Lock,
  MessageCircle,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout/Layouts';
import { Badge, EcgSparkline } from '../../components/ui';

const PILLARS = [
  {
    title: 'Built for Patients',
    desc: 'Navigate symptoms, discover hospitals, and track care from one calm workspace.',
    cta: 'See how it works',
    to: '#how-it-works',
    image: '/images/doctor-cardiology.jpg',
    accentBg: 'bg-[#EAF8F0]',
    icon: Heart,
  },
  {
    title: 'Trusted Specialties',
    desc: 'Structured symptom-to-specialty guidance without claiming automated diagnosis.',
    cta: 'Explore assistant',
    to: '/register',
    image: '/images/doctor-dermatology.jpg',
    accentBg: 'bg-[#E6F4F1]',
    icon: Stethoscope,
  },
  {
    title: 'Transparent Costs',
    desc: 'Compare itemized hospital pricing and diagnostics with explicit data provenance.',
    cta: 'Compare costs',
    to: '/register',
    image: '/images/med-pills.jpg',
    accentBg: 'bg-[#ECF7F2]',
    icon: Calculator,
  },
  {
    title: 'Bill & Medicine Check',
    desc: 'Validate medical bill arithmetic, flag duplicates, and compare equivalent medicines.',
    cta: 'Start analyzing',
    to: '/register',
    image: '/images/user-avatar.jpg',
    accentBg: 'bg-[#E9F6EE]',
    icon: FileSearch,
  },
];

const FEATURES = [
  { icon: Bot, title: 'AI Healthcare Assistant', desc: 'Guidance in English or Hinglish with deterministic emergency safety checks.' },
  { icon: Building2, title: 'Hospital & Doctor Discovery', desc: 'Search by city, PIN code, specialty, or location with verification badges.' },
  { icon: Calculator, title: 'Treatment Cost Estimator', desc: 'Itemized ranges by room category derived strictly from active records.' },
  { icon: GitCompare, title: 'Hospital Comparison', desc: 'Compare hospitals side by side on matching treatment and room type.' },
  { icon: FileSearch, title: 'Medical Bill Analyzer', desc: 'Deterministic math checks, duplicate candidate flags, and PDF reports.' },
  { icon: Pill, title: 'Medicine Price Optimizer', desc: 'Strict active-ingredient, strength, dosage form, and release matching.' },
];

function DualPhoneHeroVisual() {
  return (
    <div className="relative mx-auto flex min-h-[430px] w-full max-w-[430px] items-center justify-center sm:min-h-[470px]">
      {/* Back angled phone (Welcome / Sign-in screen) */}
      <div className="absolute left-0 top-12 w-[210px] -rotate-6 rounded-[32px] border-[6px] border-[#10231C] bg-white p-3.5 shadow-[0_26px_60px_-20px_rgba(12,61,53,0.28)] sm:left-4 sm:w-[225px]">
        <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-[#10231C]" />
        <p className="text-xs font-extrabold text-[#10231C]">Welcome</p>
        <p className="mt-0.5 text-[9px] text-[#5A6B63]">Sign in to continue your care</p>
        <div className="mt-3 space-y-2">
          <div className="h-7 rounded-xl border border-[#E2ECE6] bg-[#F4FAF7] px-2.5 flex items-center text-[9px] text-[#82948B]">
            you@example.com
          </div>
          <div className="h-7 rounded-xl border border-[#E2ECE6] bg-[#F4FAF7] px-2.5 flex items-center text-[9px] text-[#82948B]">
            ••••••••
          </div>
          <div className="mt-2 rounded-xl bg-[#2EB872] py-2 text-center text-[10px] font-bold text-white">
            Continue
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-1.5 text-center text-[10px] font-semibold text-[#10231C]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <div key={n} className="rounded-lg bg-[#F4FAF7] py-1.5">{n}</div>
          ))}
        </div>
      </div>

      {/* Front elevated phone (Green header dashboard) */}
      <div className="animate-subtle-float relative z-10 ml-auto w-[235px] overflow-hidden rounded-[36px] border-[6px] border-[#10231C] bg-white shadow-[0_36px_80px_-22px_rgba(12,61,53,0.4)] sm:w-[252px]">
        <div className="phone-header-gradient px-4 pb-5 pt-3 text-white">
          <div className="mx-auto mb-3 h-4 w-20 rounded-full bg-[#10231C]" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-base font-bold leading-tight">Hello!</p>
              <p className="text-[10px] text-white/85">How can we help you today?</p>
            </div>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </span>
          </div>
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            {[
              { label: 'AI Chat', icon: Bot },
              { label: 'Costs', icon: Calculator },
              { label: 'Bills', icon: FileSearch },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex flex-col items-center gap-1 rounded-xl bg-white/18 py-2 backdrop-blur-xs"
                >
                  <Icon className="h-3.5 w-3.5 text-white" />
                  <span className="text-[9px] font-semibold">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 px-3.5 py-3.5">
          <p className="text-[10px] font-bold text-[#10231C]">Quick Actions</p>
          {[
            { title: 'Symptom Guide', sub: 'Find the right specialty', icon: Activity },
            { title: 'Find Hospitals', sub: 'Search near your city', icon: Building2 },
            { title: 'Compare Medicines', sub: 'Match exact ingredients', icon: Pill },
            { title: 'Budget Planner', sub: 'Track expenses privately', icon: Wallet },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.title}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2ECE6] bg-[#F8FCFA] px-2.5 py-2"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF8F0] text-[#1F9359]">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-bold text-[#10231C]">{row.title}</p>
                  <p className="truncate text-[8px] text-[#5A6B63]">{row.sub}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-around border-t border-[#E2ECE6] bg-white px-2 py-2.5 text-[#82948B]">
          <span className="flex flex-col items-center gap-0.5 text-[#2EB872]">
            <Home className="h-3.5 w-3.5" />
            <span className="text-[7px] font-bold">Home</span>
          </span>
          <span className="flex flex-col items-center gap-0.5">
            <Search className="h-3.5 w-3.5" />
            <span className="text-[7px]">Discover</span>
          </span>
          <span className="flex flex-col items-center gap-0.5">
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="text-[7px]">AI</span>
          </span>
          <span className="flex flex-col items-center gap-0.5">
            <Calendar className="h-3.5 w-3.5" />
            <span className="text-[7px]">Care</span>
          </span>
          <span className="flex flex-col items-center gap-0.5">
            <User className="h-3.5 w-3.5" />
            <span className="text-[7px]">Profile</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <PublicLayout>
      {/* Reference-inspired Split Hero */}
      <section className="hero-ambient border-b border-[#E2ECE6]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF8F0] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1F9359]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Your Healthcare Cost Companion
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-[#10231C] sm:text-5xl">
              Your journey{' '}
              <span className="text-[#2EB872]">connected A to Z</span> for smarter, lower-cost care.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5A6B63]">
              Navigate symptoms to the right specialty, compare transparent hospital prices, analyze
              medical bills, and organize your healthcare budget — all in one modern platform.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-full bg-[#10231C] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_-10px_rgba(16,35,28,0.5)] transition-colors hover:bg-[#0C3D35]"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2EB872] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_-10px_rgba(46,184,114,0.55)] transition-colors hover:bg-[#1F9359]"
              >
                Sign In
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-1 rounded-full bg-[#EAF8F0] px-4 py-3 text-sm font-semibold text-[#16654C] transition-colors hover:bg-[#D7F2E3]"
              >
                Explore features <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <DualPhoneHeroVisual />
          </div>
        </div>

        {/* 4 Pillar Cards matching reference */}
        <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2ECE6] bg-white shadow-[0_6px_22px_-12px_rgba(12,61,53,0.12)] transition-all hover:-translate-y-0.5 hover:border-[#B9E2CC]"
                >
                  <div className={`relative h-36 overflow-hidden ${p.accentBg}`}>
                    <img
                      src={p.image}
                      alt={p.title}
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl bg-white/95 text-[#1F9359] shadow-xs">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-base font-bold text-[#10231C]">{p.title}</h3>
                    <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[#5A6B63]">{p.desc}</p>
                    <a
                      href={p.to}
                      className="mt-4 inline-flex items-center justify-center gap-1 rounded-full bg-[#F4FAF7] px-3.5 py-2 text-xs font-bold text-[#10231C] transition-colors hover:bg-[#EAF8F0] hover:text-[#16654C]"
                    >
                      {p.cta} <ChevronRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Deep Forest Teal Dashboard Preview Banner (matching right side of reference) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="emerald-banner-gradient overflow-hidden rounded-3xl p-6 text-white shadow-[0_24px_60px_-24px_rgba(12,61,53,0.45)] sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Badge tone="teal" className="border-white/25 bg-white/15 text-white">
                Unified Web & Mobile Workspace
              </Badge>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Better Healthcare. Smarter Decisions. Lower Costs.
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/85">
                Track healthcare budgets, inspect bill calculations, and browse verified hospital
                records from one synchronized dashboard across desktop and Expo mobile.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0C3D35] hover:bg-[#EAF8F0]"
                >
                  Open Free Account <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                <div className="rounded-xl bg-white p-4 text-[#10231C]">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6B63]">
                        Deterministic Engine Preview
                      </p>
                      <p className="mt-0.5 text-sm font-bold">Cost & Bill Integrity Overview</p>
                    </div>
                    <Badge tone="success">Active</Badge>
                  </div>
                  <div className="mt-4 rounded-xl bg-[#F4FAF7] p-3">
                    <EcgSparkline className="h-10 w-full" />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl border border-[#E2ECE6] p-2.5">
                      <p className="text-xs font-extrabold text-[#1F9359]">108 / 112</p>
                      <p className="text-[10px] text-[#5A6B63]">Safety Rule</p>
                    </div>
                    <div className="rounded-xl border border-[#E2ECE6] p-2.5">
                      <p className="text-xs font-extrabold text-[#0C3D35]">INR (₹)</p>
                      <p className="text-[10px] text-[#5A6B63]">Default Unit</p>
                    </div>
                    <div className="rounded-xl border border-[#E2ECE6] p-2.5">
                      <p className="text-xs font-extrabold text-[#1F9359]">Verified</p>
                      <p className="text-[10px] text-[#5A6B63]">Source Tags</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#2EB872]">Everything Included</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#10231C]">
            One platform for care navigation and medical cost clarity
          </h2>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-[#E2ECE6] bg-white p-6 shadow-[0_1px_2px_rgba(12,61,53,0.03)] transition-all hover:border-[#B9E2CC] hover:shadow-[0_12px_28px_-14px_rgba(12,61,53,0.16)]"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF8F0] text-[#1F9359]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-[#10231C]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5A6B63]">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works & Transparency */}
      <section id="how-it-works" className="border-t border-[#E2ECE6] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { step: '01', title: 'Tell us what you need', body: 'Describe symptoms, search a hospital or medicine, or upload a medical bill.' },
              { step: '02', title: 'Review transparent data', body: 'See relevant specialties, labeled pricing ranges, and deterministic math checks.' },
              { step: '03', title: 'Act with confidence', body: 'Save providers, track your budget, and prepare questions for your care team.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-[#E2ECE6] bg-[#F4FAF7] p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2EB872] text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-[#10231C]">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5A6B63]">{item.body}</p>
              </div>
            ))}
          </div>

          <div id="trust" className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#CFEAD9] bg-[#EAF8F0] p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F9359]">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#10231C]">Privacy & Honest Data Guarantee</h3>
                <p className="mt-0.5 text-xs text-[#3C564A]">
                  Uploaded bills stay private with strict owner-only access. Missing data sources are
                  explicitly labeled rather than fabricated.
                </p>
              </div>
            </div>
            <Link
              to="/register"
              className="shrink-0 rounded-full bg-[#10231C] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0C3D35]"
            >
              Start Free
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
