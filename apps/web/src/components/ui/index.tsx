import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { VerificationStatus } from '@medonly/shared-types';

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AA58F]/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]';
  const variants = {
    primary:
      'bg-gradient-to-r from-[#087B70] to-[#0AA58F] text-white shadow-[0_8px_20px_-8px_rgba(10,165,143,0.55)] hover:brightness-105',
    secondary:
      'bg-[#DDF8EE]/85 text-[#087B70] border border-[#0AA58F]/15 hover:bg-[#DDF8EE]',
    outline:
      'bg-white/75 backdrop-blur-md border border-[#172B3A]/10 text-[#182B35] hover:bg-white hover:border-[#0AA58F]/35',
    ghost: 'text-[#667780] hover:bg-white/70 hover:text-[#182B35]',
    danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm',
  };
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export const GlassButton = Button;

export function Input({
  label,
  hint,
  error,
  className = '',
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string }) {
  const inputId = id || props.name || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-[#182B35]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-2xl border bg-white/80 px-4 py-2.5 text-sm text-[#182B35] placeholder:text-[#899AA3] backdrop-blur-md transition-all focus:border-[#0AA58F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0AA58F]/15 disabled:opacity-60 ${
          error ? 'border-[#DC2626]' : 'border-[#172B3A]/10'
        } ${className}`}
        {...props}
      />
      {hint && !error && <p className="text-xs text-[#667780]">{hint}</p>}
      {error && (
        <p className="text-xs font-medium text-[#DC2626]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const GlassInput = Input;

export function Select({
  label,
  className = '',
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const selectId = id || props.name || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-semibold text-[#182B35]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-2xl border border-[#172B3A]/10 bg-white/80 px-4 py-2.5 text-sm text-[#182B35] backdrop-blur-md transition-all focus:border-[#0AA58F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0AA58F]/15 ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function Card({
  children,
  className = '',
  hoverable = false,
}: {
  children: ReactNode;
  className?: string;
  hoverable?: boolean;
}) {
  return (
    <div
      className={`glass-card p-5 ${
        hoverable
          ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0AA58F]/30 hover:shadow-[0_16px_40px_-14px_rgba(8,123,112,0.16)]'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export const GlassCard = Card;

export function Badge({
  children,
  tone = 'neutral',
  className = '',
  dot = false,
}: {
  children: ReactNode;
  tone?: 'teal' | 'sage' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral';
  className?: string;
  dot?: boolean;
}) {
  const tones = {
    teal: 'bg-[#DDF8EE] text-[#087B70] border border-[#0AA58F]/20',
    sage: 'bg-[#DDF8EE] text-[#087B70] border border-[#0AA58F]/20',
    success: 'bg-[#E6F7EF] text-[#1A7A50] border border-[#39B980]/25',
    warning: 'bg-[#FEF4E4] text-[#9A6012] border border-[#F2A34A]/30',
    danger: 'bg-[#FDECEC] text-[#A22B2B] border border-[#DC2626]/20',
    info: 'bg-[#EDF4FF] text-[#285CA8] border border-[#4D91F7]/25',
    purple: 'bg-[#F3EEFF] text-[#5F46B2] border border-[#9277E8]/25',
    neutral: 'bg-[#F1F5F6] text-[#52636C] border border-[#172B3A]/8',
  };
  const dots = {
    teal: 'bg-[#0AA58F]',
    sage: 'bg-[#0AA58F]',
    success: 'bg-[#39B980]',
    warning: 'bg-[#F2A34A]',
    danger: 'bg-[#DC2626]',
    info: 'bg-[#4D91F7]',
    purple: 'bg-[#9277E8]',
    neutral: 'bg-[#667780]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${tones[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dots[tone]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function ProvenanceBadge({ status }: { status?: VerificationStatus | string }) {
  if (status === 'VERIFIED' || status === 'HOSPITAL_PUBLISHED') {
    return (
      <Badge tone="success">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        {status.replace(/_/g, ' ')}
      </Badge>
    );
  }
  if (status === 'DEMO_ILLUSTRATIVE') {
    return <Badge tone="warning" dot>Illustrative Demo</Badge>;
  }
  return <Badge tone="neutral">{(status || 'UNVERIFIED').replace(/_/g, ' ')}</Badge>;
}

export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    info: 'border-[#4D91F7]/25 bg-[#F1F7FF]/85 text-[#224C85]',
    success: 'border-[#39B980]/30 bg-[#EFFAF6]/90 text-[#166242]',
    warning: 'border-[#F2A34A]/35 bg-[#FFF8EC]/90 text-[#85520E]',
    danger: 'border-[#DC2626]/25 bg-[#FEF1F1]/90 text-[#8F2424]',
  };
  const icons = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  };
  const Icon = icons[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-sm backdrop-blur-md ${styles[tone]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-xs leading-relaxed opacity-95">{children}</div>
      </div>
    </div>
  );
}

export function ProgressBar({
  value,
  tone = 'teal',
  className = '',
}: {
  value: number;
  tone?: 'teal' | 'warning' | 'danger';
  className?: string;
}) {
  const clamped = Math.min(Math.max(value, 0), 100);
  const fills = {
    teal: 'bg-gradient-to-r from-[#087B70] to-[#39B980]',
    warning: 'bg-[#F2A34A]',
    danger: 'bg-[#DC2626]',
  };
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-[#172B3A]/8 ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${fills[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-white/60 border border-white/80 ${className}`} aria-hidden="true" />;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#0AA58F]">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-[#172B3A] sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-[#667780]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <Card hoverable className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#667780]">{label}</p>
        <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#172B3A] tabular-nums">{value}</p>
        {hint && <p className="mt-1 text-xs text-[#667780]">{hint}</p>}
      </div>
      {icon && (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#DDF8EE] text-[#087B70]">
          {icon}
        </div>
      )}
    </Card>
  );
}

export const GlassStatCard = StatCard;

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-[#667780] hover:bg-white hover:text-[#182B35] cursor-pointer"
      aria-label="Copy message"
    >
      {copied ? <Check className="h-3 w-3 text-[#39B980]" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[#172B3A]/30 backdrop-blur-xs" onClick={onClose} />
      <div className="glass-card-strong relative z-10 w-full max-w-lg p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#172B3A]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#667780] hover:bg-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const GlassModal = Modal;

export function EcgSparkline({ className = 'h-8 w-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 40" fill="none" className={className} aria-hidden="true">
      <path
        d="M2 24 H34 L44 10 L54 32 L66 18 L76 24 H108 L118 6 L128 35 L138 20 L148 24 H178"
        stroke="#0AA58F"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-sm text-[#667780]" role="status">
      <Loader2 className="h-6 w-6 animate-spin text-[#0AA58F]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return <Alert tone="danger">{message}</Alert>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="glass-card flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DDF8EE] text-[#087B70]">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-bold text-[#172B3A]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#667780]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function formatINR(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export {
  GlassChatBubble,
  GlassDrawer,
  GlassDropdown,
  GlassFeatureCard,
  GlassFilterPanel,
  GlassMetricCard,
  GlassSearchBar,
  GlassTable,
} from './glass';
