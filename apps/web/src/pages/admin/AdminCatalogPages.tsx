import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  Database,
  IndianRupee,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Tags,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { AdminLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  formatINR,
} from '../../components/ui';

type Feedback = { tone: 'success' | 'danger'; msg: string } | null;

// ============================================================================
// 1. HOSPITALS CMS
// ============================================================================
interface AdminHospital {
  id: string;
  name: string;
  hospitalType: string;
  city: string;
  state: string;
  address: string;
  specialties: string[];
  isActive: boolean;
  provenance?: { verificationStatus?: string; sourceName?: string };
}

export function AdminHospitalsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({
    name: '',
    hospitalType: 'PRIVATE',
    address: '',
    city: '',
    state: '',
    pincode: '',
    specialties: '',
    facilities: '',
    phone: '',
    website: '',
    emergencyAvailable: false,
    verificationStatus: 'UNVERIFIED',
  });

  const query = useQuery({
    queryKey: ['admin-hospitals', search, statusFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (search.trim()) p.set('q', search.trim());
      if (statusFilter) p.set('verificationStatus', statusFilter);
      return apiRequest<{ items: AdminHospital[] }>(`/admin/hospitals?${p.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/hospitals', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          specialties: form.specialties.split(',').map((s) => s.trim()).filter(Boolean),
          facilities: form.facilities.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setFeedback({ tone: 'success', msg: 'Hospital record created.' });
      setForm({
        name: '',
        hospitalType: 'PRIVATE',
        address: '',
        city: '',
        state: '',
        pincode: '',
        specialties: '',
        facilities: '',
        phone: '',
        website: '',
        emergencyAvailable: false,
        verificationStatus: 'UNVERIFIED',
      });
      void qc.invalidateQueries({ queryKey: ['admin-hospitals'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) =>
      setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/admin/hospitals/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      setFeedback({ tone: 'success', msg: 'Verification status updated.' });
      void qc.invalidateQueries({ queryKey: ['admin-hospitals'] });
      void qc.invalidateQueries({ queryKey: ['admin-verification-queue'] });
    },
    onError: (err) =>
      setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Update failed.' }),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/hospitals/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setFeedback({ tone: 'success', msg: 'Hospital archived.' });
      void qc.invalidateQueries({ queryKey: ['admin-hospitals'] });
    },
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Hospitals Management"
        subtitle="Create, verify, and archive hospital directory records with transparent provenance labels."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Hospital
          </Button>
        }
      />

      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}

      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#899AA3]" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search hospitals by name or city..." className="pl-10" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Verification States</option>
            <option value="VERIFIED">Verified</option>
            <option value="HOSPITAL_PUBLISHED">Hospital Published</option>
            <option value="UNVERIFIED">Unverified</option>
            <option value="DEMO_ILLUSTRATIVE">Demo Illustrative</option>
          </Select>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState label="Loading hospitals..." />
      ) : query.isError ? (
        <ErrorState message={query.error instanceof Error ? query.error.message : 'Failed to load hospitals.'} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No hospital records found"
          description="Add a hospital manually or import verified records."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Hospital</th>
                  <th className="py-2.5 pr-3 font-semibold">Type</th>
                  <th className="py-2.5 pr-3 font-semibold">Location</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">
                      {h.name}
                      {!h.isActive && <Badge tone="danger" className="ml-2">Archived</Badge>}
                    </td>
                    <td className="py-3 pr-3 text-[#667780]">{h.hospitalType}</td>
                    <td className="py-3 pr-3 text-[#667780]">{h.city}, {h.state}</td>
                    <td className="py-3 pr-3">
                      <ProvenanceBadge status={h.provenance?.verificationStatus} />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            verifyMutation.mutate({
                              id: h.id,
                              status: h.provenance?.verificationStatus === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED',
                            })
                          }
                        >
                          {h.provenance?.verificationStatus === 'VERIFIED' ? 'Unverify' : 'Verify'}
                        </Button>
                        {h.isActive && (
                          <Button size="sm" variant="outline" onClick={() => archiveMutation.mutate(h.id)}>
                            Archive
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Hospital">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <Input label="Hospital Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" value={form.hospitalType} onChange={(e) => setForm({ ...form, hospitalType: e.target.value })}>
              <option value="PRIVATE">Private</option>
              <option value="GOVERNMENT">Government</option>
              <option value="TRUST_CHARITABLE">Trust / Charitable</option>
              <option value="CLINIC">Clinic</option>
              <option value="DIAGNOSTIC_CENTER">Diagnostic Center</option>
            </Select>
            <Select label="Verification Status" value={form.verificationStatus} onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })}>
              <option value="UNVERIFIED">Unverified</option>
              <option value="VERIFIED">Verified</option>
              <option value="HOSPITAL_PUBLISHED">Hospital Published</option>
              <option value="DEMO_ILLUSTRATIVE">Demo Illustrative</option>
            </Select>
          </div>
          <Input label="Address" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <Input label="City" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <Input label="State" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            <Input label="Pincode" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
          </div>
          <Input label="Specialties (comma-separated)" value={form.specialties} onChange={(e) => setForm({ ...form, specialties: e.target.value })} placeholder="Cardiology, Orthopedics" />
          <Input label="Facilities (comma-separated)" value={form.facilities} onChange={(e) => setForm({ ...form, facilities: e.target.value })} placeholder="ICU, MRI, Pharmacy" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create Hospital</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 2. DOCTORS CMS
// ============================================================================
interface AdminDoctor {
  id: string;
  fullName: string;
  specialty: string;
  city: string;
  state: string;
  consultationFee?: number | null;
  isActive: boolean;
  provenance?: { verificationStatus?: string };
}

export function AdminDoctorsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({
    fullName: '',
    specialty: '',
    qualifications: '',
    experienceYears: '',
    city: '',
    state: '',
    consultationFee: '',
    registrationNumber: '',
    verificationStatus: 'UNVERIFIED',
  });

  const query = useQuery({
    queryKey: ['admin-doctors', search],
    queryFn: () =>
      apiRequest<{ items: AdminDoctor[] }>(
        `/admin/doctors${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`,
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/doctors', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName,
          specialty: form.specialty,
          qualifications: form.qualifications.split(',').map((s) => s.trim()).filter(Boolean),
          experienceYears: form.experienceYears ? Number(form.experienceYears) : null,
          city: form.city,
          state: form.state,
          consultationFee: form.consultationFee ? Number(form.consultationFee) : null,
          registrationNumber: form.registrationNumber || undefined,
          verificationStatus: form.verificationStatus,
        }),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setFeedback({ tone: 'success', msg: 'Doctor record created.' });
      setForm({ fullName: '', specialty: '', qualifications: '', experienceYears: '', city: '', state: '', consultationFee: '', registrationNumber: '', verificationStatus: 'UNVERIFIED' });
      void qc.invalidateQueries({ queryKey: ['admin-doctors'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/admin/doctors/${id}/verify`, { method: 'POST', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      setFeedback({ tone: 'success', msg: 'Doctor verification updated.' });
      void qc.invalidateQueries({ queryKey: ['admin-doctors'] });
    },
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Doctors Directory"
        subtitle="Manage verified clinician profiles, specialties, and consultation fees."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Add Doctor</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      <Card className="mb-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#899AA3]" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search doctors by name, specialty, or city..." className="pl-10" />
        </div>
      </Card>
      {query.isLoading ? (
        <LoadingState label="Loading doctors..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<Stethoscope className="h-5 w-5" />} title="No doctor records" description="Add verified clinicians using the button above." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Doctor</th>
                  <th className="py-2.5 pr-3 font-semibold">Specialty</th>
                  <th className="py-2.5 pr-3 font-semibold">Location</th>
                  <th className="py-2.5 pr-3 font-semibold">Fee</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{d.fullName}</td>
                    <td className="py-3 pr-3 text-[#667780]">{d.specialty}</td>
                    <td className="py-3 pr-3 text-[#667780]">{d.city}, {d.state}</td>
                    <td className="py-3 pr-3 text-[#172B3A]">{formatINR(d.consultationFee)}</td>
                    <td className="py-3 pr-3"><ProvenanceBadge status={d.provenance?.verificationStatus} /></td>
                    <td className="py-3 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          verifyMutation.mutate({
                            id: d.id,
                            status: d.provenance?.verificationStatus === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED',
                          })
                        }
                      >
                        {d.provenance?.verificationStatus === 'VERIFIED' ? 'Unverify' : 'Verify'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Doctor">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <Input label="Full Name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Specialty" required value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
            <Input label="Consultation Fee (INR)" type="number" value={form.consultationFee} onChange={(e) => setForm({ ...form, consultationFee: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="City" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <Input label="State" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
          </div>
          <Input label="Qualifications (comma-separated)" value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} placeholder="MBBS, MD" />
          <Input label="Registration Number" value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create Doctor</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 3. SPECIALTIES CMS
// ============================================================================
interface AdminSpecialty {
  id: string;
  code: string;
  name: string;
  description?: string;
  keywords: string[];
  parentCategory?: string;
  displayOrder: number;
}

export function AdminSpecialtiesPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({ code: '', name: '', description: '', keywords: '', parentCategory: '' });

  const query = useQuery({
    queryKey: ['admin-specialties'],
    queryFn: () => apiRequest<{ items: AdminSpecialty[] }>('/admin/specialties'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/specialties', {
        method: 'POST',
        body: JSON.stringify({
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          parentCategory: form.parentCategory.trim() || undefined,
          keywords: form.keywords.split(',').map((k) => k.trim()).filter(Boolean),
        }),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setForm({ code: '', name: '', description: '', keywords: '', parentCategory: '' });
      setFeedback({ tone: 'success', msg: 'Specialty added.' });
      void qc.invalidateQueries({ queryKey: ['admin-specialties'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/specialties/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setFeedback({ tone: 'success', msg: 'Specialty removed.' });
      void qc.invalidateQueries({ queryKey: ['admin-specialties'] });
    },
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Specialties Taxonomy"
        subtitle="Controlled medical specialties used by symptom navigation and directory filters."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Add Specialty</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading specialties..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<Tags className="h-5 w-5" />} title="No specialties configured" description="Create specialty definitions to standardize navigation." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Code</th>
                  <th className="py-2.5 pr-3 font-semibold">Name</th>
                  <th className="py-2.5 pr-3 font-semibold">Keywords</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-[#087B70]">{s.code}</td>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{s.name}</td>
                    <td className="py-3 pr-3 text-[#667780]">{(s.keywords || []).join(', ') || '—'}</td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => deleteMutation.mutate(s.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Specialty">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Code" required placeholder="CARDIOLOGY" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <Input label="Name" required placeholder="Cardiology" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <Input label="Description" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief standardized procedure description" />
          <Input label="Keywords (comma-separated)" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} placeholder="heart, chest, ecg" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Add Specialty</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 4. TREATMENTS CMS
// ============================================================================
interface AdminTreatment {
  id: string;
  code: string;
  name: string;
  category: string;
  specialty: string;
  description?: string;
}

export function AdminTreatmentsPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({ code: '', name: '', category: 'Orthopedics', specialty: 'Orthopedics', description: '' });

  const query = useQuery({
    queryKey: ['admin-treatments'],
    queryFn: () => apiRequest<{ items: AdminTreatment[] }>('/admin/treatments'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/treatments', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      setModalOpen(false);
      setForm({ code: '', name: '', category: 'Orthopedics', specialty: 'Orthopedics', description: '' });
      setFeedback({ tone: 'success', msg: 'Treatment added to catalog.' });
      void qc.invalidateQueries({ queryKey: ['admin-treatments'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Treatment Catalog"
        subtitle="Manage standardized medical procedures and diagnostic tests."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Add Treatment</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading treatments..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<Activity className="h-5 w-5" />} title="No treatments yet" description="Add procedures or diagnostic tests to enable cost estimates." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Code</th>
                  <th className="py-2.5 pr-3 font-semibold">Treatment</th>
                  <th className="py-2.5 pr-3 font-semibold">Category</th>
                  <th className="py-2.5 pr-3 font-semibold">Specialty</th>
                  <th className="py-2.5 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-[#087B70]">{t.code}</td>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{t.name}</td>
                    <td className="py-3 pr-3"><Badge tone={t.category.toLowerCase().includes('diag') ? 'info' : 'teal'}>{t.category}</Badge></td>
                    <td className="py-3 pr-3 text-[#667780]">{t.specialty}</td>
                    <td className="py-3 text-[#667780]">{t.description || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Treatment">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Code" required placeholder="KNEE_REPLACEMENT" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <Input label="Name" required placeholder="Knee Replacement" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <Input label="Specialty" required value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
          </div>
          <Input label="Description" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief standardized procedure description" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create Treatment</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 5. TREATMENT PRICING CMS
// ============================================================================
interface AdminPriceRecord {
  id: string;
  city: string;
  state: string;
  roomCategory: string;
  minimumCost: number;
  maximumCost: number;
  pricingType: string;
  treatmentId?: { name?: string; code?: string };
  hospitalId?: { name?: string } | null;
  provenance?: { verificationStatus?: string };
}

export function AdminPricingPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({
    treatmentId: '',
    hospitalId: '',
    city: '',
    state: '',
    roomCategory: 'GENERAL_WARD',
    minimumCost: '',
    maximumCost: '',
    pricingType: 'ESTIMATED',
    sourceName: 'Admin Entry',
  });

  const query = useQuery({
    queryKey: ['admin-pricing'],
    queryFn: () => apiRequest<{ items: AdminPriceRecord[] }>('/admin/pricing'),
  });
  const treatments = useQuery({
    queryKey: ['admin-treatments'],
    queryFn: () => apiRequest<{ items: AdminTreatment[] }>('/admin/treatments'),
  });
  const hospitals = useQuery({
    queryKey: ['admin-hospitals', '', ''],
    queryFn: () => apiRequest<{ items: AdminHospital[] }>('/admin/hospitals'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/pricing', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          hospitalId: form.hospitalId || null,
          minimumCost: Number(form.minimumCost),
          maximumCost: Number(form.maximumCost),
        }),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setFeedback({ tone: 'success', msg: 'Pricing record created.' });
      void qc.invalidateQueries({ queryKey: ['admin-pricing'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/admin/pricing/${id}/approve`, { method: 'POST', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      setFeedback({ tone: 'success', msg: 'Pricing approval status updated.' });
      void qc.invalidateQueries({ queryKey: ['admin-pricing'] });
    },
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Treatment Pricing"
        subtitle="Manage room-matched cost ranges and enforce explicit verification approval workflows."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Add Pricing</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading pricing records..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<IndianRupee className="h-5 w-5" />} title="No pricing records" description="Add sourced treatment prices for transparent patient cost estimates." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Treatment</th>
                  <th className="py-2.5 pr-3 font-semibold">Hospital / City</th>
                  <th className="py-2.5 pr-3 font-semibold">Room</th>
                  <th className="py-2.5 pr-3 font-semibold">Range</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{r.treatmentId?.name || '—'}</td>
                    <td className="py-3 pr-3 text-[#667780]">{r.hospitalId?.name || 'Regional Benchmark'} • {r.city}</td>
                    <td className="py-3 pr-3 text-[#667780]">{r.roomCategory.replace(/_/g, ' ')}</td>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A] tabular-nums">{formatINR(r.minimumCost)} – {formatINR(r.maximumCost)}</td>
                    <td className="py-3 pr-3"><ProvenanceBadge status={r.provenance?.verificationStatus} /></td>
                    <td className="py-3 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          approveMutation.mutate({
                            id: r.id,
                            status: r.provenance?.verificationStatus === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED',
                          })
                        }
                      >
                        {r.provenance?.verificationStatus === 'VERIFIED' ? 'Unapprove' : 'Approve'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Pricing Record">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <Select label="Treatment" required value={form.treatmentId} onChange={(e) => setForm({ ...form, treatmentId: e.target.value })}>
            <option value="">Select treatment...</option>
            {(treatments.data?.items ?? []).map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>
          <Select label="Hospital (optional — blank for regional)" value={form.hospitalId} onChange={(e) => setForm({ ...form, hospitalId: e.target.value })}>
            <option value="">Regional Benchmark</option>
            {(hospitals.data?.items ?? []).map((h) => (
              <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="City" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <Input label="State" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Select label="Room" value={form.roomCategory} onChange={(e) => setForm({ ...form, roomCategory: e.target.value })}>
              <option value="GENERAL_WARD">General Ward</option>
              <option value="SHARED_ROOM">Shared Room</option>
              <option value="PRIVATE_ROOM">Private Room</option>
              <option value="DELUXE_ROOM">Deluxe Room</option>
              <option value="ICU">ICU</option>
            </Select>
            <Input label="Min (INR)" type="number" required value={form.minimumCost} onChange={(e) => setForm({ ...form, minimumCost: e.target.value })} />
            <Input label="Max (INR)" type="number" required value={form.maximumCost} onChange={(e) => setForm({ ...form, maximumCost: e.target.value })} />
          </div>
          <Input label="Source Name" required value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Save Pricing</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 6. MEDICINES CMS
// ============================================================================
interface AdminMedicine {
  id: string;
  brandName: string;
  genericName: string;
  strength?: string;
  dosageForm?: string;
  manufacturer?: string;
  price?: number;
  provenance?: { verificationStatus?: string };
}

export function AdminMedicinesPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({
    brandName: '',
    genericName: '',
    strength: '500',
    unit: 'mg',
    dosageForm: 'Tablet',
    route: 'Oral',
    manufacturer: '',
    packSize: '10',
    packUnit: 'tablets',
    price: '',
  });

  const query = useQuery({
    queryKey: ['admin-medicines'],
    queryFn: () => apiRequest<{ items: AdminMedicine[] }>('/admin/medicines'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/medicines', {
        method: 'POST',
        body: JSON.stringify({
          brandName: form.brandName,
          genericName: form.genericName,
          dosageForm: form.dosageForm,
          route: form.route,
          manufacturer: form.manufacturer,
          packSize: Number(form.packSize) || 10,
          packUnit: form.packUnit,
          price: form.price ? Number(form.price) : null,
          activeIngredients: [
            { name: form.genericName, strength: form.strength, unit: form.unit },
          ],
        }),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setFeedback({ tone: 'success', msg: 'Medicine added to catalog.' });
      void qc.invalidateQueries({ queryKey: ['admin-medicines'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Medicine Catalog"
        subtitle="Manage sourced brand and generic medicines for strict equivalence comparisons."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Add Medicine</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading medicines..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<Pill className="h-5 w-5" />} title="No medicine records" description="Add medicines with exact composition and dosage form." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Brand</th>
                  <th className="py-2.5 pr-3 font-semibold">Generic</th>
                  <th className="py-2.5 pr-3 font-semibold">Form</th>
                  <th className="py-2.5 pr-3 font-semibold">Price</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{m.brandName}</td>
                    <td className="py-3 pr-3 text-[#667780]">{m.genericName}</td>
                    <td className="py-3 pr-3 text-[#667780]">{m.dosageForm || '—'}</td>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{formatINR(m.price)}</td>
                    <td className="py-3"><ProvenanceBadge status={m.provenance?.verificationStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Medicine">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <Input label="Brand Name" required value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} />
          <Input label="Generic Name / Salt" required value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <Input label="Strength" required value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })} placeholder="500" />
            <Input label="Unit" required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="mg" />
            <Input label="Dosage Form" required value={form.dosageForm} onChange={(e) => setForm({ ...form, dosageForm: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input label="Route" required value={form.route} onChange={(e) => setForm({ ...form, route: e.target.value })} />
            <Input label="Pack Size" type="number" required value={form.packSize} onChange={(e) => setForm({ ...form, packSize: e.target.value })} />
            <Input label="Pack Unit" required value={form.packUnit} onChange={(e) => setForm({ ...form, packUnit: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Manufacturer" required value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
            <Input label="Price (INR)" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Add Medicine</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 7. DATA SOURCES CMS
// ============================================================================
interface AdminDataSource {
  id: string;
  name: string;
  sourceType: string;
  url?: string;
  status: string;
  updateFrequency?: string;
  dataCategories: string[];
}

export function AdminDataSourcesPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [form, setForm] = useState({ name: '', sourceType: 'GOVERNMENT_DIRECTORY', url: '', licensingNotes: '', updateFrequency: 'MONTHLY' });

  const query = useQuery({
    queryKey: ['admin-data-sources'],
    queryFn: () => apiRequest<{ items: AdminDataSource[] }>('/admin/data-sources'),
  });

  const createMutation = useMutation({
    mutationFn: () => apiRequest('/admin/data-sources', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      setModalOpen(false);
      setForm({ name: '', sourceType: 'GOVERNMENT_DIRECTORY', url: '', licensingNotes: '', updateFrequency: 'MONTHLY' });
      setFeedback({ tone: 'success', msg: 'Data source registered.' });
      void qc.invalidateQueries({ queryKey: ['admin-data-sources'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Create failed.' }),
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Healthcare Catalog"
        title="Pharmacy & Price Data Sources"
        subtitle="Track official hospital, government, and pharmacy data sources with licensing and sync metadata."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Register Source</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading sources..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<Database className="h-5 w-5" />} title="No external data sources registered" description="Register official government or hospital pricing sources for auditability." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Source Name</th>
                  <th className="py-2.5 pr-3 font-semibold">Type</th>
                  <th className="py-2.5 pr-3 font-semibold">Cadence</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">
                      {s.name}
                      {s.url && <div className="text-[11px] font-normal text-[#0AA58F]">{s.url}</div>}
                    </td>
                    <td className="py-3 pr-3 text-[#667780]">{s.sourceType}</td>
                    <td className="py-3 pr-3 text-[#667780]">{s.updateFrequency || 'Manual'}</td>
                    <td className="py-3"><Badge tone="teal">{s.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Data Source">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <Input label="Source Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Select label="Source Type" value={form.sourceType} onChange={(e) => setForm({ ...form, sourceType: e.target.value })}>
            <option value="GOVERNMENT_DIRECTORY">Government Directory</option>
            <option value="OFFICIAL_HOSPITAL_WEBSITE">Official Hospital Website</option>
            <option value="VERIFIED_PROVIDER_API">Verified Provider API</option>
            <option value="LICENSED_DATA_PROVIDER">Licensed Data Provider</option>
            <option value="PHARMACY_PRICE_FEED">Pharmacy Price Feed</option>
            <option value="OPENSTREETMAP">OpenStreetMap</option>
            <option value="MANUAL_VERIFIED">Manual Verified</option>
          </Select>
          <Input label="URL" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://..." />
          <Select label="Update Frequency" value={form.updateFrequency} onChange={(e) => setForm({ ...form, updateFrequency: e.target.value })}>
            <option value="MANUAL">Manual</option>
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
          </Select>
          <Input label="Licensing Notes" value={form.licensingNotes} onChange={(e) => setForm({ ...form, licensingNotes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Register Source</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
