import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Building2,
  Calculator,
  FileSearch,
  Pill,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout/Layouts';
import { Card } from '../../components/ui';

const FEATURES = [
  {
    icon: Bot,
    title: 'AI Healthcare Navigation',
    desc: 'Understand symptoms in English or Hinglish and identify potentially relevant medical specialties with built-in emergency safety checks.',
  },
  {
    icon: Building2,
    title: 'Hospital & Doctor Discovery',
    desc: 'Search hospitals and doctors by city, PIN code, specialty, or location with clear source and verification labels.',
  },
  {
    icon: Calculator,
    title: 'Transparent Cost Estimation',
    desc: 'Review itemized treatment and diagnostic cost ranges by room category without fabricated hospital quotes.',
  },
  {
    icon: FileSearch,
    title: 'Medical Bill Analyzer',
    desc: 'Upload bills securely, validate arithmetic deterministically, review possible duplicate entries, and export a PDF report.',
  },
  {
    icon: Pill,
    title: 'Medicine Cost Comparison',
    desc: 'Compare products strictly matching active ingredients, strength, dosage form, route, and release mechanism.',
  },
  {
    icon: Wallet,
    title: 'Healthcare Budget Planner',
    desc: 'Organize planned vs actual medical expenses across consultations, diagnostics, hospitalization, and medicines.',
  },
];

export function LandingPage() {
  return (
    <PublicLayout>
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F7F4] px-3 py-1 text-xs font-semibold text-[#0F766E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Built for Transparent Healthcare in India
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-[#172B35] sm:text-5xl">
              Better Healthcare. Smarter Decisions. Lower Costs.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#64748B]">
              MedOnly helps patients navigate symptoms to the right specialty, compare hospitals and
              treatment costs transparently, review medical bills carefully, and plan healthcare
              expenses with confidence.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F766E]"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white px-6 py-3 text-sm font-semibold text-[#172B35] hover:bg-[#F8FAFC]"
              >
                Explore Features
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-[#E8F7F4]/60 p-6">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0D9488]">
                Illustrative Platform Workflow
              </p>
              <ul className="mt-4 space-y-3 text-sm text-[#172B35]">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F7F4] text-xs font-bold text-[#0D9488]">1</span>
                  <span>Describe concerns → receive specialty navigation (not a diagnosis).</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F7F4] text-xs font-bold text-[#0D9488]">2</span>
                  <span>Explore hospitals, doctors, and traceable treatment cost ranges.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F7F4] text-xs font-bold text-[#0D9488]">3</span>
                  <span>Verify bills for arithmetic discrepancies and potential duplicates.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F7F4] text-xs font-bold text-[#0D9488]">4</span>
                  <span>Compare equivalent medicine formulations with pharmacist safety guidance.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-[#172B35] sm:text-3xl">
            Everything you need to navigate care and costs
          </h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Every module separates deterministic calculations from AI explanations and clearly labels
            data provenance.
          </p>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title}>
                <div className="inline-flex rounded-lg bg-[#E8F7F4] p-2.5 text-[#0D9488]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#172B35]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{f.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="how-it-works" className="border-y border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold text-[#172B35]">How MedOnly Works</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { step: '01', title: 'Navigate Safely', body: 'Start with symptom navigation and clear red-flag guidance before booking any specialist.' },
              { step: '02', title: 'Compare Transparently', body: 'Review comparable room categories, included components, and data verification dates.' },
              { step: '03', title: 'Plan & Verify', body: 'Track budgets and verify hospital bills with deterministic math checks and downloadable reports.' },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                <span className="text-xs font-bold text-[#0D9488]">STEP {item.step}</span>
                <h3 className="mt-2 text-base font-semibold text-[#172B35]">{item.title}</h3>
                <p className="mt-1.5 text-sm text-[#64748B]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="cost-optimization" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <Card className="bg-[#E8F7F4]/50">
          <h2 className="text-xl font-bold text-[#172B35]">Honest Cost Intelligence</h2>
          <p className="mt-2 max-w-3xl text-sm text-[#64748B]">
            MedOnly never fabricates hospital ratings, doctor credentials, pharmacy stock, or final
            treatment bills. When verified records are unavailable, we explicitly state so. Demo
            entries are always flagged as illustrative.
          </p>
        </Card>
      </section>

      <section id="about" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <h2 className="text-lg font-bold text-[#172B35]">About MedOnly</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
            MedOnly is built for patients seeking clarity before and after medical care. It supports
            informed conversations with qualified doctors, pharmacists, and hospital billing teams —
            it never replaces licensed medical professionals.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
