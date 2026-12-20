import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Building2,
  Calculator,
  CheckCircle2,
  FileSearch,
  GitCompare,
  Lock,
  Pill,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout/Layouts';
import { Badge, EcgSparkline } from '../../components/ui';

const FEATURES = [
  {
    icon: Bot,
    title: 'AI Healthcare Assistant',
    desc: 'Ask questions in English or Hinglish with built-in deterministic emergency safety checks.',
    accent: 'bg-[#DDF8EE] text-[#087B70]',
    to: '/patient/assistant',
  },
  {
    icon: Building2,
    title: 'Find Hospitals & Doctors',
    desc: 'Search by city, PIN code, specialty, or location with transparent verification labels.',
    accent: 'bg-[#EAF3FF] text-[#285CA8]',
    to: '/patient/hospitals',
  },
  {
    icon: Calculator,
    title: 'Treatment Cost Intelligence',
    desc: 'Review itemized treatment and diagnostic cost ranges by room category without fabricated quotes.',
    accent: 'bg-[#F3EEFF] text-[#6448BA]',
    to: '/patient/cost-estimator',
  },
  {
    icon: FileSearch,
    title: 'Medical Bill Analyzer',
    desc: 'Validate bill arithmetic deterministically, flag potential duplicates, and export PDF reports.',
    accent: 'bg-[#FFF3E3] text-[#B36B12]',
    to: '/patient/bill-analyzer',
  },
  {
    icon: Pill,
    title: 'Medicine Price Optimization',
    desc: 'Compare products strictly matching active ingredients, strength, dosage form, and release type.',
    accent: 'bg-[#FCECF3] text-[#AE3F70]',
    to: '/patient/medicines',
  },
  {
    icon: Wallet,
    title: 'Healthcare Budget Planner',
    desc: 'Track planned versus actual consultations, tests, treatments, and medicines privately.',
    accent: 'bg-[#E6F7EF] text-[#1A7A50]',
    to: '/patient/budget',
  },
];

function GlassHeroShowcase() {
  return (
    <div className="relative mx-auto flex min-h-[450px] w-full max-w-[500px] items-center justify-center sm:min-h-[500px]">
      {/* Soft ambient glass halos */}
      <div className="absolute left-6 top-10 h-56 w-56 rounded-full bg-[#DDF8EE] blur-3xl" aria-hidden="true" />
      <div className="absolute bottom-6 right-4 h-56 w-56 rounded-full bg-[#E1EEFF] blur-3xl" aria-hidden="true" />

      {/* Main smartphone mockup */}
      <div className="glass-card-strong relative z-10 w-[268px] overflow-hidden border-[6px] border-[#172B3A] p-0 sm:w-[290px]">
        <div className="bg-teal-gradient px-4 pb-5 pt-3 text-white">
          <div className="mx-auto mb-3 h-4 w-20 rounded-full bg-[#172B3A]" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/80">MedOnly Dashboard</p>
              <p className="text-base font-bold">Welcome back</p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <Sparkles className="h-4 w-4 text-white" />
            </span>
          </div>
          <div className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-[10px] backdrop-blur-sm">
            Illustrative Interface Preview
          </div>
        </div>

        <div className="space-y-3 bg-white/95 p-4">
          <div className="rounded-2xl border border-[#E4EBED] bg-[#EFFAF6] p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#087B70]">
              <span>Cost & Bill Check</span>
              <Badge tone="success">Active</Badge>
            </div>
            <EcgSparkline className="mt-2 h-8 w-full" />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[10px]">
            <div className="rounded-xl border border-[#E4EBED] bg-[#F1F7FF] p-2.5">
              <Building2 className="h-4 w-4 text-[#4D91F7]" />
              <p className="mt-1.5 font-bold text-[#172B3A]">Hospitals</p>
              <p className="text-[#667780]">Source-verified</p>
            </div>
            <div className="rounded-xl border border-[#E4EBED] bg-[#F6F3FF] p-2.5">
              <GitCompare className="h-4 w-4 text-[#9277E8]" />
              <p className="mt-1.5 font-bold text-[#172B3A]">Compare</p>
              <p className="text-[#667780]">Matching rooms</p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E4EBED] bg-white px-3 py-2 text-[10px]">
            <span className="font-semibold text-[#172B3A]">Emergency Check</span>
            <Badge tone="teal">108 / 112</Badge>
          </div>
        </div>
      </div>

      {/* Floating glass feature pills */}
      <div className="animate-glass-float glass-card-strong absolute -left-2 top-20 z-20 hidden max-w-[185px] p-3 sm:block">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DDF8EE] text-[#087B70]">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-[#172B3A]">AI Health Assistant</p>
            <p className="text-[9px] text-[#667780]">Navigation, not diagnosis</p>
          </div>
        </div>
      </div>

      <div className="animate-glass-float-delayed glass-card-strong absolute -right-2 bottom-20 z-20 hidden max-w-[195px] p-3 sm:block">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E3] text-[#B36B12]">
            <FileSearch className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-[#172B3A]">Medical Bill Analysis</p>
            <p className="text-[9px] text-[#667780]">Needs Review flags</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pt-20">
        <div className="lg:col-span-6">
          <Badge tone="teal" className="mb-5 px-3.5 py-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            Better Healthcare. Smarter Decisions. Lower Costs.
          </Badge>
          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#172B3A] sm:text-5xl lg:text-[58px]">
            Your Healthcare Journey, Connected{' '}
            <span className="text-gradient-teal">A to Z.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#667780]">
            Navigate symptoms to the right specialty, compare transparent hospital prices, analyze
            medical bills, and organize your healthcare budget — all in one modern platform.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/register"
              className="bg-teal-gradient inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(10,165,143,0.6)] transition-all hover:brightness-105"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="glass-card inline-flex items-center rounded-full px-6 py-3.5 text-sm font-semibold text-[#172B3A] transition-colors hover:bg-white"
            >
              See How It Works
            </a>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#667780]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#39B980]" /> Verified Information
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#39B980]" /> Transparent Costs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#39B980]" /> Your Data, Your Control
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <GlassHeroShowcase />
        </div>
      </section>

      {/* Feature Overview */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0AA58F]">Platform Modules</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#172B3A] sm:text-4xl">
            Every tool designed for clarity and lower stress
          </h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Link
                key={f.title}
                to={f.to}
                className="glass-card group flex flex-col p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#0AA58F]/35 hover:shadow-[0_18px_40px_-16px_rgba(8,123,112,0.18)]"
              >
                <span className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${f.accent}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#172B3A] group-hover:text-[#087B70]">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#667780]">{f.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="glass-card-strong p-8 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0AA58F]">Connected Workflow</p>
          <h2 className="mt-2 text-2xl font-extrabold text-[#172B3A] sm:text-3xl">How MedOnly works</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-5">
            {[
              'Share your healthcare concern',
              'Explore relevant specialties',
              'Compare hospitals & costs',
              'Understand bills & medicines',
              'Plan your healthcare expenses',
            ].map((step, i) => (
              <div key={step} className="rounded-2xl border border-white bg-[#F8FBFA]/90 p-4">
                <span className="bg-teal-gradient inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white">
                  {i + 1}
                </span>
                <p className="mt-3 text-sm font-semibold leading-snug text-[#172B3A]">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Transparency */}
      <section id="cost-intelligence" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div id="about" className="bg-teal-gradient rounded-3xl p-8 text-white shadow-[0_24px_60px_-24px_rgba(8,123,112,0.45)] sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#DDF8EE]">Transparency First</p>
              <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                Verified sources, honest limits, and private-by-design records
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85">
                MedOnly never fabricates hospital ratings, doctor credentials, pharmacy stock, or
                final bills. Automated checks assist your conversations — never replace licensed
                medical professionals.
              </p>
            </div>
            <Link
              to="/register"
              className="shrink-0 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#087B70] shadow-xs hover:bg-[#EFFAF6]"
            >
              Create Free Account
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
