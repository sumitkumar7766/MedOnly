import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  Eye,
  EyeOff,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { apiRequest, setAccessToken } from '../../services/api';
import { MedOnlyLogo } from '../../components/layout/Layouts';
import { HospitalShell } from './HospitalOnboardingPages';
import { HospitalMap } from '../../components/map/HospitalMap';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Select,
  StatCard,
} from '../../components/ui';

function HospitalPortalLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const handleLogout = async () => {
    try {
      await apiRequest('/hospital/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } finally {
      setAccessToken(null);
      navigate('/hospital/login');
    }
  };
  const links = [
    { to: '/hospital/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/hospital/profile', label: 'Hospital Profile', icon: Building2 },
    { to: '/hospital/staff', label: 'Staff & Roles', icon: Users },
    { to: '/hospital/status', label: 'Verification Status', icon: ShieldCheck },
  ];
  return (
    <div className="flex min-h-screen bg-[#F7FAF9]">
      <aside className="glass-sidebar hidden w-60 flex-col md:flex md:sticky md:top-0 md:h-screen">
        <div className="border-b border-[#172B3A]/6 px-5 py-4">
          <MedOnlyLogo to="/hospital/dashboard" />
          <Badge tone="teal" className="mt-2">Hospital Portal</Badge>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                    isActive ? 'bg-[#DDF8EE] text-[#087B70]' : 'text-[#6B7C85] hover:bg-white/75'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {l.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-[#172B3A]/6 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]/60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}

// 1. Hospital Login Page
export function HospitalLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        redirectTo: string;
      }>('/hospital/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuthRefresh: true,
      });
      setAccessToken(res.accessToken);
      navigate(res.redirectTo || '/hospital/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <HospitalShell>
      <div className="mx-auto max-w-md py-6">
        <PageHeader
          eyebrow="Healthcare Provider Portal"
          title="Hospital Sign In"
          subtitle="Sign in with your authorized hospital administrator or staff account."
        />
        {error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}
        <Card>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Input label="Official Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <div className="relative">
              <Input
                label="Password"
                type={showPw ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                className="absolute right-3 top-9 text-[#6B7C85] cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <Link to="/hospital/forgot-password" className="font-semibold text-[#0AA58F] hover:underline">
                Forgot Password?
              </Link>
              <Link to="/hospital/register" className="font-semibold text-[#172B3A] hover:underline">
                Register Your Hospital
              </Link>
            </div>
            <Button type="submit" loading={loading} className="w-full">
              Sign In to Hospital Portal
            </Button>
          </form>
        </Card>
      </div>
    </HospitalShell>
  );
}

// 2. Forgot & Reset Password
export function HospitalForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () =>
      apiRequest<{ message: string }>('/hospital/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
        skipAuthRefresh: true,
      }),
    onSuccess: () => setMsg('If an account exists for that email address, reset instructions have been prepared.'),
  });
  return (
    <HospitalShell>
      <div className="mx-auto max-w-md py-6">
        <PageHeader eyebrow="Recovery" title="Forgot Password" />
        {msg && <div className="mb-4"><Alert tone="info">{msg}</Alert></div>}
        <Card>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}>
            <Input label="Official Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" className="w-full" loading={mut.isPending}>Request Reset Link</Button>
          </form>
        </Card>
      </div>
    </HospitalShell>
  );
}

export function HospitalResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const mut = useMutation({
    mutationFn: () =>
      apiRequest('/hospital/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
        skipAuthRefresh: true,
      }),
    onSuccess: () => {
      setMsg({ tone: 'success', text: 'Password updated! Redirecting to login...' });
      setTimeout(() => navigate('/hospital/login'), 1200);
    },
    onError: (e) => setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Reset failed.' }),
  });

  return (
    <HospitalShell>
      <div className="mx-auto max-w-md py-6">
        <PageHeader eyebrow="Recovery" title="Reset Password" />
        {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
        <Card>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}>
            <Input label="Reset Token" required value={token} onChange={(e) => setToken(e.target.value)} />
            <Input label="New Password" type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <Button type="submit" className="w-full" loading={mut.isPending}>Update Password</Button>
          </form>
        </Card>
      </div>
    </HospitalShell>
  );
}

// 3. Hospital Dashboard (Live Backend Metrics)
export function HospitalDashboardPage() {
  const query = useQuery({
    queryKey: ['hospital-dashboard'],
    queryFn: () =>
      apiRequest<{
        hospital: { name: string; city: string; locality: string; publicationStatus: string };
        membershipRole: string;
        applicationStatus: string;
        applicationId: string | null;
        metrics: {
          profileCompletion: number;
          profileViews: number;
          publishedDoctors: number;
          pendingDoctors: number;
          publishedPrices: number;
          pendingPrices: number;
          staffCount: number;
        };
        recentActivity: Array<{ _id: string; action: string; summary: string; createdAt: string }>;
      }>('/hospital/dashboard'),
  });

  if (query.isLoading) return <HospitalPortalLayout><LoadingState label="Loading hospital dashboard..." /></HospitalPortalLayout>;
  if (query.isError) {
    return (
      <HospitalPortalLayout>
        <ErrorState message={query.error instanceof Error ? query.error.message : 'Sign in required.'} />
        <Link to="/hospital/login" className="mt-3 inline-block text-sm font-semibold text-[#0AA58F] underline">Go to Hospital Login</Link>
      </HospitalPortalLayout>
    );
  }

  const d = query.data!;
  return (
    <HospitalPortalLayout>
      <PageHeader
        eyebrow={`${d.membershipRole} • ${d.applicationId || ''}`}
        title={d.hospital.name}
        subtitle={`${d.hospital.locality}, ${d.hospital.city} • Listing: ${d.hospital.publicationStatus}`}
        action={
          <Badge tone={d.applicationStatus === 'APPROVED' ? 'success' : 'warning'} dot>
            {d.applicationStatus}
          </Badge>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Profile Completion" value={`${d.metrics.profileCompletion}%`} icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Published Doctors" value={d.metrics.publishedDoctors} hint={`${d.metrics.pendingDoctors} pending`} icon={<Stethoscope className="h-5 w-5" />} />
        <StatCard label="Published Prices" value={d.metrics.publishedPrices} hint={`${d.metrics.pendingPrices} pending`} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Team Members" value={d.metrics.staffCount} hint={`${d.metrics.profileViews} profile views`} icon={<Users className="h-5 w-5" />} />
      </div>
      <Card className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
          <Activity className="h-4 w-4 text-[#0AA58F]" /> Recent Hospital Activity
        </h2>
        {d.recentActivity.length === 0 ? (
          <EmptyState title="No recent activity" description="Onboarding, profile updates, and staff events appear here." />
        ) : (
          <ul className="divide-y divide-[#E4EBED] text-xs">
            {d.recentActivity.map((a) => (
              <li key={a._id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-semibold text-[#172B3A]">{a.action}</span>
                  <span className="ml-2 text-[#6B7C85]">{a.summary}</span>
                </div>
                <span className="text-[11px] text-[#899AA3]">{new Date(a.createdAt).toLocaleDateString('en-IN')}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </HospitalPortalLayout>
  );
}

// 4. Hospital Profile Editor
export function HospitalProfilePage() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['hospital-profile'],
    queryFn: () =>
      apiRequest<{
        hospital: {
          _id?: string;
          name?: string;
          city?: string;
          locality?: string;
          description?: string;
          phone?: string;
          website?: string;
          bedCount?: number;
          landmark?: string;
          latitude?: number | null;
          longitude?: number | null;
          geolocationMetadata?: { source?: string; verified?: boolean; pendingReview?: boolean };
        };
      }>('/hospital/profile'),
  });
  const [form, setForm] = useState({ description: '', phone: '', website: '', bedCount: '', landmark: '' });
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (query.data?.hospital) {
      setForm({
        description: query.data.hospital.description || '',
        phone: query.data.hospital.phone || '',
        website: query.data.hospital.website || '',
        bedCount: query.data.hospital.bedCount ? String(query.data.hospital.bedCount) : '',
        landmark: query.data.hospital.landmark || '',
      });
      if (typeof query.data.hospital.latitude === 'number') setLat(String(query.data.hospital.latitude));
      if (typeof query.data.hospital.longitude === 'number') setLng(String(query.data.hospital.longitude));
    }
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      apiRequest('/hospital/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          ...form,
          bedCount: form.bedCount ? Number(form.bedCount) : undefined,
        }),
      }),
    onSuccess: () => {
      setMsg('Hospital profile updated.');
      void qc.invalidateQueries({ queryKey: ['hospital-profile'] });
    },
  });

  const saveLocation = useMutation({
    mutationFn: () =>
      apiRequest('/hospital/location', {
        method: 'PATCH',
        body: JSON.stringify({
          latitude: Number(lat),
          longitude: Number(lng),
        }),
      }),
    onSuccess: () => {
      setMsg('Coordinates saved and submitted for admin location verification.');
      void qc.invalidateQueries({ queryKey: ['hospital-profile'] });
    },
  });

  return (
    <HospitalPortalLayout>
      <PageHeader eyebrow="Hospital Portal" title="Hospital Profile & Map Location" subtitle="Update public contact details and submit your verified map coordinates for admin review." />
      {msg && <div className="mb-4"><Alert tone="success">{msg}</Alert></div>}
      <div className="space-y-6">
        <Card>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <Input label="Website" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              <Input label="Bed Count" type="number" value={form.bedCount} onChange={(e) => setForm({ ...form, bedCount: e.target.value })} />
              <Input label="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
            </div>
            <Button type="submit" loading={save.isPending}>Save Profile</Button>
          </form>
        </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B3A]">Interactive Location Picker (click map to set pin)</h2>
            <Badge tone={query.data?.hospital?.geolocationMetadata?.verified ? 'success' : 'warning'}>
              {query.data?.hospital?.geolocationMetadata?.verified
                ? 'Verified'
                : query.data?.hospital?.geolocationMetadata?.pendingReview
                  ? 'Pending Review'
                  : 'Unverified'}
            </Badge>
          </div>
          <HospitalMap
            hospitals={
              lat && lng
                ? [
                    {
                      id: query.data?.hospital?._id || 'self',
                      name: query.data?.hospital?.name || 'Your Hospital',
                      city: query.data?.hospital?.city || 'Bhopal',
                      locality: query.data?.hospital?.locality,
                      latitude: Number(lat),
                      longitude: Number(lng),
                      geolocationMetadata: query.data?.hospital?.geolocationMetadata,
                    },
                  ]
                : []
            }
            onPickLocation={(newLat, newLng) => {
              setLat(String(newLat));
              setLng(String(newLng));
            }}
            heightClass="h-[280px]"
          />
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Input label="Latitude" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="23.2313" />
            <Input label="Longitude" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="77.4344" />
            <div className="flex items-end">
              <Button
                type="button"
                className="w-full"
                disabled={!lat || !lng}
                loading={saveLocation.isPending}
                onClick={() => saveLocation.mutate()}
              >
                Submit Location for Review
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </HospitalPortalLayout>
  );
}

// 5. Hospital Staff & Team Management
export function HospitalStaffPage() {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('HOSPITAL_MANAGER');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['hospital-staff'],
    queryFn: () =>
      apiRequest<{
        members: Array<{ id: string; role: string; status: string; user: { fullName: string; email: string } }>;
        invitations: Array<{ id: string; email: string; role: string; expiresAt: string }>;
      }>('/hospital/staff'),
  });

  const invite = useMutation({
    mutationFn: () => apiRequest('/hospital/staff/invite', { method: 'POST', body: JSON.stringify({ email, role }) }),
    onSuccess: () => {
      setEmail('');
      setMsg({ tone: 'success', text: 'Staff invitation recorded.' });
      void qc.invalidateQueries({ queryKey: ['hospital-staff'] });
    },
    onError: (e) => setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Invite failed.' }),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => apiRequest(`/hospital/staff/${id}/deactivate`, { method: 'POST' }),
    onSuccess: () => {
      setMsg({ tone: 'success', text: 'Staff member deactivated.' });
      void qc.invalidateQueries({ queryKey: ['hospital-staff'] });
    },
    onError: (e) => setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Action failed.' }),
  });

  return (
    <HospitalPortalLayout>
      <PageHeader eyebrow="Hospital Portal" title="Staff & Role Management" subtitle="Invite authorized staff with role-scoped access isolated strictly to your hospital." />
      {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Invite Staff Member</h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
            <Input label="Staff Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Select label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="HOSPITAL_MANAGER">Hospital Manager</option>
              <option value="HOSPITAL_DATA_MANAGER">Data Manager</option>
              <option value="HOSPITAL_VIEWER">Viewer (Read Only)</option>
              <option value="HOSPITAL_ADMIN">Hospital Admin</option>
            </Select>
            <Button type="submit" className="w-full" loading={invite.isPending}>Send Invitation</Button>
          </form>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Active Members</h2>
          {query.isLoading ? (
            <LoadingState label="Loading team..." />
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#6B7C85]">
                <tr><th className="py-2">Name</th><th className="py-2">Role</th><th className="py-2">Status</th><th className="py-2 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {(query.data?.members ?? []).map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5"><div className="font-semibold text-[#172B3A]">{m.user?.fullName}</div><div className="text-[#6B7C85]">{m.user?.email}</div></td>
                    <td className="py-2.5"><Badge tone="teal">{m.role}</Badge></td>
                    <td className="py-2.5"><Badge tone={m.status === 'ACTIVE' ? 'success' : 'danger'}>{m.status}</Badge></td>
                    <td className="py-2.5 text-right">
                      {m.status === 'ACTIVE' && (
                        <Button size="sm" variant="outline" onClick={() => deactivate.mutate(m.id)}>Deactivate</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </HospitalPortalLayout>
  );
}
