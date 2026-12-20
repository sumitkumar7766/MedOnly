import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Briefcase,
  Building2,
  Calculator,
  Calendar,
  Clock,
  FileSearch,
  Heart,
  Home,
  Mic,
  Moon,
  Pill,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout/Layouts';
import { Card, EcgSparkline } from '../../components/ui';

const FEATURES = [
  {
    icon: Bot,
    title: 'AI Healthcare Assistant',
    desc: 'Ask questions in English or Hinglish and get specialty guidance backed by deterministic emergency safety checks.',
  },
  {
    icon: Building2,
    title: 'Find Hospitals & Doctors',
    desc: 'Search by city, PIN code, specialty, or location with transparent source and verification status labels.',
  },
  {
    icon: Calculator,
    title: 'Treatment Cost Estimation',
    desc: 'Explore itemized treatment and diagnostic cost ranges by room category without fabricated quotes.',
  },
  {
    icon: GitCompare,
    title: 'Hospital Price Comparison',
    desc: 'Compare hospitals side by side strictly on matching treatment, room type, and data coverage.',
  },
  {
    icon: FileSearch,
    title: 'Medical Bill Analyzer',
    desc: 'Upload bills privately, verify arithmetic totals deterministically, and flag potential duplicate entries.',
  },
  {
    icon: Pill,
    title: 'Medicine Price Optimization',
    desc: 'Compare products matching active ingredients, strength, dosage form, route, and release mechanism.',
  },
  {
    icon: Wallet,
    title: 'Healthcare Budget Planner',
    desc: 'Track planned versus actual consultations, tests, treatments, and medicines privately in one place.',
  },
];

function ThreePhoneShowcase() {
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 pt-6 md:grid-cols-3">
      {/* Phone 1: Home / Dashboard */}
      <div className="mx-auto w-full max-w-[300px] rounded-[36px] border-[6px] border-[#1F2721] bg-[#EFF3EE] p-3 shadow-[0_30px_60px_-24px_rgba(32,48,34,0.38)]">
        <div className="flex items-center justify-between px-1 pb-3">
          <div className="flex items-center gap-2">
            <img
              src="/images/user-avatar.jpg"
              alt="Patient"
              className="h-8 w-8 rounded-full object-cover ring-2 ring-white"
            />
            <div>
              <p className="text-[11px] font-bold text-[#141B16]">Good Morning,</p>
              <p className="text-[10px] text-[#5F6B62]">Olivia Reed</p>
            </div>
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#141B16] shadow-xs">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mb-3 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1.5 shadow-xs">
          <Sparkles className="h-3 w-3 text-[#6E8967]" />
          <span className="flex-1 text-[9px] text-[#5F6B62]">Ask anything about your health</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0B0D0C] text-white">
            <Mic className="h-3 w-3" />
          </span>
        </div>

        <p className="mb-2 text-[10px] font-bold text-[#141B16]">Today&apos;s Overview</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white p-2.5 shadow-xs">
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FDE8EC] text-[#E94E66]">
                <Heart className="h-2.5 w-2.5 fill-[#E94E66]" />
              </span>
              <span className="text-[9px] font-bold text-[#141B16]">Heart rate</span>
            </div>
            <div className="mt-2 flex items-end gap-1">
              <EcgSparkline className="h-6 flex-1" />
              <span className="rounded-lg bg-[#6E8967] px-1.5 py-1 text-[8px] font-bold text-white">
                76 bpm
              </span>
            </div>
          </div>
          <div className="sage-sleep-gradient rounded-2xl p-2.5 shadow-xs">
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#6E8967]">
                <Moon className="h-2.5 w-2.5 fill-[#6E8967]" />
              </span>
              <span className="text-[9px] font-bold text-[#141B16]">Sleep</span>
            </div>
            <p className="mt-3 text-base font-bold text-[#141B16]">7h 24m</p>
          </div>
        </div>

        <div className="sage-meds-gradient relative mt-2 flex items-center overflow-hidden rounded-2xl px-2.5 py-2.5">
          <img
            src="/images/med-pills.jpg"
            alt=""
            className="absolute right-0 top-0 h-full w-2/3 object-cover object-right opacity-85"
          />
          <div className="relative z-10">
            <p className="text-[9px] font-bold text-[#141B16]">Medications Reminder</p>
            <p className="text-[8px] text-[#3C4B5A]">Paracetamol – 10:00 AM</p>
          </div>
        </div>

        <p className="mb-1.5 mt-3 text-[10px] font-bold text-[#141B16]">Upcoming Appointment</p>
        <div className="relative flex items-end justify-between overflow-hidden rounded-2xl bg-white p-2.5 shadow-xs">
          <div className="pb-1">
            <p className="text-[8px] text-[#5F6B62]">Cardiology</p>
            <p className="text-xs font-bold text-[#141B16]">Dr. Sarah Lee</p>
            <p className="mt-1 flex items-center gap-1 text-[8px] text-[#5F6B62]">
              <Clock className="h-2.5 w-2.5" /> Tomorrow, 4:30 PM
            </p>
            <span className="mt-2 inline-block rounded-full bg-[#EEF2ED] px-2 py-0.5 text-[7px] font-semibold text-[#3D4840]">
              Video Consultation
            </span>
          </div>
          <img
            src="/images/doctor-cardiology.jpg"
            alt="Dr. Sarah Lee"
            className="h-20 w-16 object-contain object-bottom mix-blend-multiply"
          />
          <span className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0B0D0C] text-white">
            <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>

        <div className="mt-3 flex items-center justify-around rounded-full bg-white/90 py-1.5 shadow-sm">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6E8967] text-white">
            <Home className="h-3 w-3" />
          </span>
          <Search className="h-3 w-3 text-[#5F6B62]" />
          <Calendar className="h-3 w-3 text-[#5F6B62]" />
          <Sparkles className="h-3 w-3 text-[#5F6B62]" />
          <Truck className="h-3 w-3 text-[#5F6B62]" />
        </div>
      </div>

      {/* Phone 2: AI Assistant */}
      <div className="sage-ai-gradient mx-auto w-full max-w-[300px] rounded-[36px] border-[6px] border-[#1F2721] p-3.5 text-white shadow-[0_36px_70px_-24px_rgba(38,56,39,0.5)] md:-translate-y-4">
        <p className="text-xl font-semibold leading-tight">How can I help you?</p>
        <p className="mt-1 text-[9px] text-white/80">
          Get instant insights powered by AI - simple, fast, reliable.
        </p>

        <div className="my-4 flex justify-center">
          <img
            src="/images/ai-orb.jpg"
            alt="AI Assistant orb"
            className="animate-orb-float h-32 w-32 rounded-full object-cover"
            style={{
              maskImage: 'radial-gradient(circle, black 64%, transparent 98%)',
              WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 98%)',
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            'How can I consult a doctor online?',
            'How do I manage my appointments?',
            'How do I check doctor availability?',
            'Where can I view my medical records?',
          ].map((label) => (
            <div key={label} className="glass-prompt-card rounded-2xl p-2.5 text-[#141B16]">
              <div className="flex justify-between">
                <span className="h-5 w-5 rounded-full bg-[#6E8967]" />
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
                  <ArrowUpRight className="h-2.5 w-2.5" />
                </span>
              </div>
              <p className="mt-2.5 text-[9px] font-semibold leading-snug">{label}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between rounded-full bg-[#0B0D0C] px-3 py-2 text-[9px] text-white/60">
          <span>Ask anything...</span>
          <Send className="h-3 w-3 text-white" />
        </div>
      </div>

      {/* Phone 3: Doctor Booking */}
      <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-[36px] border-[6px] border-[#1F2721] bg-[#EFF3EE] shadow-[0_30px_60px_-24px_rgba(32,48,34,0.38)]">
        <div className="grid grid-cols-2 items-end gap-1 px-3 pt-4">
          <div className="pb-3">
            <p className="text-[8px] font-semibold text-[#5F6B62]">Dermatology</p>
            <p className="text-sm font-bold leading-tight text-[#141B16]">Dr. Jonathan Miller</p>
            <p className="mt-1 text-[9px] text-[#5F6B62]">
              <strong className="text-[#141B16]">$110</strong> /session
            </p>
            <span className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-[#DCE6D9] px-1.5 py-0.5 text-[8px] font-bold text-[#141B16]">
              4.7 <Star className="h-2 w-2 fill-[#141B16]" />
            </span>
            <div className="mt-2 rounded-xl bg-white/85 p-2">
              <Briefcase className="h-3 w-3 text-[#5F6B62]" />
              <p className="mt-1 text-[10px] font-bold text-[#141B16]">10+ yrs</p>
              <p className="text-[7px] text-[#5F6B62]">Experience</p>
            </div>
          </div>
          <img
            src="/images/doctor-dermatology.jpg"
            alt="Dr. Jonathan Miller"
            className="h-36 w-full object-contain object-bottom mix-blend-multiply"
          />
        </div>

        <div className="rounded-t-2xl bg-[#E8EFE7] px-3 py-2.5">
          <p className="mb-1.5 text-[9px] font-bold text-[#141B16]">April 2026</p>
          <div className="grid grid-cols-7 gap-1 text-center text-[7px]">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
              <div
                key={idx}
                className={`rounded-full py-1 ${
                  idx === 2 ? 'bg-[#C4D6BF] font-bold text-[#141B16]' : 'text-[#5F6B62]'
                }`}
              >
                <div>{d}</div>
                <div className={`mt-0.5 rounded-full ${idx === 2 ? 'bg-white' : ''}`}>
                  {13 + idx}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-3">
          <p className="text-[9px] font-bold text-[#141B16]">Consultation Type</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[8px] font-semibold">
            <span className="rounded-full border border-[#8AA383] bg-[#DCE6D9] py-1 text-center text-[#141B16]">
              In-Person
            </span>
            <span className="rounded-full bg-[#F4F7F3] py-1 text-center text-[#5F6B62]">
              Video Visit
            </span>
          </div>
          <div className="mt-3 rounded-full bg-[#0B0D0C] py-2 text-center text-[9px] font-semibold text-white">
            Book Appointment
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <PublicLayout>
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#556E4F] shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            Smart HealthCare • Built for Transparent Healthcare in India
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-[#141B16] sm:text-5xl">
            Better Healthcare. Smarter Decisions. Lower Costs.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#5F6B62]">
            MedOnly helps patients navigate symptoms to the right specialty, compare hospitals and
            treatment costs transparently, review medical bills carefully, and plan healthcare
            expenses with confidence.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#0B0D0C] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_24px_-10px_rgba(11,13,12,0.5)] hover:bg-[#1E2620] transition-all"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center rounded-full border border-white bg-white/80 px-7 py-3.5 text-sm font-semibold text-[#141B16] shadow-xs hover:bg-white transition-all"
            >
              Explore Features
            </a>
          </div>
        </div>

        <div className="mt-10">
          <ThreePhoneShowcase />
        </div>
      </section>

      {/* Feature Overview */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-[#141B16] sm:text-3xl">
            Everything you need to navigate care and costs
          </h2>
          <p className="mt-2 text-sm text-[#5F6B62]">
            Every module separates deterministic calculations from AI explanations and clearly labels
            data provenance.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="transition-transform hover:-translate-y-0.5">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#E4ECE2] text-[#556E4F]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#141B16]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5F6B62]">{f.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="how-it-works" className="border-y border-white/60 bg-white/45 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold text-[#141B16]">How MedOnly Works</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Navigate Safely',
                body: 'Start with symptom navigation and clear red-flag guidance before booking any specialist.',
              },
              {
                step: '02',
                title: 'Compare Transparently',
                body: 'Review comparable room categories, included components, and data verification dates.',
              },
              {
                step: '03',
                title: 'Plan & Verify',
                body: 'Track budgets and verify hospital bills with deterministic math checks and downloadable reports.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-[24px] border border-white/80 bg-white/85 p-5 shadow-xs"
              >
                <span className="inline-flex rounded-full bg-[#DCE6D9] px-2.5 py-0.5 text-[11px] font-bold text-[#3F553B]">
                  STEP {item.step}
                </span>
                <h3 className="mt-3 text-base font-bold text-[#141B16]">{item.title}</h3>
                <p className="mt-1.5 text-sm text-[#5F6B62]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="cost-optimization" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <Card className="bg-[#DCE6D9]/55">
          <h2 className="text-xl font-bold text-[#141B16]">Honest Cost Intelligence</h2>
          <p className="mt-2 max-w-3xl text-sm text-[#5F6B62]">
            MedOnly never fabricates hospital ratings, doctor credentials, pharmacy stock, or final
            treatment bills. When verified records are unavailable, we explicitly state so. Demo
            entries are always flagged as illustrative.
          </p>
        </Card>
      </section>

      <section id="about" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <Card>
          <h2 className="text-lg font-bold text-[#141B16]">About MedOnly</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5F6B62]">
            MedOnly is built for patients seeking clarity before and after medical care. It supports
            informed conversations with qualified doctors, pharmacists, and hospital billing teams —
            it never replaces licensed medical professionals.
          </p>
        </Card>
      </section>
    </PublicLayout>
  );
}
