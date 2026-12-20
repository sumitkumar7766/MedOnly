import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { SymptomNavigationResult } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Badge, Button, Card, ErrorState, Input, PageHeader } from '../../components/ui';

export function SymptomNavigationPage() {
  const [symptomsText, setSymptomsText] = useState('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState('Moderate');
  const [result, setResult] = useState<SymptomNavigationResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const symptoms = symptomsText.split(',').map((s) => s.trim()).filter(Boolean);
    if (!symptoms.length) {
      setError('Enter at least one symptom.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<SymptomNavigationResult>('/ai/symptom-navigation', {
        method: 'POST',
        body: JSON.stringify({ symptoms, duration: duration || undefined, severity }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run symptom navigation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PatientLayout>
      <PageHeader
        title="Symptom-to-Specialty Guide"
        subtitle="Structured navigation suggestions â€” never a medical diagnosis."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <ErrorState message={error} />}
            <Input
              label="Symptoms (comma-separated)"
              value={symptomsText}
              onChange={(e) => setSymptomsText(e.target.value)}
              placeholder="e.g., frequent headache, dizziness"
              required
            />
            <Input
              label="Duration (optional)"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g., 5 days"
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B3A]">Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate</option>
                <option value="Severe">Severe</option>
              </select>
            </div>
            <Button type="submit" loading={loading}>Find Relevant Specialties</Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-[#172B3A]">Navigation Suggestions</h2>
          {!result ? (
            <p className="mt-3 text-sm text-[#667780]">
              Enter symptoms to see potentially relevant medical specialties and follow-up questions.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              {result.safetyNotice && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#FBCACA] bg-[#FEF1F1] p-3 text-sm text-[#8F2424]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{result.safetyNotice}</p>
                </div>
              )}
              <div className="space-y-2.5">
                {result.suggestedSpecialties.map((s) => (
                  <div key={s.specialty} className="rounded-2xl border border-[#172B3A]/10 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#172B3A]">{s.specialty}</span>
                      <Badge tone={s.urgencyHint === 'EMERGENCY' ? 'danger' : 'teal'}>
                        {s.urgencyHint}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#667780]">{s.reason}</p>
                    <Link
                      to={`/patient/doctors?specialty=${encodeURIComponent(s.specialty)}`}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#0AA58F] hover:underline"
                    >
                      Find {s.specialty} doctors <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#667780]">{result.disclaimer}</p>
            </div>
          )}
        </Card>
      </div>
    </PatientLayout>
  );
}
