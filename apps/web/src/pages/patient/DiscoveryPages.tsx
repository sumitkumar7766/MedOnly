import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import type { DoctorSummary, HospitalSummary, SavedItemSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  ProvenanceBadge,
  Skeleton,
  formatINR,
} from '../../components/ui';

export function HospitalsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [specialty, setSpecialty] = useState('');

  const query = useQuery({
    queryKey: ['hospitals', q, city, specialty],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (city) params.set('city', city);
      if (specialty) params.set('specialty', specialty);
      return apiRequest<{ items: HospitalSummary[] }>(`/hospitals?${params.toString()}`);
    },
  });

  const savedQuery = useQuery({
    queryKey: ['saved-items'],
    queryFn: () => apiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items'),
  });

  const saveMutation = useMutation({
    mutationFn: (itemId: string) =>
      apiRequest('/users/me/saved-items', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'HOSPITAL', itemId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-items'] }),
  });

  const savedIds = new Set(
    (savedQuery.data?.items ?? []).filter((s) => s.itemType === 'HOSPITAL').map((s) => s.itemId),
  );

  const hasFilters = Boolean(q || city || specialty);

  return (
    <PatientLayout>
      <PageHeader
        eyebrow="Healthcare Discovery"
        title="Find Hospitals"
        subtitle="Browse hospitals by city, specialty, or name with transparent source and verification labels."
        action={
          hasFilters ? (
            <Button variant="ghost" size="sm" onClick={() => { setQ(''); setCity(''); setSpecialty(''); }}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#8A958D]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search hospital name..."
            className="w-full rounded-full border border-[#DCE4DA] bg-[#F6F9F5] py-2 pl-10 pr-4 text-sm focus:border-[#6E8967] focus:bg-white focus:outline-none"
          />
        </div>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City (e.g., Indore)"
          className="rounded-full border border-[#DCE4DA] bg-[#F6F9F5] px-4 py-2 text-sm focus:border-[#6E8967] focus:bg-white focus:outline-none"
        />
        <input
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          placeholder="Specialty (e.g., Cardiology)"
          className="rounded-full border border-[#DCE4DA] bg-[#F6F9F5] px-4 py-2 text-sm focus:border-[#6E8967] focus:bg-white focus:outline-none"
        />
      </Card>

      {query.isLoading && (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      )}
      {query.isError && <ErrorState message="Unable to load hospitals." />}
      {!query.isLoading && !query.isError && (query.data?.items ?? []).length === 0 && (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No matching hospitals found"
          description="MedOnly never fabricates live listings when directory records are absent. Try clearing your filters."
        />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {(query.data?.items ?? []).map((h) => (
          <Card key={h.id} hoverable className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-[#141B16]">{h.name}</h3>
                <ProvenanceBadge status={h.provenance?.verificationStatus} />
              </div>
              <p className="mt-1 flex items-center gap-1 text-xs text-[#5F6B62]">
                <MapPin className="h-3.5 w-3.5" />
                {h.address} ({h.city}, {h.state})
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="sage">{h.hospitalType.replace(/_/g, ' ')}</Badge>
                {h.emergencyAvailable && <Badge tone="danger">Emergency</Badge>}
                {h.specialties.slice(0, 4).map((s) => (
                  <Badge key={s}>{s}</Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#DCE4DA] pt-3">
              <span className="text-xs text-[#5F6B62]">Source: {h.provenance?.sourceName}</span>
              <Button
                variant={savedIds.has(h.id) ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => saveMutation.mutate(h.id)}
                disabled={savedIds.has(h.id)}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {savedIds.has(h.id) ? 'Saved' : 'Save'}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </PatientLayout>
  );
}

const WEEK_DAYS = [
  { day: 'Mon', date: 13 },
  { day: 'Tue', date: 14 },
  { day: 'Wed', date: 15 },
  { day: 'Thu', date: 16 },
  { day: 'Fri', date: 17 },
  { day: 'Sat', date: 18 },
  { day: 'Sun', date: 19 },
];

const TIME_SLOTS = ['09:30 AM', '11:00 AM', '01:30 PM', '03:00 PM', '04:30 PM', '06:00 PM'];

export function DoctorsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorSummary | null>(null);
  const [selectedDay, setSelectedDay] = useState(15);
  const [consultationType, setConsultationType] = useState<'IN_PERSON' | 'TELECONSULT'>('IN_PERSON');
  const [selectedSlot, setSelectedSlot] = useState('11:00 AM');
  const [bookedMessage, setBookedMessage] = useState('');

  const query = useQuery({
    queryKey: ['doctors', q, specialty],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (specialty) params.set('specialty', specialty);
      return apiRequest<{ items: DoctorSummary[] }>(`/doctors?${params.toString()}`);
    },
  });

  const savedQuery = useQuery({
    queryKey: ['saved-items'],
    queryFn: () => apiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items'),
  });

  const saveMutation = useMutation({
    mutationFn: (itemId: string) =>
      apiRequest('/users/me/saved-items', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'DOCTOR', itemId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-items'] }),
  });

  const savedIds = new Set(
    (savedQuery.data?.items ?? []).filter((s) => s.itemType === 'DOCTOR').map((s) => s.itemId),
  );

  // Featured preview matches Screen 3 in the uploaded design when no API doctor is selected
  const featured = selectedDoctor || (query.data?.items ?? [])[0] || null;
  const displayName = featured?.fullName || 'Dr. Jonathan Miller';
  const displaySpecialty = featured?.specialty || 'Dermatology';
  const displayFee = featured?.consultationFee != null ? formatINR(featured.consultationFee) : '$110';
  const displayExp = featured?.experienceYears != null ? `${featured.experienceYears}+ yrs` : '10+ yrs';
  const isIllustrativePreview = !featured;

  const handleBook = () => {
    const mode = consultationType === 'IN_PERSON' ? 'In-Person' : 'Video Visit';
    setBookedMessage(
      `Appointment request preview: ${displayName} • April ${selectedDay}, 2026 at ${selectedSlot} (${mode}). Confirm booking directly with the clinic.`,
    );
  };

  return (
    <PatientLayout>
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        {/* Left: Search & Directory List */}
        <div>
          <PageHeader
            title="Doctor Discovery"
            subtitle="Search doctors by specialty, name, or city and preview consultation slots."
          />
          <Card className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#8A958D]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search doctor name or city..."
                className="w-full rounded-full border border-[#DCE4DA] bg-[#F6F9F5] py-2 pl-10 pr-4 text-sm focus:border-[#6E8967] focus:bg-white focus:outline-none"
              />
            </div>
            <input
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Specialty (e.g., Dermatology)"
              className="rounded-full border border-[#DCE4DA] bg-[#F6F9F5] px-4 py-2 text-sm focus:border-[#6E8967] focus:bg-white focus:outline-none"
            />
          </Card>

          {query.isLoading && <LoadingState label="Loading doctors..." />}
          {!query.isLoading && (query.data?.items ?? []).length === 0 && (
            <EmptyState
              title="No live doctors found"
              description="Showing an illustrative doctor booking preview on the right matching the Smart HealthCare design."
            />
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {(query.data?.items ?? []).map((d) => {
              const active = featured?.id === d.id;
              return (
                <div
                  key={d.id}
                  onClick={() => {
                    setSelectedDoctor(d);
                    setBookedMessage('');
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setSelectedDoctor(d);
                      setBookedMessage('');
                    }
                  }}
                  className={`cursor-pointer space-y-2.5 rounded-[24px] border p-5 transition-all ${
                    active
                      ? 'border-[#6E8967] bg-white shadow-[0_14px_30px_-14px_rgba(92,117,86,0.3)]'
                      : 'border-white/80 bg-white/85 shadow-xs hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#141B16]">{d.fullName}</h3>
                      <p className="text-xs font-semibold text-[#556E4F]">{d.specialty}</p>
                    </div>
                    <ProvenanceBadge status={d.provenance?.verificationStatus} />
                  </div>
                  <p className="text-xs text-[#5F6B62]">
                    {d.qualifications.join(', ') || 'Qualifications not provided'} • {d.city}, {d.state}
                  </p>
                  <div className="flex items-center justify-between border-t border-[#DCE4DA] pt-3 text-xs">
                    <span className="font-semibold text-[#141B16]">
                      Fee: {formatINR(d.consultationFee)}
                    </span>
                    <Button
                      variant={savedIds.has(d.id) ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        saveMutation.mutate(d.id);
                      }}
                      disabled={savedIds.has(d.id)}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {savedIds.has(d.id) ? 'Saved' : 'Save'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Doctor Detail & Booking Card matching Screen 3 (right phone) */}
        <section className="overflow-hidden rounded-[34px] border border-white/80 bg-[#EFF3EE] shadow-[0_22px_48px_-20px_rgba(32,48,34,0.28)]">
          {/* Top Hero */}
          <div className="relative px-5 pt-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedDoctor(null)}
                aria-label="Reset selection"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141B16] shadow-xs hover:bg-[#E4ECE2] cursor-pointer"
              >
                <ArrowLeft className="h-[18px] w-[18px]" />
              </button>
              {isIllustrativePreview && (
                <span className="rounded-full bg-[#FBF1DF] px-2.5 py-0.5 text-[10px] font-semibold text-[#8F5B10]">
                  Illustrative Preview
                </span>
              )}
              <button
                type="button"
                onClick={() => featured && saveMutation.mutate(featured.id)}
                aria-label="Favorite doctor"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141B16] shadow-xs hover:bg-[#FDE8EC] hover:text-[#E94E66] transition-colors cursor-pointer"
              >
                <Heart
                  className={`h-[18px] w-[18px] ${
                    featured && savedIds.has(featured.id) ? 'fill-[#E94E66] text-[#E94E66]' : ''
                  }`}
                />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-[1.05fr_0.95fr] items-end gap-2">
              <div className="pb-5">
                <p className="text-xs font-semibold text-[#5F6B62]">{displaySpecialty}</p>
                <h2 className="mt-1 text-[26px] font-bold leading-[1.12] tracking-tight text-[#141B16]">
                  {displayName}
                </h2>
                <p className="mt-2.5 text-sm text-[#5F6B62]">
                  <span className="text-base font-bold text-[#141B16]">{displayFee}</span> /session
                </p>
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#DCE6D9] px-2.5 py-1 text-xs font-bold text-[#141B16]">
                  <span>4.7</span>
                  <Star className="h-3 w-3 fill-[#141B16] text-[#141B16]" />
                </div>

                <div className="mt-4 rounded-[22px] border border-white/80 bg-white/80 p-3.5 shadow-xs backdrop-blur-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#5F6B62] shadow-xs">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <p className="mt-2.5 text-base font-bold text-[#141B16]">{displayExp}</p>
                  <p className="text-[11px] font-medium text-[#5F6B62]">Experience</p>
                </div>
              </div>

              <div className="flex h-[240px] items-end justify-end overflow-hidden">
                <img
                  src="/images/doctor-dermatology.jpg"
                  alt={displayName}
                  className="h-full w-full object-contain object-bottom mix-blend-multiply"
                />
              </div>
            </div>
          </div>

          {/* Calendar Week Strip */}
          <div className="rounded-t-[30px] bg-[#E8EFE7] px-5 pb-5 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold text-[#141B16]">April 2026</p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous week"
                  onClick={() => setSelectedDay((d) => Math.max(13, d - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/70 text-[#141B16] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next week"
                  onClick={() => setSelectedDay((d) => Math.min(19, d + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/70 text-[#141B16] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {WEEK_DAYS.map((item) => {
                const isSelected = selectedDay === item.date;
                return (
                  <button
                    key={item.date}
                    type="button"
                    onClick={() => setSelectedDay(item.date)}
                    className={`flex flex-col items-center gap-1.5 rounded-full py-2 text-xs transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#C4D6BF] font-bold text-[#141B16] shadow-xs'
                        : 'text-[#5F6B62] hover:bg-white/60'
                    }`}
                  >
                    <span className="text-[10px] font-semibold">{item.day}</span>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        isSelected ? 'bg-white text-[#141B16] shadow-xs' : 'bg-white/80 text-[#141B16]'
                      }`}
                    >
                      {item.date}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Consultation Type + Time Slots + CTA */}
          <div className="bg-white px-5 pb-6 pt-5">
            <p className="text-sm font-bold text-[#141B16]">Consultation Type</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConsultationType('IN_PERSON')}
                className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  consultationType === 'IN_PERSON'
                    ? 'border-[#8AA383] bg-[#DCE6D9] text-[#141B16]'
                    : 'border-[#E6ECE5] bg-[#F6F8F5] text-[#5F6B62]'
                }`}
              >
                In-Person
              </button>
              <button
                type="button"
                onClick={() => setConsultationType('TELECONSULT')}
                className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  consultationType === 'TELECONSULT'
                    ? 'border-[#8AA383] bg-[#DCE6D9] text-[#141B16]'
                    : 'border-[#E6ECE5] bg-[#F6F8F5] text-[#5F6B62]'
                }`}
              >
                Video Visit
              </button>
            </div>

            <p className="mt-5 text-sm font-bold text-[#141B16]">Time Slots</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {TIME_SLOTS.map((slot) => {
                const active = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-full border px-2 py-2 text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-[#6E8967] bg-[#6E8967] text-white'
                        : 'border-[#E4ECE2] bg-[#F4F7F3] text-[#141B16] hover:border-[#8AA383]'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>

            {bookedMessage && (
              <p className="mt-4 rounded-2xl bg-[#E4ECE2] px-3.5 py-2.5 text-xs font-medium text-[#3F553B]">
                {bookedMessage}
              </p>
            )}

            <button
              type="button"
              onClick={handleBook}
              className="mt-5 w-full rounded-full bg-[#0B0D0C] py-3.5 text-sm font-semibold text-white shadow-[0_12px_24px_-10px_rgba(11,13,12,0.55)] transition-transform hover:bg-[#1D251F] active:scale-[0.98] cursor-pointer"
            >
              Book Appointment
            </button>
          </div>
        </section>
      </div>
    </PatientLayout>
  );
}
