import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export function GlassFeatureCard({
  icon,
  title,
  description,
  accentClass = 'bg-[#DDF8EE] text-[#087B70]',
  to,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  accentClass?: string;
  to?: string;
}) {
  const inner = (
    <>
      <span className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${accentClass}`}>
        {icon}
      </span>
      <h3 className="mt-4 text-lg font-bold text-[#172B3A] group-hover:text-[#087B70] transition-colors">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-[#667780]">{description}</p>
    </>
  );

  const classes =
    'glass-card group flex flex-col p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#0AA58F]/35 hover:shadow-[0_18px_40px_-16px_rgba(8,123,112,0.16)]';

  if (to) {
    return (
      <Link to={to} className={classes}>
        {inner}
      </Link>
    );
  }
  return <div className={classes}>{inner}</div>;
}

export function GlassSearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  action,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`glass-card flex items-center gap-2.5 rounded-full px-4 py-2 focus-within:border-[#0AA58F]/45 focus-within:ring-2 focus-within:ring-[#0AA58F]/12 transition-all ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-[#0AA58F]" aria-hidden="true" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-[#182B35] placeholder:text-[#899AA3] focus:outline-none"
      />
      {action}
    </div>
  );
}

export function GlassFilterPanel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`glass-card p-4 sm:p-5 ${className}`}>{children}</div>;
}

export function GlassChatBubble({
  role,
  children,
  tone = 'default',
  className = '',
}: {
  role: 'user' | 'assistant';
  children: ReactNode;
  tone?: 'default' | 'emergency' | 'urgent';
  className?: string;
}) {
  const style =
    role === 'user'
      ? 'bg-gradient-to-br from-[#087B70] to-[#0AA58F] text-white shadow-[0_10px_24px_-12px_rgba(10,165,143,0.55)]'
      : tone === 'emergency'
        ? 'border border-[#DC2626]/30 bg-[#FEF1F1]/95 text-[#8F2424]'
        : tone === 'urgent'
          ? 'border border-[#F2A34A]/35 bg-[#FFF8EC]/95 text-[#182B35]'
          : 'glass-card-strong text-[#182B35]';

  return (
    <div className={`max-w-[92%] rounded-[22px] px-4 py-3.5 text-sm sm:max-w-[84%] ${style} ${className}`}>
      {children}
    </div>
  );
}

export function GlassMetricCard({
  label,
  value,
  hint,
  icon,
  accentClass = 'bg-[#DDF8EE] text-[#087B70]',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  accentClass?: string;
}) {
  return (
    <div className="glass-card flex items-start justify-between gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#667780]">{label}</p>
        <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#172B3A] tabular-nums">
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-[#667780]">{hint}</p>}
      </div>
      {icon && (
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${accentClass}`}>
          {icon}
        </span>
      )}
    </div>
  );
}

export function GlassTable({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[#172B3A]/8 text-[#667780]">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-2 py-3 font-semibold uppercase tracking-wider text-[11px]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#172B3A]/6">{children}</tbody>
      </table>
    </div>
  );
}

export function GlassDrawer({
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[#172B3A]/25 backdrop-blur-xs" onClick={onClose} />
      <div className="glass-card-strong relative z-10 flex h-full w-full max-w-md flex-col rounded-l-3xl rounded-r-none p-6">
        <div className="mb-4 flex items-center justify-between border-b border-[#172B3A]/8 pb-3">
          <h2 className="text-lg font-bold text-[#172B3A]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-xl p-1.5 text-[#667780] hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function GlassDropdown({
  label,
  items,
}: {
  label: string;
  items: Array<{ label: string; description?: string; to: string }>;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-[#667780] transition-colors hover:bg-white/75 hover:text-[#0AA58F] cursor-pointer"
      >
        {label}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-40 pt-2">
          <div className="glass-card-strong w-64 space-y-1 p-2">
            {items.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setOpen(false)}
                className="block rounded-2xl px-3 py-2 transition-colors hover:bg-[#EFFAF6]"
              >
                <p className="text-sm font-semibold text-[#172B3A]">{item.label}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-[#667780]">{item.description}</p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
