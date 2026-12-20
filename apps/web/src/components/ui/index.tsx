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
  variant?: 'primary' | 'obsidian' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#6E8967]/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]';
  const variants = {
    primary: 'bg-[#0B0D0C] text-white hover:bg-[#1E2620] shadow-[0_8px_20px_-8px_rgba(11,13,12,0.45)]',
    obsidian: 'bg-[#0B0D0C] text-white hover:bg-[#1E2620] shadow-[0_8px_20px_-8px_rgba(11,13,12,0.45)]',
    secondary: 'bg-[#DCE6D9] text-[#3E533A] hover:bg-[#CEDCCE]',
    outline: 'border border-[#DCE4DA] bg-white/85 text-[#141B16] hover:bg-white hover:border-[#8AA383]',
    ghost: 'text-[#5F6B62] hover:bg-[#E4ECE2]/70 hover:text-[#141B16]',
    danger: 'bg-[#C9444B] text-white hover:bg-[#B2383F]',
  };
  const sizes = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-sm',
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
        <label htmlFor={inputId} className="block text-sm font-semibold text-[#141B16]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-2xl border bg-white/90 px-4 py-2.5 text-sm text-[#141B16] placeholder:text-[#8A958D] focus:border-[#6E8967] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6E8967]/20 transition-all ${
          error ? 'border-[#C9444B]' : 'border-[#DCE4DA]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[#C9444B]">{error}</p>}
    </div>
  );
}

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
        <label htmlFor={selectId} className="block text-sm font-semibold text-[#141B16]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-2xl border border-[#DCE4DA] bg-white/90 px-4 py-2.5 text-sm text-[#141B16] focus:border-[#6E8967] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6E8967]/20 transition-all ${className}`}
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
      className={`rounded-[24px] border border-white/80 bg-white/90 p-5 shadow-[0_10px_28px_-14px_rgba(34,52,35,0.14)] backdrop-blur-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
  dot = false,
}: {
  children: ReactNode;
  tone?: 'teal' | 'sage' | 'success' | 'warning' | 'danger' | 'neutral';
  className?: string;
  dot?: boolean;
}) {
  const tones = {
    teal: 'bg-[#DCE6D9] text-[#3F553B]',
    sage: 'bg-[#DCE6D9] text-[#3F553B]',
    success: 'bg-[#E1EFE0] text-[#335E30]',
    warning: 'bg-[#FBF1DF] text-[#8F5B10]',
    danger: 'bg-[#FCE8E9] text-[#9E2D34]',
    neutral: 'bg-[#EDF1EC] text-[#535F56]',
  };
  const dots = {
    teal: 'bg-[#087F8C]',
    sage: 'bg-[#6E8967]',
    success: 'bg-[#21865B]',
    warning: 'bg-[#B7791F]',
    danger: 'bg-[#C74646]',
    neutral: 'bg-[#61727C]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-tight ${tones[tone]} ${className}`}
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
    info: 'border-[#C8DDF2] bg-[#F4F8FD] text-[#234C78]',
    success: 'border-[#C5E4D4] bg-[#EFF8F3] text-[#185D3F]',
    warning: 'border-[#F2DCAB] bg-[#FFFAF0] text-[#7D5110]',
    danger: 'border-[#F2C7C7] bg-[#FEF4F4] text-[#8E2B2B]',
  };
  const icons = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  };
  const Icon = icons[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${styles[tone]} ${className}`}>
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
  const colors = {
    teal: 'bg-[#087F8C]',
    warning: 'bg-[#B7791F]',
    danger: 'bg-[#C74646]',
  };
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-[#E4EBED] ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${colors[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[#E4EBED]/80 ${className}`} aria-hidden="true" />;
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
        <h1 className="text-2xl font-bold tracking-tight text-[#141B16]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#5F6B62]">{subtitle}</p>}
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
    <Card className="flex items-start justify-between gap-3 transition-transform duration-200 hover:-translate-y-0.5">
      <div>
        <p className="text-xs font-semibold text-[#5F6B62]">{label}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-[#141B16]">{value}</p>
        {hint && <p className="mt-1 text-xs text-[#8A958D]">{hint}</p>}
      </div>
      {icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E4ECE2] text-[#556E4F]">
          {icon}
        </div>
      )}
    </Card>
  );
}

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
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#61727C] hover:bg-[#E4EBED]/60 hover:text-[#172B35] cursor-pointer"
      aria-label="Copy message"
    >
      {copied ? <Check className="h-3 w-3 text-[#21865B]" /> : <Copy className="h-3 w-3" />}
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
      <div className="fixed inset-0 bg-[#172B35]/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E4EBED] bg-white p-6 shadow-[0_16px_40px_-12px_rgba(23,43,53,0.18)]">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#172B35]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#61727C] hover:bg-[#F1F6F6] cursor-pointer"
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

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#5F6B62]">
      <Loader2 className="h-5 w-5 animate-spin text-[#6E8967]" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#F3C6C9] bg-[#FCE8E9] p-4 text-sm text-[#9E2D34]">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{message}</p>
    </div>
  );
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
    <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-[#C5D1C2] bg-white/60 px-6 py-10 text-center">
      <h3 className="text-base font-semibold text-[#141B16]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5F6B62]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function EcgSparkline({ className = 'w-full h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 56"
      fill="none"
      className={className}
      aria-label="Heart rate waveform"
    >
      <path
        d="M0 32 H26 L32 22 L38 36 L44 10 L51 47 L57 32 H76 L83 18 L89 35 L95 13 L102 45 L108 32 H128 L135 23 L141 37 L147 12 L154 44 L160 32 H180"
        stroke="#18201B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-ecg"
      />
    </svg>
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
