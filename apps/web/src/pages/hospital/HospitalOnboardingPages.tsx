import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Clock,
  FileUp,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { apiRequest, setAccessToken } from '../../services/api';
import { MedOnlyLogo } from '../../components/layout/Layouts';
import { LanguageSwitcher } from '../../components/ui/LanguageSwitcher';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  LoadingState,
  PageHeader,
  Select,
} from '../../components/ui';

const SPECIALTY_OPTIONS = [
  'Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'Gynecology',
  'General Physician', 'Dermatology', 'ENT', 'Ophthalmology', 'Gastroenterology',
];

const FACILITY_OPTIONS = [
  'ICU', 'Emergency', 'Pharmacy', 'Laboratory', 'Radiology',
  'Ambulance', 'Operation Theatre', 'Inpatient Services', 'Outpatient Services', 'Diagnostic Services',
];

const STEPS = [
  'Basic Info',
  'Location',
  'Representative',
  'Facilities',
  'Account',
  'Review & Submit',
  'Documents',
];

export function HospitalShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7FAF9]">
      <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6 lg:px-8">
        <div className="glass-navbar mx-auto flex max-w-6xl items-center justify-between rounded-full px-5 py-2.5">
          <div className="flex items-center gap-3">
            <MedOnlyLogo to="/hospital" />
            <Badge tone="teal">Hospital Portal</Badge>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <LanguageSwitcher compact />
            <Link to="/" className="hidden rounded-full px-3 py-1.5 text-[#6B7C85] hover:bg-white sm:inline-flex">
              Back to MedOnly
            </Link>
            <Link to="/hospital/login" className="rounded-full px-4 py-1.5 text-[#172B3A] hover:bg-white">
              Hospital Login
            </Link>
            <Link to="/hospital/register" className="bg-teal-gradient rounded-full px-4 py-1.5 text-white">
              Register Hospital
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

// 1. Hospital Portal Landing
export function HospitalPortalLandingPage() {
  return (
    <HospitalShell>
      <div className="grid gap-8 py-8 lg:grid-cols-2 lg:items-center">
        <div>
          <Badge tone="teal" dot>For Hospitals, Clinics & Diagnostic Centres</Badge>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[#172B3A]">
            Transparent Onboarding & Management for Indian Healthcare Providers.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#6B7C85]">
            Register your facility, upload verification documents privately, collaborate with authorized staff,
            and manage transparent treatment pricing after administrator approval.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/hospital/register">
              <Button size="lg">
                <UserPlus className="h-4 w-4" /> Register Your Hospital
              </Button>
            </Link>
            <Link to="/hospital/login">
              <Button size="lg" variant="outline">
                <LogIn className="h-4 w-4" /> Sign In to Portal
              </Button>
            </Link>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <ShieldCheck className="h-6 w-6 text-[#0AA58F]" />
            <h3 className="mt-3 text-sm font-bold text-[#172B3A]">Admin-Verified Listings</h3>
            <p className="mt-1 text-xs text-[#6B7C85]">Unapproved applications remain unpublished until reviewed by MedOnly administrators.</p>
          </Card>
          <Card>
            <Building2 className="h-6 w-6 text-[#0AA58F]" />
            <h3 className="mt-3 text-sm font-bold text-[#172B3A]">Multi-Staff Governance</h3>
            <p className="mt-1 text-xs text-[#6B7C85]">Invite managers, data teams, and viewers with strict organization-level isolation.</p>
          </Card>
          <Card>
            <FileUp className="h-6 w-6 text-[#0AA58F]" />
            <h3 className="mt-3 text-sm font-bold text-[#172B3A]">Private Document Vault</h3>
            <p className="mt-1 text-xs text-[#6B7C85]">Magic-byte validated PDF/image uploads stored privately and never exposed publicly.</p>
          </Card>
          <Card>
            <Clock className="h-6 w-6 text-[#0AA58F]" />
            <h3 className="mt-3 text-sm font-bold text-[#172B3A]">Live Application Tracking</h3>
            <p className="mt-1 text-xs text-[#6B7C85]">Track draft, review, correction requests, and approval history with a unique Application ID.</p>
          </Card>
        </div>
      </div>
    </HospitalShell>
  );
}

// 2. Multi-Step Hospital Registration Wizard (7 Steps)
export function HospitalRegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdAppId, setCreatedAppId] = useState<string | null>(null);
  const [createdMongoId, setCreatedMongoId] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState<string | null>(null);

  const [docType, setDocType] = useState('HOSPITAL_REGISTRATION_CERTIFICATE');
  const [docNumber, setDocNumber] = useState('');
  const [docAuthority, setDocAuthority] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<Array<{ id: string; documentType: string; originalFileName: string }>>([]);

  const [form, setForm] = useState({
    hospitalName: '',
    hospitalType: 'PRIVATE',
    ownershipType: 'PRIVATE',
    facilityCategory: 'Multispecialty Hospital',
    yearEstablished: '',
    website: '',
    description: '',
    bedCount: '',
    branchCount: '1',
    country: 'India',
    state: 'Madhya Pradesh',
    district: 'Bhopal',
    city: 'Bhopal',
    locality: '',
    pincode: '462011',
    address: '',
    landmark: '',
    latitude: '',
    longitude: '',
    representativeName: '',
    designation: 'Hospital Administrator',
    officialEmail: '',
    mobileNumber: '',
    alternateContact: '',
    authorityConfirmed: false,
    specialties: [] as string[],
    facilities: [] as string[],
    emergencyAvailable: false,
    loginEmail: '',
    password: '',
    confirmPassword: '',
    termsAccepted: false,
    privacyAccepted: false,
  });

  const toggleItem = (field: 'specialties' | 'facilities', value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((x) => x !== value)
        : [...prev[field], value],
    }));
  };

  const handleNext = () => {
    setError('');
    if (step === 1 && form.hospitalName.trim().length < 3) {
      setError('Enter a valid hospital/facility name (min 3 characters).');
      return;
    }
    if (step === 2) {
      if (!/^[1-9][0-9]{5}$/.test(form.pincode.trim())) {
        setError('Enter a valid 6-digit Indian PIN code.');
        return;
      }
      if (form.locality.trim().length < 2 || form.address.trim().length < 5) {
        setError('Enter locality and full address.');
        return;
      }
    }
    if (step === 3) {
      if (!form.representativeName || !form.officialEmail || form.mobileNumber.length < 10 || !form.authorityConfirmed) {
        setError('Complete representative details and confirm authorization.');
        return;
      }
    }
    if (step === 5) {
      if (!form.loginEmail || form.password.length < 8 || form.password !== form.confirmPassword) {
        setError('Check login email and confirm passwords match (min 8 chars, uppercase + number).');
        return;
      }
      if (!form.termsAccepted || !form.privacyAccepted) {
        setError('Accept Terms & Conditions and Privacy Policy to continue.');
        return;
      }
    }
    setStep((s) => Math.min(s + 1, 6));
  };

  const handleCreateApplication = async () => {
    setError('');
    setLoading(true);
    try {
      const payload = {
        hospitalName: form.hospitalName.trim(),
        hospitalType: form.hospitalType,
        ownershipType: form.ownershipType,
        facilityCategory: form.facilityCategory || undefined,
        yearEstablished: form.yearEstablished ? Number(form.yearEstablished) : null,
        website: form.website.trim() || undefined,
        description: form.description.trim() || undefined,
        bedCount: form.bedCount ? Number(form.bedCount) : null,
        branchCount: form.branchCount ? Number(form.branchCount) : 1,
        country: form.country,
        state: form.state,
        district: form.district,
        city: form.city,
        locality: form.locality.trim(),
        pincode: form.pincode.trim(),
        address: form.address.trim(),
        landmark: form.landmark.trim() || undefined,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        representativeName: form.representativeName.trim(),
        designation: form.designation.trim(),
        officialEmail: form.officialEmail.trim(),
        mobileNumber: form.mobileNumber.trim(),
        alternateContact: form.alternateContact.trim() || undefined,
        authorityConfirmed: form.authorityConfirmed,
        specialties: form.specialties,
        facilities: form.facilities,
        emergencyAvailable: form.emergencyAvailable || form.facilities.includes('Emergency'),
        loginEmail: form.loginEmail.trim(),
        password: form.password,
        termsAccepted: form.termsAccepted,
        privacyAccepted: form.privacyAccepted,
      };
      const res = await apiRequest<{
        applicationId: string;
        applicationMongoId: string;
        accessToken: string;
        providerNotice?: string;
      }>('/hospitals/register', {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuthRefresh: true,
      });
      setAccessToken(res.accessToken);
      setCreatedAppId(res.applicationId);
      setCreatedMongoId(res.applicationMongoId);
      setProviderNotice(res.providerNotice || null);
      setStep(7);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!docFile || !createdMongoId) return;
    setError('');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('documentType', docType);
      if (docNumber) fd.append('documentNumber', docNumber);
      if (docAuthority) fd.append('issuingAuthority', docAuthority);
      const res = await apiRequest<{ document: { id: string; documentType: string; originalFileName: string } }>(
        `/hospitals/registration/${createdMongoId}/documents`,
        { method: 'POST', body: fd },
      );
      setUploadedDocs((prev) => [...prev, res.document]);
      setDocFile(null);
      setDocNumber('');
      setDocAuthority('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (!createdMongoId) return;
    setLoading(true);
    setError('');
    try {
      await apiRequest(`/hospitals/registration/${createdMongoId}/submit`, { method: 'POST' });
      navigate(`/hospital/status?id=${encodeURIComponent(createdMongoId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <HospitalShell>
      <PageHeader
        eyebrow="Hospital Onboarding • Bhopal, MP Default"
        title="Register Your Healthcare Facility"
        subtitle="Submitting your application does not automatically verify or publish your hospital. An authorized MedOnly admin reviews every application."
      />

      {/* Stepper */}
      <div className="mb-6 flex flex-wrap gap-2">
        {STEPS.map((label, idx) => {
          const num = idx + 1;
          const active = num === step;
          const done = num < step;
          return (
            <div
              key={label}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                active
                  ? 'bg-[#087B70] text-white'
                  : done
                    ? 'bg-[#DDF8EE] text-[#087B70]'
                    : 'bg-white/75 text-[#6B7C85] border border-[#E4EBED]'
              }`}
            >
              <span>{num}.</span> {label}
            </div>
          );
        })}
      </div>

      {error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}

      <Card>
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172B3A]">Step 1 — Hospital Basic Information</h2>
            <Input label="Hospital / Facility Name" required value={form.hospitalName} onChange={(e) => setForm({ ...form, hospitalName: e.target.value })} placeholder="e.g., CarePlus Demo Hospital" />
            <div className="grid gap-3 sm:grid-cols-3">
              <Select label="Facility Type" value={form.hospitalType} onChange={(e) => setForm({ ...form, hospitalType: e.target.value })}>
                <option value="PRIVATE">Private Hospital</option>
                <option value="GOVERNMENT">Government Hospital</option>
                <option value="TRUST_CHARITABLE">Trust / Non-Profit</option>
                <option value="CLINIC">Clinic</option>
                <option value="DIAGNOSTIC_CENTER">Diagnostic Centre</option>
              </Select>
              <Select label="Ownership Type" value={form.ownershipType} onChange={(e) => setForm({ ...form, ownershipType: e.target.value })}>
                <option value="PRIVATE">Private</option>
                <option value="GOVERNMENT">Government</option>
                <option value="TRUST_NON_PROFIT">Trust / Non-Profit</option>
                <option value="OTHER">Other</option>
              </Select>
              <Select label="Category" value={form.facilityCategory} onChange={(e) => setForm({ ...form, facilityCategory: e.target.value })}>
                <option>Multispecialty Hospital</option>
                <option>Specialty Hospital</option>
                <option>General Hospital</option>
                <option>Clinic</option>
                <option>Diagnostic Centre</option>
                <option>Nursing Home</option>
                <option>Day Care Centre</option>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Year Established (optional)" type="number" value={form.yearEstablished} onChange={(e) => setForm({ ...form, yearEstablished: e.target.value })} />
              <Input label="Number of Beds (optional)" type="number" value={form.bedCount} onChange={(e) => setForm({ ...form, bedCount: e.target.value })} />
              <Input label="Official Website (optional)" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." />
            </div>
            <Input label="Facility Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief overview of services and departments" />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172B3A]">Step 2 — Location & Address</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <Input label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              <Input label="State" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              <Input label="District" required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
              <Input label="City" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Locality" required value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })} placeholder="e.g., MP Nagar, Arera Colony" />
              <Input label="Indian PIN Code" required maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="462011" />
            </div>
            <Input label="Full Address" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Landmark (optional)" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
              <Input label="Latitude (optional)" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
              <Input label="Longitude (optional)" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172B3A]">Step 3 — Authorized Representative</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Representative Full Name" required value={form.representativeName} onChange={(e) => setForm({ ...form, representativeName: e.target.value })} />
              <Input label="Designation" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
              <Input label="Official Email" type="email" required value={form.officialEmail} onChange={(e) => setForm({ ...form, officialEmail: e.target.value })} />
              <Input label="Mobile Number" required value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} />
            </div>
            <Input label="Alternate Contact (optional)" value={form.alternateContact} onChange={(e) => setForm({ ...form, alternateContact: e.target.value })} />
            <label className="flex items-start gap-2.5 text-xs font-medium text-[#172B3A]">
              <input type="checkbox" checked={form.authorityConfirmed} onChange={(e) => setForm({ ...form, authorityConfirmed: e.target.checked })} className="mt-0.5" />
              I confirm that I am authorized to submit registration details on behalf of this healthcare facility.
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#172B3A]">Step 4 — Specialties & Facilities</h2>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6B7C85]">Specialties</p>
              <div className="flex flex-wrap gap-2">
                {SPECIALTY_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => toggleItem('specialties', sp)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      form.specialties.includes(sp) ? 'bg-[#087B70] text-white' : 'bg-[#F1F5F6] text-[#172B3A]'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6B7C85]">Confirmed Facilities</p>
              <div className="flex flex-wrap gap-2">
                {FACILITY_OPTIONS.map((fac) => (
                  <button
                    key={fac}
                    type="button"
                    onClick={() => toggleItem('facilities', fac)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      form.facilities.includes(fac) ? 'bg-[#0AA58F] text-white' : 'bg-[#F1F5F6] text-[#172B3A]'
                    }`}
                  >
                    {fac}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172B3A]">Step 5 — Portal Account Credentials</h2>
            <Input label="Login Email" type="email" required value={form.loginEmail} onChange={(e) => setForm({ ...form, loginEmail: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Password (min 8, uppercase + number)" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <Input label="Confirm Password" type="password" required value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#172B3A]">
              <input type="checkbox" checked={form.termsAccepted} onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })} className="mt-0.5" />
              I accept the MedOnly Terms & Conditions for healthcare providers.
            </label>
            <label className="flex items-start gap-2.5 text-xs text-[#172B3A]">
              <input type="checkbox" checked={form.privacyAccepted} onChange={(e) => setForm({ ...form, privacyAccepted: e.target.checked })} className="mt-0.5" />
              I accept the MedOnly Privacy Policy.
            </label>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4 text-sm">
            <h2 className="text-lg font-bold text-[#172B3A]">Step 6 — Review & Create Draft Application</h2>
            <Alert tone="info" title="Next Step">
              Creating your draft generates a unique Application ID and opens private verification document upload before final submission.
            </Alert>
            <div className="grid gap-3 rounded-2xl border border-[#E4EBED] bg-white/60 p-4 text-xs sm:grid-cols-2">
              <div><span className="text-[#6B7C85]">Facility:</span> <strong>{form.hospitalName}</strong></div>
              <div><span className="text-[#6B7C85]">Type:</span> <strong>{form.hospitalType}</strong></div>
              <div><span className="text-[#6B7C85]">Location:</span> <strong>{form.locality}, {form.city}, {form.state} — {form.pincode}</strong></div>
              <div><span className="text-[#6B7C85]">Representative:</span> <strong>{form.representativeName} ({form.designation})</strong></div>
              <div><span className="text-[#6B7C85]">Login Email:</span> <strong>{form.loginEmail}</strong></div>
              <div><span className="text-[#6B7C85]">Specialties:</span> <strong>{form.specialties.join(', ') || 'None selected'}</strong></div>
            </div>
          </div>
        )}

        {step === 7 && createdAppId && (
          <div className="space-y-5">
            <Alert tone="success" title={`Application Created — ${createdAppId}`}>
              Your hospital draft is saved privately. Upload applicable registration documents below, then submit for admin verification.
            </Alert>
            {providerNotice && <Alert tone="warning" title="Verification Provider Status">{providerNotice}</Alert>}
            <form onSubmit={handleUploadDoc} className="space-y-3 rounded-2xl border border-[#E4EBED] bg-white/70 p-4">
              <h3 className="text-sm font-bold text-[#172B3A]">Upload Verification Document (PDF / JPG / PNG / WEBP, max 10 MB)</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label="Document Type" value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="HOSPITAL_REGISTRATION_CERTIFICATE">Hospital Registration Certificate</option>
                  <option value="ESTABLISHMENT_REGISTRATION">Establishment Registration</option>
                  <option value="LICENSE_DOCUMENT">Applicable License</option>
                  <option value="REPRESENTATIVE_ID">Authorized Representative ID</option>
                  <option value="SUPPORTING_DOCUMENT">Other Supporting Document</option>
                </Select>
                <Input label="Document Number (optional)" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
              </div>
              <Input label="Issuing Authority (optional)" value={docAuthority} onChange={(e) => setDocAuthority(e.target.value)} />
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-[#6B7C85]"
              />
              <Button type="submit" size="sm" variant="secondary" disabled={!docFile} loading={loading}>
                <FileUp className="h-3.5 w-3.5" /> Upload Privately
              </Button>
            </form>
            {uploadedDocs.length > 0 && (
              <ul className="divide-y divide-[#E4EBED] text-xs">
                {uploadedDocs.map((d) => (
                  <li key={d.id} className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[#172B3A]">{d.documentType} — {d.originalFileName}</span>
                    <Badge tone="warning">Pending Review</Badge>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => navigate(`/hospital/status?id=${encodeURIComponent(createdMongoId || '')}`)}>
                Save Draft & View Status
              </Button>
              <Button onClick={handleFinalSubmit} loading={loading}>
                Submit Application for Review
              </Button>
            </div>
          </div>
        )}

        {step <= 6 && (
          <div className="mt-6 flex items-center justify-between border-t border-[#E4EBED] pt-4">
            <Button type="button" variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
            {step < 6 ? (
              <Button type="button" onClick={handleNext}>Continue</Button>
            ) : (
              <Button type="button" loading={loading} onClick={handleCreateApplication}>
                Create Application Draft
              </Button>
            )}
          </div>
        )}
      </Card>
    </HospitalShell>
  );
}

// 3. Email / Mobile Verification Page
export function HospitalVerifyPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [otp, setOtp] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);

  const verifyEmail = useMutation({
    mutationFn: () => apiRequest('/hospitals/verify-email', { method: 'POST', body: JSON.stringify({ token }), skipAuthRefresh: true }),
    onSuccess: () => setMsg({ tone: 'success', text: 'Email verified successfully.' }),
    onError: (e) => setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Email verification failed.' }),
  });

  const verifyMobile = useMutation({
    mutationFn: () => apiRequest('/hospitals/verify-mobile', { method: 'POST', body: JSON.stringify({ otp }) }),
    onSuccess: () => setMsg({ tone: 'success', text: 'Mobile number verified successfully.' }),
    onError: (e) => setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'OTP verification failed.' }),
  });

  return (
    <HospitalShell>
      <PageHeader eyebrow="Verification" title="Verify Hospital Contact" subtitle="Confirm your official email token and mobile OTP. Unconfigured SMTP/SMS providers remain pending." />
      {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Email Verification Token</h2>
          <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste email token" />
          <Button className="mt-3" loading={verifyEmail.isPending} onClick={() => verifyEmail.mutate()}>Verify Email</Button>
        </Card>
        <Card>
          <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Mobile OTP Verification</h2>
          <Input value={otp} maxLength={6} onChange={(e) => setOtp(e.target.value)} placeholder="Enter 6-digit OTP" />
          <Button className="mt-3" variant="secondary" loading={verifyMobile.isPending} onClick={() => verifyMobile.mutate()}>Verify Mobile OTP</Button>
        </Card>
      </div>
    </HospitalShell>
  );
}

// 4. Application Status & Resubmission Page
export function HospitalStatusPage() {
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const meQuery = useQuery({
    queryKey: ['hospital-me'],
    queryFn: () => apiRequest<{ application: { id: string; applicationId: string; status: string } | null }>('/hospital/auth/me'),
  });
  const targetId = params.get('id') || meQuery.data?.application?.id;

  const statusQuery = useQuery({
    queryKey: ['hospital-status', targetId],
    enabled: Boolean(targetId),
    queryFn: () =>
      apiRequest<{
        application: {
          id: string;
          applicationId: string;
          status: string;
          emailVerified: boolean;
          mobileVerified: boolean;
          publicNotes?: string | null;
          rejectionReason?: string | null;
          correctionFields: string[];
          submittedAt?: string | null;
          reviewHistory: Array<{ action: string; toStatus?: string; note?: string; createdAt: string }>;
        };
        hospital: { name: string; city: string; locality: string; publicationStatus: string };
        documents: Array<{ id: string; documentType: string; originalFileName: string; reviewStatus: string }>;
      }>(`/hospitals/registration/${targetId}/status`),
  });

  const resubmit = useMutation({
    mutationFn: () => apiRequest(`/hospitals/registration/${targetId}/submit`, { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['hospital-status', targetId] }),
  });

  if (meQuery.isLoading || statusQuery.isLoading) {
    return <HospitalShell><LoadingState label="Loading application status..." /></HospitalShell>;
  }

  const data = statusQuery.data;
  if (!data) {
    return (
      <HospitalShell>
        <Alert tone="warning" title="Sign In Required">
          Please <Link to="/hospital/login" className="font-bold underline">sign in to the Hospital Portal</Link> to view your application status.
        </Alert>
      </HospitalShell>
    );
  }

  const tone =
    data.application.status === 'APPROVED'
      ? 'success'
      : data.application.status === 'REJECTED' || data.application.status === 'SUSPENDED'
        ? 'danger'
        : data.application.status === 'NEEDS_CORRECTION'
          ? 'warning'
          : 'info';

  return (
    <HospitalShell>
      <PageHeader
        eyebrow={`Application ID: ${data.application.applicationId}`}
        title={data.hospital.name}
        subtitle={`${data.hospital.locality}, ${data.hospital.city} • Publication: ${data.hospital.publicationStatus}`}
        action={<Badge tone={tone} dot>{data.application.status.replace(/_/g, ' ')}</Badge>}
      />
      {data.application.rejectionReason && (
        <div className="mb-4"><Alert tone="danger" title="Rejection Reason">{data.application.rejectionReason}</Alert></div>
      )}
      {data.application.status === 'NEEDS_CORRECTION' && (
        <div className="mb-4">
          <Alert tone="warning" title="Corrections Requested">
            {data.application.publicNotes}
            {data.application.correctionFields.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.application.correctionFields.map((f) => <Badge key={f} tone="danger">{f}</Badge>)}
              </div>
            )}
            <div className="mt-3">
              <Button size="sm" loading={resubmit.isPending} onClick={() => resubmit.mutate()}>Resubmit Application</Button>
            </div>
          </Alert>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Verification Checklist</h2>
          <ul className="space-y-2 text-xs">
            <li className="flex justify-between"><span>Email Verified</span><Badge tone={data.application.emailVerified ? 'success' : 'warning'}>{data.application.emailVerified ? 'Yes' : 'Pending'}</Badge></li>
            <li className="flex justify-between"><span>Mobile Verified</span><Badge tone={data.application.mobileVerified ? 'success' : 'warning'}>{data.application.mobileVerified ? 'Yes' : 'Pending'}</Badge></li>
            <li className="flex justify-between"><span>Documents Uploaded</span><Badge tone="teal">{data.documents.length}</Badge></li>
          </ul>
          {data.application.status === 'APPROVED' && (
            <Link to="/hospital/dashboard" className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#0AA58F] hover:underline">
              <CheckCircle2 className="h-4 w-4" /> Open Hospital Dashboard
            </Link>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Review History</h2>
          <ul className="divide-y divide-[#E4EBED] text-xs">
            {data.application.reviewHistory.map((h, i) => (
              <li key={i} className="py-2">
                <p className="font-semibold text-[#172B3A]">{h.action} {h.toStatus ? `→ ${h.toStatus}` : ''}</p>
                {h.note && <p className="text-[#6B7C85]">{h.note}</p>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </HospitalShell>
  );
}

// 5. Staff Invitation Acceptance
export function HospitalInviteAcceptPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const accept = useMutation({
    mutationFn: () =>
      apiRequest('/hospital/staff/accept-invitation', {
        method: 'POST',
        body: JSON.stringify({ token, fullName, password }),
        skipAuthRefresh: true,
      }),
    onSuccess: () => {
      setMsg({ tone: 'success', text: 'Invitation accepted! Redirecting to Hospital Login...' });
      setTimeout(() => navigate('/hospital/login'), 1200);
    },
    onError: (e) => setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Unable to accept invitation.' }),
  });

  return (
    <HospitalShell>
      <div className="mx-auto max-w-md">
        <PageHeader eyebrow="Hospital Team" title="Accept Staff Invitation" />
        {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
        <Card>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); accept.mutate(); }}>
            <Input label="Invitation Token" required value={token} onChange={(e) => setToken(e.target.value)} />
            <Input label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Create Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" className="w-full" loading={accept.isPending}>Join Hospital Portal</Button>
          </form>
        </Card>
      </div>
    </HospitalShell>
  );
}
