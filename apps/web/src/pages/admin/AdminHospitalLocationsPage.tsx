import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MapPin, ShieldAlert, XCircle } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { AdminLayout } from '../../components/layout/Layouts';
import { HospitalMap, type MapHospitalMarker } from '../../components/map/HospitalMap';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  StatCard,
} from '../../components/ui';

interface LocationReviewItem extends MapHospitalMarker {
  hasCoords: boolean;
  pincode?: string;
  geolocationMetadata: {
    source: string;
    verified: boolean;
    pendingReview?: boolean;
    rejectionReason?: string | null;
  };
}

interface LocationReviewData {
  stats: {
    total: number;
    withCoordinates: number;
    missingCoordinates: number;
    verifiedLocations: number;
    unverifiedLocations: number;
    syntheticDemoLocations: number;
    pendingReview: number;
  };
  items: LocationReviewItem[];
}

export function AdminHospitalLocationsPage() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewItem, setReviewItem] = useState<LocationReviewItem | null>(null);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['admin-location-review'],
    queryFn: () => apiRequest<LocationReviewData>('/admin/hospitals/location-review'),
  });

  const verify = useMutation({
    mutationFn: () =>
      apiRequest(`/admin/hospitals/${reviewItem!.id}/location/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          latitude: latInput ? Number(latInput) : undefined,
          longitude: lngInput ? Number(lngInput) : undefined,
        }),
      }),
    onSuccess: () => {
      setReviewItem(null);
      setFeedback({ tone: 'success', text: 'Hospital location verified and logged to audit trail.' });
      void qc.invalidateQueries({ queryKey: ['admin-location-review'] });
    },
    onError: (e) => setFeedback({ tone: 'danger', text: e instanceof Error ? e.message : 'Verification failed.' }),
  });

  const reject = useMutation({
    mutationFn: () =>
      apiRequest(`/admin/hospitals/${reviewItem!.id}/location/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      setReviewItem(null);
      setReason('');
      setFeedback({ tone: 'success', text: 'Location rejected with reason.' });
      void qc.invalidateQueries({ queryKey: ['admin-location-review'] });
    },
    onError: (e) => setFeedback({ tone: 'danger', text: e instanceof Error ? e.message : 'Reject failed.' }),
  });

  if (query.isLoading) return <AdminLayout><LoadingState label="Loading hospital locations..." /></AdminLayout>;

  const data = query.data!;

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Geolocation Governance"
        title="Hospital Location Review"
        subtitle="Inspect GeoJSON coordinates, verify hospital-submitted locations, and keep synthetic demo markers clearly identified."
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.text}</Alert></div>}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Hospitals" value={data.stats.total} hint={`${data.stats.withCoordinates} with coords`} icon={<MapPin className="h-5 w-5" />} />
        <StatCard label="Missing Coords" value={data.stats.missingCoordinates} />
        <StatCard label="Synthetic Demo" value={data.stats.syntheticDemoLocations} icon={<ShieldAlert className="h-5 w-5 text-[#D97706]" />} />
        <StatCard label="Verified / Pending" value={data.stats.verifiedLocations} hint={`${data.stats.pendingReview} pending review`} />
      </div>

      <div className="mb-6">
        <HospitalMap
          hospitals={data.items}
          selectedId={selectedId}
          onSelect={setSelectedId}
          heightClass="h-[360px]"
        />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E4EBED] text-[#6B7C85]">
              <tr>
                <th className="py-2.5 pr-3 font-semibold">Hospital</th>
                <th className="py-2.5 pr-3 font-semibold">City / Locality</th>
                <th className="py-2.5 pr-3 font-semibold">Coordinates [lng, lat]</th>
                <th className="py-2.5 pr-3 font-semibold">Source</th>
                <th className="py-2.5 pr-3 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EBED]">
              {data.items.map((item) => (
                <tr key={item.id} className={selectedId === item.id ? 'bg-[#EFFAF6]' : ''}>
                  <td className="py-3 pr-3 font-semibold text-[#172B3A]">
                    <button type="button" onClick={() => setSelectedId(item.id)} className="hover:underline cursor-pointer text-left">
                      {item.name}
                    </button>
                  </td>
                  <td className="py-3 pr-3 text-[#6B7C85]">{item.locality}, {item.city}</td>
                  <td className="py-3 pr-3 font-mono text-[#172B3A]">
                    {item.hasCoords ? `[${item.longitude?.toFixed(4)}, ${item.latitude?.toFixed(4)}]` : 'Missing'}
                  </td>
                  <td className="py-3 pr-3"><Badge tone={item.geolocationMetadata?.source === 'SYNTHETIC_DEMO' ? 'warning' : 'neutral'}>{item.geolocationMetadata?.source}</Badge></td>
                  <td className="py-3 pr-3">
                    <Badge tone={item.geolocationMetadata?.verified ? 'success' : item.geolocationMetadata?.pendingReview ? 'info' : 'warning'}>
                      {item.geolocationMetadata?.verified ? 'Verified' : item.geolocationMetadata?.pendingReview ? 'Pending' : 'Unverified'}
                    </Badge>
                  </td>
                  <td className="py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setReviewItem(item);
                        setLatInput(item.latitude !== null ? String(item.latitude) : '');
                        setLngInput(item.longitude !== null ? String(item.longitude) : '');
                      }}
                    >
                      Review
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={Boolean(reviewItem)} onClose={() => setReviewItem(null)} title="Review Hospital Coordinates">
        {reviewItem && (
          <div className="space-y-4">
            <p className="text-sm font-bold text-[#172B3A]">{reviewItem.name}</p>
            <HospitalMap
              hospitals={[
                {
                  ...reviewItem,
                  latitude: latInput ? Number(latInput) : reviewItem.latitude,
                  longitude: lngInput ? Number(lngInput) : reviewItem.longitude,
                },
              ]}
              onPickLocation={(lat, lng) => {
                setLatInput(String(lat));
                setLngInput(String(lng));
              }}
              heightClass="h-[220px]"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Latitude" value={latInput} onChange={(e) => setLatInput(e.target.value)} />
              <Input label="Longitude" value={lngInput} onChange={(e) => setLngInput(e.target.value)} />
            </div>
            <Input label="Rejection Reason (if rejecting)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" loading={verify.isPending} onClick={() => verify.mutate()}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Verify Location
              </Button>
              <Button size="sm" variant="danger" disabled={reason.trim().length < 5} loading={reject.isPending} onClick={() => reject.mutate()}>
                <XCircle className="h-3.5 w-3.5" /> Reject
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
