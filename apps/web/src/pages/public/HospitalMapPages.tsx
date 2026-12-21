import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Crosshair,
  ExternalLink,
  GitCompare,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { PublicLayout } from '../../components/layout/Layouts';
import { HospitalMap, type MapHospitalMarker } from '../../components/map/HospitalMap';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  PageHeader,
  Select,
  formatINR,
} from '../../components/ui';

type FullHospital = MapHospitalMarker & {
  state?: string;
  pincode?: string;
  facilities?: string[];
  emergencyAvailable?: boolean;
  phone?: string;
  website?: string;
  verifiedRating?: number | null;
  provenance?: { sourceName?: string; verificationStatus?: string; lastUpdatedAt?: string };
};

// ============================================================================
// 1. PUBLIC HOSPITAL DISCOVERY WITH MAP / LIST TOGGLE (/hospitals)
// ============================================================================
export function PublicHospitalDiscoveryPage() {
  const navigate = useNavigate();
  const [view, setView] = useState<'split' | 'map' | 'list'>('split');
  const [city, setCity] = useState('Bhopal');
  const [specialty, setSpecialty] = useState('');
  const [hospitalType, setHospitalType] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [origin, setOrigin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['public-hospital-map', city, specialty, hospitalType, origin],
    queryFn: () => {
      const p = new URLSearchParams();
      if (city.trim()) p.set('city', city.trim());
      if (specialty) p.set('specialty', specialty);
      if (hospitalType) p.set('hospitalType', hospitalType);
      if (origin) {
        p.set('latitude', String(origin.latitude));
        p.set('longitude', String(origin.longitude));
      }
      return apiRequest<{
        distanceType: string;
        routingConfigured: boolean;
        items: FullHospital[];
      }>(`/hospitals/map?${p.toString()}`);
    },
  });

  const handleUseMyLocation = () => {
    setGeoMsg(null);
    if (!navigator.geolocation) {
      setGeoMsg('Geolocation is not supported in this browser. Use manual city/locality search instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setGeoMsg('Sorted by straight-line distance from your current location (not saved).');
      },
      () => {
        setGeoMsg('Location permission denied. You can continue searching Bhopal hospitals manually.');
      },
    );
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );
  };

  const items = query.data?.items ?? [];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Hospital Discovery • OpenStreetMap"
          title="Explore Hospitals on Map"
          subtitle="Search Bhopal healthcare facilities by specialty, type, and approximate distance. Select up to 4 hospitals to compare side by side."
          action={
            <div className="inline-flex rounded-full border border-[#172B3A]/10 bg-white/80 p-1">
              {(['split', 'map', 'list'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    view === mode ? 'bg-[#087B70] text-white' : 'text-[#6B7C85]'
                  }`}
                >
                  {mode === 'map' ? <MapIcon className="h-3.5 w-3.5" /> : mode === 'list' ? <List className="h-3.5 w-3.5" /> : null}
                  {mode}
                </button>
              ))}
            </div>
          }
        />

        <div className="mb-4">
          <Alert tone="warning" title="DEMO DATA — Synthetic hospital information and approximate coordinates">
            Not verified real-world provider locations. Distances shown are straight-line distances (no live traffic/routing provider configured).
          </Alert>
        </div>

        <Card className="mb-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (default: Bhopal)" />
            <Select value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
              <option value="">All Specialties</option>
              <option>Cardiology</option>
              <option>Orthopedics</option>
              <option>Neurology</option>
              <option>General Physician</option>
              <option>Dermatology</option>
              <option>Gynecology</option>
              <option>Ophthalmology</option>
              <option>Gastroenterology</option>
              <option>Pediatrics</option>
              <option>ENT</option>
            </Select>
            <Select value={hospitalType} onChange={(e) => setHospitalType(e.target.value)}>
              <option value="">All Types</option>
              <option value="PRIVATE">Private</option>
              <option value="GOVERNMENT">Government</option>
              <option value="TRUST_CHARITABLE">Trust / Non-Profit</option>
              <option value="CLINIC">Clinic</option>
            </Select>
            <Button type="button" variant="secondary" onClick={handleUseMyLocation}>
              <Crosshair className="h-4 w-4" /> Use My Location
            </Button>
          </div>
          {geoMsg && <p className="mt-2 text-xs text-[#087B70]">{geoMsg}</p>}
        </Card>

        {compareIds.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0AA58F]/25 bg-[#DDF8EE] px-4 py-3 text-xs">
            <span className="font-semibold text-[#087B70]">
              {compareIds.length} hospital(s) selected for comparison (max 4)
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setCompareIds([])}>Clear</Button>
              <Button
                size="sm"
                disabled={compareIds.length < 2}
                onClick={() => {
                  const params = new URLSearchParams({ ids: compareIds.join(',') });
                  if (origin) {
                    params.set('lat', String(origin.latitude));
                    params.set('lng', String(origin.longitude));
                  }
                  navigate(`/hospitals/compare?${params.toString()}`);
                }}
              >
                <GitCompare className="h-3.5 w-3.5" /> Compare Now
              </Button>
            </div>
          </div>
        )}

        {query.isLoading ? (
          <LoadingState label="Loading hospitals and map markers..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No hospitals match these filters"
            description="Try clearing specialty or hospital type filters."
          />
        ) : (
          <div className={`grid gap-5 ${view === 'split' ? 'lg:grid-cols-12' : ''}`}>
            {view !== 'list' && (
              <div className={view === 'split' ? 'lg:col-span-7 lg:sticky lg:top-24 lg:self-start' : ''}>
                <HospitalMap
                  hospitals={items}
                  selectedId={selectedId}
                  origin={origin}
                  onSelect={setSelectedId}
                  onToggleCompare={toggleCompare}
                  compareIds={compareIds}
                  heightClass={view === 'map' ? 'h-[620px]' : 'h-[540px]'}
                />
              </div>
            )}
            {view !== 'map' && (
              <div className={`space-y-3 ${view === 'split' ? 'lg:col-span-5' : 'grid gap-3 md:grid-cols-2 lg:grid-cols-3 space-y-0'}`}>
                {items.map((h) => {
                  const isSelected = h.id === selectedId;
                  const isDemo = h.geolocationMetadata?.source === 'SYNTHETIC_DEMO';
                  const inCompare = compareIds.includes(h.id);
                  return (
                    <Card
                      key={h.id}
                      className={`cursor-pointer transition-all ${
                        isSelected ? 'ring-2 ring-[#0AA58F] bg-[#EFFAF6]/80' : ''
                      }`}
                    >
                      <div onClick={() => setSelectedId(h.id)}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-[#172B3A]">{h.name}</h3>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6B7C85]">
                              <MapPin className="h-3.5 w-3.5 text-[#0AA58F]" />
                              {h.locality}, {h.city}
                              {typeof h.distanceKm === 'number' && ` • ${h.distanceKm} km`}
                            </p>
                          </div>
                          <Badge tone={isDemo ? 'warning' : h.geolocationMetadata?.verified ? 'success' : 'neutral'}>
                            {isDemo ? 'DEMO' : h.geolocationMetadata?.verified ? 'Verified' : 'Unverified'}
                          </Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          <Badge tone="teal">{h.hospitalType}</Badge>
                          {(h.specialties ?? []).slice(0, 3).map((s) => (
                            <Badge key={s} tone="neutral">{s}</Badge>
                          ))}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E4EBED] pt-3">
                        <Link to={`/hospitals/${h.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-[#087B70] hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" /> Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleCompare(h.id)}
                          className={`ml-auto rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                            inCompare ? 'bg-[#087B70] text-white' : 'bg-[#F1F5F6] text-[#172B3A]'
                          }`}
                        >
                          {inCompare ? 'Added to Compare' : '+ Compare'}
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

// ============================================================================
// 2. HOSPITAL COMPARISON WITH MAP (/hospitals/compare)
// ============================================================================
export function HospitalCompareMapPage() {
  const [params] = useSearchParams();
  const ids = (params.get('ids') || '').split(',').filter(Boolean).slice(0, 4);
  const lat = params.get('lat') ? Number(params.get('lat')) : undefined;
  const lng = params.get('lng') ? Number(params.get('lng')) : undefined;

  const query = useQuery({
    queryKey: ['hospital-compare-map', ids.join(','), lat, lng],
    enabled: ids.length >= 2,
    queryFn: () =>
      apiRequest<{
        items: Array<
          FullHospital & {
            consultationFeeRange?: { min: number; max: number } | null;
            treatmentCostRange?: { min: number; max: number } | null;
            doctorCount?: number;
          }
        >;
      }>('/hospitals/compare', {
        method: 'POST',
        body: JSON.stringify({ hospitalIds: ids, latitude: lat, longitude: lng }),
      }),
  });

  const items = query.data?.items ?? [];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Side-by-Side Comparison"
          title="Compare Hospitals & Locations"
          subtitle="Transparent comparison across distance, facilities, consultation fees, and treatment estimates. Missing values appear as Not available."
          action={
            <Link to="/hospitals">
              <Button variant="outline">Back to Map</Button>
            </Link>
          }
        />
        {ids.length < 2 ? (
          <EmptyState
            icon={<GitCompare className="h-6 w-6" />}
            title="Select at least 2 hospitals to compare"
            description="Return to the Hospital Discovery Map and add 2 to 4 hospitals."
            action={<Link to="/hospitals"><Button>Open Hospital Map</Button></Link>}
          />
        ) : query.isLoading ? (
          <LoadingState label="Building comparison..." />
        ) : (
          <div className="space-y-6">
            <HospitalMap
              hospitals={items}
              origin={lat && lng ? { latitude: lat, longitude: lng } : null}
              compareMode
              heightClass="h-[380px]"
            />
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4EBED] text-[#6B7C85]">
                    <tr>
                      <th className="py-3 pr-4 font-semibold">Factor</th>
                      {items.map((h, i) => (
                        <th key={h.id} className="py-3 pr-4 font-bold text-[#172B3A]">
                          #{i + 1} {h.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EBED]">
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Location</td>
                      {items.map((h) => <td key={h.id} className="py-3 pr-4">{h.locality}, {h.city}</td>)}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Straight-line Distance</td>
                      {items.map((h) => <td key={h.id} className="py-3 pr-4">{typeof h.distanceKm === 'number' ? `${h.distanceKm} km` : 'Not available'}</td>)}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Hospital Type</td>
                      {items.map((h) => <td key={h.id} className="py-3 pr-4"><Badge tone="teal">{h.hospitalType}</Badge></td>)}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Location Status</td>
                      {items.map((h) => (
                        <td key={h.id} className="py-3 pr-4">
                          <Badge tone={h.geolocationMetadata?.verified ? 'success' : 'warning'}>
                            {h.geolocationMetadata?.source === 'SYNTHETIC_DEMO'
                              ? 'SYNTHETIC DEMO'
                              : h.geolocationMetadata?.verified
                                ? 'VERIFIED'
                                : 'UNVERIFIED'}
                          </Badge>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Consultation Fee</td>
                      {items.map((h) => (
                        <td key={h.id} className="py-3 pr-4">
                          {h.consultationFeeRange
                            ? `${formatINR(h.consultationFeeRange.min)} – ${formatINR(h.consultationFeeRange.max)}`
                            : 'Not available'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Treatment Cost Range</td>
                      {items.map((h) => (
                        <td key={h.id} className="py-3 pr-4">
                          {h.treatmentCostRange
                            ? `${formatINR(h.treatmentCostRange.min)} – ${formatINR(h.treatmentCostRange.max)}`
                            : 'Not available'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Verified Rating</td>
                      {items.map((h) => (
                        <td key={h.id} className="py-3 pr-4">{h.verifiedRating ?? 'Not available'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Specialties</td>
                      {items.map((h) => <td key={h.id} className="py-3 pr-4">{(h.specialties ?? []).join(', ') || 'Not available'}</td>)}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#6B7C85]">Facilities</td>
                      {items.map((h) => <td key={h.id} className="py-3 pr-4">{(h.facilities ?? []).join(', ') || 'Not available'}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

// ============================================================================
// 3. HOSPITAL DETAIL PAGE WITH MAP (/hospitals/:id)
// ============================================================================
export function HospitalDetailMapPage() {
  const { id } = useParams();
  const hospQuery = useQuery({
    queryKey: ['hospital-detail', id],
    queryFn: () => apiRequest<{ hospital: FullHospital }>(`/hospitals/${id}`),
  });
  const docsQuery = useQuery({
    queryKey: ['hospital-detail-doctors', id],
    queryFn: () => apiRequest<{ items: Array<{ id: string; fullName: string; specialty: string; consultationFee?: number | null }> }>(`/hospitals/${id}/doctors`),
  });

  if (hospQuery.isLoading) {
    return <PublicLayout><LoadingState label="Loading hospital details..." /></PublicLayout>;
  }
  const h = hospQuery.data?.hospital;
  if (!h) {
    return <PublicLayout><div className="mx-auto max-w-4xl p-8"><Alert tone="danger">Hospital not found.</Alert></div></PublicLayout>;
  }

  const directionsUrl =
    typeof h.latitude === 'number' && typeof h.longitude === 'number'
      ? `https://www.openstreetmap.org/directions?to=${h.latitude}%2C${h.longitude}`
      : null;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <PageHeader
          eyebrow={h.hospitalType}
          title={h.name}
          subtitle={`${h.address} • ${h.city}, ${h.state} ${h.pincode || ''}`}
          action={
            <div className="flex flex-wrap gap-2">
              {directionsUrl && (
                <a href={directionsUrl} target="_blank" rel="noreferrer">
                  <Button><Navigation className="h-4 w-4" /> Get Directions</Button>
                </a>
              )}
              <Link to="/hospitals">
                <Button variant="outline">Back to Map</Button>
              </Link>
            </div>
          }
        />

        {h.geolocationMetadata?.source === 'SYNTHETIC_DEMO' && (
          <div className="mb-4">
            <Alert tone="warning" title="DEMO DATA — Synthetic hospital record">
              Approximate coordinates shown on the map are synthetic demo positions and not verified real-world locations.
            </Alert>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <HospitalMap hospitals={[h]} selectedId={h.id} heightClass="h-[380px]" />
            <Card>
              <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Doctors Associated ({docsQuery.data?.items?.length ?? 0})</h2>
              <ul className="divide-y divide-[#E4EBED] text-xs">
                {(docsQuery.data?.items ?? []).map((d) => (
                  <li key={d.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#172B3A]">{d.fullName}</p>
                      <p className="text-[#6B7C85]">{d.specialty}</p>
                    </div>
                    <span className="font-semibold text-[#087B70]">{d.consultationFee ? formatINR(d.consultationFee) : 'Not available'}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#172B3A]">
                <ShieldCheck className="h-4 w-4 text-[#0AA58F]" /> Location Verification
              </h2>
              <Badge tone={h.geolocationMetadata?.verified ? 'success' : 'warning'}>
                {h.geolocationMetadata?.source || 'UNVERIFIED'} • {h.geolocationMetadata?.verified ? 'Verified' : 'Unverified'}
              </Badge>
              {h.phone && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-[#6B7C85]">
                  <Phone className="h-3.5 w-3.5" /> {h.phone}
                </p>
              )}
            </Card>
            <Card>
              <h2 className="mb-2 text-sm font-bold text-[#172B3A]">Specialties</h2>
              <div className="flex flex-wrap gap-1.5">
                {(h.specialties ?? []).map((s) => <Badge key={s} tone="teal">{s}</Badge>)}
              </div>
              <h2 className="mb-2 mt-4 text-sm font-bold text-[#172B3A]">Facilities</h2>
              <div className="flex flex-wrap gap-1.5">
                {(h.facilities ?? []).map((f) => <Badge key={f} tone="neutral">{f}</Badge>)}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
