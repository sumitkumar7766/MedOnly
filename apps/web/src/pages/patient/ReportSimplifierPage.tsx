import { useEffect, useState, type DragEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  FolderOpen,
  Pause,
  Play,
  Printer,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { MedicalReportSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  ProvenanceBadge,
  formatINR,
} from '../../components/ui';

const REPORT_TYPES = [
  'AUTO_DETECT',
  'Blood Test Report',
  'CBC Report',
  'LFT Report',
  'KFT Report',
  'Lipid Profile Report',
  'Thyroid Report',
  'Diabetes Report',
  'Urine Test Report',
  'X-Ray Report',
  'MRI Report',
  'CT Scan Report',
  'Ultrasound Report',
  'ECG Report',
  'Echocardiography Report',
  'Pathology Report',
  'Biopsy Report',
  'Histopathology Report',
  'Discharge Summary',
  'Doctor Prescription',
  'Consultation Report',
  'Surgery Report',
  'Hospital Medical Report',
  'Vaccination Record',
  'Other',
];

const LANG_OPTIONS = [
  { code: 'en', label: 'English', bcp47: 'en-IN' },
  { code: 'hi', label: 'हिन्दी (Hindi)', bcp47: 'hi-IN' },
  { code: 'bn', label: 'বাংলা (Bengali)', bcp47: 'bn-IN' },
  { code: 'mr', label: 'मराठी (Marathi)', bcp47: 'mr-IN' },
  { code: 'ta', label: 'தமிழ் (Tamil)', bcp47: 'ta-IN' },
];

const PROCESSING_STEPS = [
  'Uploading document',
  'Reading report',
  'Extracting medical information',
  'Simplifying the report',
  'Calculating available costs',
  'Preparing your explanation',
];

function Section({
  title,
  onSpeak,
  defaultOpen = true,
  children,
}: {
  title: string;
  onSpeak?: () => void;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex flex-1 items-center gap-2 text-left text-sm font-bold text-[#172B3A] cursor-pointer"
        >
          {open ? <ChevronUp className="h-4 w-4 text-[#0AA58F]" /> : <ChevronDown className="h-4 w-4 text-[#667780]" />}
          {title}
        </button>
        {onSpeak && (
          <button
            type="button"
            onClick={onSpeak}
            className="inline-flex items-center gap-1 rounded-full bg-[#EFFAF6] px-2.5 py-1 text-[11px] font-semibold text-[#087B70] hover:bg-[#DDF8EE] cursor-pointer"
          >
            <Volume2 className="h-3 w-3" /> Listen
          </button>
        )}
      </div>
      {open && <div className="mt-3 text-xs text-[#182B35]">{children}</div>}
    </Card>
  );
}

export function ReportSimplifierPage() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const qc = useQueryClient();

  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [reportType, setReportType] = useState('AUTO_DETECT');
  const [explanationLang, setExplanationLang] = useState(i18n.language || 'en');
  const [city, setCity] = useState('Bhopal');
  const [userNote, setUserNote] = useState('');
  const [reportText, setReportText] = useState('');
  const [activeReport, setActiveReport] = useState<MedicalReportSummary | null>(null);
  const [stepIdx, setStepIdx] = useState(-1);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Voice synthesis state
  const [ttsState, setTtsState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [ttsRate, setTtsRate] = useState(1);
  const [ttsSupported, setTtsSupported] = useState(true);

  // Follow-up questions
  const [followUp, setFollowUp] = useState('');
  const [followUpMsgs, setFollowUpMsgs] = useState<Array<{ q: string; a: string; emergency?: boolean }>>([]);
  const [asking, setAsking] = useState(false);

  const openId = searchParams.get('id');

  const existingQuery = useQuery({
    queryKey: ['medical-report', openId],
    queryFn: () => apiRequest<{ report: MedicalReportSummary }>(`/medical-reports/${openId}`),
    enabled: Boolean(openId),
  });

  useEffect(() => {
    if (existingQuery.data?.report) {
      setActiveReport(existingQuery.data.report);
    }
  }, [existingQuery.data]);

  useEffect(() => {
    setTtsSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid = Array.from(incoming).filter((f) =>
      /\.(pdf|jpg|jpeg|png|webp)$/i.test(f.name) ||
      ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(f.type),
    );
    setFiles((prev) => [...prev, ...valid].slice(0, 10));
    if (!title && valid[0]) setTitle(valid[0].name.replace(/\.[^.]+$/, ''));
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  };

  const runSimplify = async () => {
    setError('');
    setFeedback('');
    if (files.length === 0 && !reportText.trim()) {
      setError('Upload a PDF/image report or paste report text to continue.');
      return;
    }

    try {
      setStepIdx(0);
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      fd.append('title', title.trim() || 'Medical Report');
      fd.append('reportType', reportType);
      fd.append('selectedLanguage', explanationLang);
      if (userNote.trim()) fd.append('userNote', userNote.trim());
      if (reportText.trim()) fd.append('reportText', reportText.trim());

      const uploaded = await apiRequest<{ report: MedicalReportSummary }>('/medical-reports/upload', {
        method: 'POST',
        body: fd,
      });

      const rep = uploaded.report;
      setActiveReport(rep);
      setStepIdx(2);

      if (!rep.extractedTextAvailable && !reportText.trim()) {
        setStepIdx(-1);
        setFeedback(
          rep.errorMessage ||
            'Automated OCR is unavailable on this server. Paste your report text below and click Analyze.',
        );
        return;
      }

      setStepIdx(3);
      const analyzed = await apiRequest<{ report: MedicalReportSummary }>(
        `/medical-reports/${rep.id}/analyze`,
        {
          method: 'POST',
          body: JSON.stringify({
            reportText: reportText.trim() || undefined,
            selectedLanguage: explanationLang,
            city: city.trim() || 'Bhopal',
          }),
        },
      );
      setStepIdx(5);
      setActiveReport(analyzed.report);
      void qc.invalidateQueries({ queryKey: ['medical-reports'] });
      window.setTimeout(() => setStepIdx(-1), 600);
    } catch (err) {
      setStepIdx(-1);
      setError(err instanceof Error ? err.message : 'Unable to simplify report.');
    }
  };

  const reanalyzeWithText = async () => {
    if (!activeReport || !reportText.trim()) {
      setError('Paste the extracted text from your report first.');
      return;
    }
    setError('');
    setStepIdx(3);
    try {
      const analyzed = await apiRequest<{ report: MedicalReportSummary }>(
        `/medical-reports/${activeReport.id}/analyze`,
        {
          method: 'POST',
          body: JSON.stringify({
            reportText: reportText.trim(),
            selectedLanguage: explanationLang,
            city: city.trim() || 'Bhopal',
          }),
        },
      );
      setActiveReport(analyzed.report);
      void qc.invalidateQueries({ queryKey: ['medical-reports'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setStepIdx(-1);
    }
  };

  const speakText = (text: string) => {
    if (!ttsSupported || !text.trim()) {
      setFeedback('Voice playback is unavailable in this browser. Read the text explanation instead.');
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const langCfg = LANG_OPTIONS.find((l) => l.code === (activeReport?.selectedLanguage || explanationLang));
    utter.lang = langCfg?.bcp47 || 'en-IN';
    utter.rate = ttsRate;
    utter.onstart = () => setTtsState('playing');
    utter.onend = () => setTtsState('idle');
    utter.onerror = () => setTtsState('idle');
    synth.speak(utter);
  };

  const pauseTts = () => {
    if (ttsSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setTtsState('paused');
    }
  };
  const resumeTts = () => {
    if (ttsSupported && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setTtsState('playing');
    }
  };
  const stopTts = () => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
      setTtsState('idle');
    }
  };

  const askQuestion = async () => {
    if (!activeReport || !followUp.trim()) return;
    setAsking(true);
    setError('');
    try {
      const res = await apiRequest<{ answer: string; emergency: boolean }>(
        `/medical-reports/${activeReport.id}/questions`,
        {
          method: 'POST',
          body: JSON.stringify({ question: followUp.trim() }),
        },
      );
      setFollowUpMsgs((prev) => [...prev, { q: followUp.trim(), a: res.answer, emergency: res.emergency }]);
      setFollowUp('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to answer follow-up.');
    } finally {
      setAsking(false);
    }
  };

  const copySummary = async () => {
    if (!activeReport?.simplificationText) return;
    try {
      await navigator.clipboard.writeText(activeReport.simplificationText);
      setFeedback('Simplified explanation copied to clipboard.');
    } catch {
      setError('Could not copy text.');
    }
  };

  const analysis = activeReport?.structuredAnalysis;
  const cost = activeReport?.costEstimate;

  return (
    <PatientLayout>
      <PageHeader
        eyebrow={t('nav.reportSimplifier')}
        title={t('reports.title')}
        subtitle={t('reports.subtitle')}
        action={
          <Link to="/patient/my-reports">
            <Button size="sm" variant="outline">
              <FolderOpen className="h-4 w-4" /> {t('nav.myReports')}
            </Button>
          </Link>
        }
      />

      <div className="mb-4">
        <Alert tone="info">{t('reports.privacyNotice')}</Alert>
      </div>

      {error && <div className="mb-4"><ErrorState message={error} /></div>}
      {feedback && <div className="mb-4"><Alert tone="warning">{feedback}</Alert></div>}

      {/* Upload & Config Card */}
      <Card className="mb-6 space-y-4">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0AA58F]/35 bg-[#EFFAF6]/50 p-6 text-center transition hover:border-[#0AA58F]"
        >
          <Upload className="h-7 w-7 text-[#0AA58F]" />
          <p className="mt-2 text-sm font-bold text-[#172B3A]">
            Drag & drop PDF / JPG / PNG / WEBP reports here, or click to browse
          </p>
          <p className="mt-0.5 text-xs text-[#667780]">
            Supports single or multi-page reports (up to 10 files) • Private storage
          </p>
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => addFiles(e.target.files)}
            className="hidden"
          />
        </label>

        {files.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {files.map((f, idx) => (
              <span
                key={`${f.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0AA58F]/25 bg-white px-3 py-1 text-xs text-[#182B35]"
              >
                <FileText className="h-3.5 w-3.5 text-[#0AA58F]" />
                {f.name}
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#89969D] hover:text-[#DC2626] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Report title (optional)"
            className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
          />
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {rt === 'AUTO_DETECT' ? 'Auto-detect report type' : rt}
              </option>
            ))}
          </select>
          <select
            value={explanationLang}
            onChange={(e) => setExplanationLang(e.target.value)}
            aria-label="Explanation language"
            className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
          >
            {LANG_OPTIONS.map((l) => (
              <option key={l.code} value={l.code}>
                Explain in: {l.label}
              </option>
            ))}
          </select>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City for cost lookup (e.g., Bhopal)"
            className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
          />
        </div>

        <input
          value={userNote}
          onChange={(e) => setUserNote(e.target.value)}
          placeholder='Optional note (e.g., "Explain abnormal values in simple Hindi")'
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
        />

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#667780]">
            Paste report text (recommended when automated OCR provider is unavailable, or to verify extracted text)
          </label>
          <textarea
            rows={4}
            value={reportText}
            onChange={(e) => setReportText(e.target.value)}
            placeholder="e.g., Hemoglobin: 11.2 g/dL (Ref: 13.0 - 17.0)&#10;Rx: Tab Paracetamol 500 mg SOS&#10;Recommended: CBC repeat after 2 weeks"
            className="w-full rounded-2xl border border-[#172B3A]/10 bg-white p-3 text-xs focus:border-[#0AA58F] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void runSimplify()} loading={stepIdx >= 0}>
            <Sparkles className="h-4 w-4" /> {t('reports.simplifyBtn')}
          </Button>
          {activeReport && !activeReport.structuredAnalysis && reportText.trim() && (
            <Button variant="secondary" onClick={() => void reanalyzeWithText()}>
              Analyze Pasted Text
            </Button>
          )}
        </div>

        {stepIdx >= 0 && (
          <div className="grid gap-1.5 rounded-2xl bg-[#F8FBFA] p-3 text-xs sm:grid-cols-3">
            {PROCESSING_STEPS.map((st, idx) => (
              <div
                key={st}
                className={`flex items-center gap-1.5 ${idx <= stepIdx ? 'font-semibold text-[#087B70]' : 'text-[#89969D]'}`}
              >
                <span className={`h-2 w-2 rounded-full ${idx <= stepIdx ? 'bg-[#0AA58F]' : 'bg-[#CBD7DB]'}`} />
                {st}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Results Dashboard */}
      {analysis && (
        <div className="space-y-5">
          {analysis.emergencyDetected && analysis.emergencyNotice && (
            <Card className="border-[#DC2626]/40 bg-[#FEF2F2] text-sm text-[#991B1B]">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Urgent / Emergency Warning — Call 112 / 108 if needed</p>
                  <p className="mt-1 whitespace-pre-line text-xs">{analysis.emergencyNotice}</p>
                </div>
              </div>
            </Card>
          )}

          {/* Voice Explanation & Export Bar */}
          <Card className="flex flex-wrap items-center justify-between gap-3 bg-[#EFFAF6]/70">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#087B70]">
                <Volume2 className="h-4 w-4" /> {t('reports.voiceTitle')}:
              </span>
              {ttsState === 'idle' && (
                <Button size="sm" onClick={() => speakText(activeReport?.simplificationText || '')}>
                  <Play className="h-3.5 w-3.5" /> {t('reports.play')}
                </Button>
              )}
              {ttsState === 'playing' && (
                <Button size="sm" variant="secondary" onClick={pauseTts}>
                  <Pause className="h-3.5 w-3.5" /> {t('reports.pause')}
                </Button>
              )}
              {ttsState === 'paused' && (
                <Button size="sm" onClick={resumeTts}>
                  <Play className="h-3.5 w-3.5" /> {t('reports.resume')}
                </Button>
              )}
              {ttsState !== 'idle' && (
                <Button size="sm" variant="outline" onClick={stopTts}>
                  <Square className="h-3.5 w-3.5" /> {t('reports.stop')}
                </Button>
              )}
              <select
                value={ttsRate}
                onChange={(e) => setTtsRate(Number(e.target.value))}
                className="rounded-full border border-[#172B3A]/10 bg-white px-2.5 py-1 text-xs"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" onClick={() => void copySummary()}>
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </Button>
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Main Explanation Sections */}
            <div className="space-y-4 lg:col-span-8">
              <Section
                title={`1. Report Overview — ${analysis.reportOverview.reportCategory}`}
                onSpeak={() => speakText(analysis.reportOverview.summary)}
              >
                <p className="text-sm font-medium text-[#172B3A]">{analysis.reportOverview.reportTitle}</p>
                <p className="mt-1.5 leading-relaxed text-[#4A5568]">{analysis.reportOverview.summary}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#667780]">
                  <span>Facility: {analysis.reportOverview.facilityName || 'Not available'}</span>
                  <span>Doctor: {analysis.reportOverview.doctorName || 'Not available'}</span>
                  <span>Date: {analysis.reportOverview.reportDate || 'Not available'}</span>
                </div>
              </Section>

              <Section title="2. Symptoms Mentioned">
                {analysis.symptomsMentioned.length === 0 ? (
                  <p className="text-[#667780]">No symptoms were explicitly mentioned in this report.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {analysis.symptomsMentioned.map((s, i) => (
                      <li key={i} className="flex items-center justify-between gap-2">
                        <span>• {s.symptom}</span>
                        <Badge tone="neutral">{s.source.replace(/_/g, ' ')}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title="3. Diagnosis & Medical Findings">
                {analysis.documentedDiagnosis.length > 0 && (
                  <div className="mb-3">
                    <p className="font-semibold text-[#172B3A]">Documented Diagnosis / Impression:</p>
                    <ul className="mt-1 list-disc pl-4">
                      {analysis.documentedDiagnosis.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  </div>
                )}
                {analysis.medicalFindings.length === 0 ? (
                  <p className="text-[#667780]">No separate findings extracted.</p>
                ) : (
                  <div className="space-y-2">
                    {analysis.medicalFindings.map((f, i) => (
                      <div key={i} className="rounded-xl bg-[#F8FBFA] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#172B3A]">{f.finding}</span>
                          <Badge tone={f.findingType === 'ABNORMAL' ? 'warning' : f.findingType === 'NORMAL' ? 'success' : 'neutral'}>
                            {f.findingType}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[#667780]">{f.simpleExplanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Section>

              <Section
                title={`4. Test Results Explained (${analysis.testResults.length})`}
                onSpeak={() =>
                  speakText(
                    analysis.testResults.map((r) => `${r.testName}: ${r.value} ${r.unit || ''}. ${r.simpleExplanation}`).join(' '),
                  )
                }
              >
                {analysis.testResults.length === 0 ? (
                  <p className="text-[#667780]">No structured test result rows found in this document.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left">
                      <thead>
                        <tr className="border-b border-[#E4EBED] text-[#667780]">
                          <th className="py-2 pr-2">Test</th>
                          <th className="py-2 pr-2">Result</th>
                          <th className="py-2 pr-2">Printed Range</th>
                          <th className="py-2">Simple Explanation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EBED]">
                        {analysis.testResults.map((r, i) => (
                          <tr key={i}>
                            <td className="py-2 pr-2 font-semibold">{r.testName}</td>
                            <td className="py-2 pr-2 font-bold">
                              <span className={r.outsideReferenceRange ? 'text-[#B7791F]' : 'text-[#172B3A]'}>
                                {r.value} {r.unit || ''}
                              </span>
                            </td>
                            <td className="py-2 pr-2 text-[#667780]">{r.referenceRange || 'Not printed'}</td>
                            <td className="py-2 text-[#4A5568]">{r.simpleExplanation}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>

              <Section title={`5. Medicines Mentioned (${analysis.prescribedMedicines.length})`}>
                {analysis.prescribedMedicines.length === 0 ? (
                  <p className="text-[#667780]">No medicines documented in this report.</p>
                ) : (
                  <ul className="space-y-2">
                    {analysis.prescribedMedicines.map((m, i) => (
                      <li key={i} className="rounded-xl bg-[#F8FBFA] p-2.5">
                        <p className="font-semibold text-[#172B3A]">
                          {m.name} {m.strength || ''} {m.dosageForm || ''}
                        </p>
                        <p className="text-[#667780]">
                          {[m.frequency, m.duration, m.timing, m.instructions].filter(Boolean).join(' • ') ||
                            'Please confirm this instruction with your prescribing doctor or pharmacist.'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title="6. Recommended Tests, Follow-Up & Precautions">
                {analysis.recommendedTests.length > 0 && (
                  <div className="mb-3 space-y-1">
                    <p className="font-semibold text-[#172B3A]">Additional Tests:</p>
                    {analysis.recommendedTests.map((rt, i) => (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FBFA] p-2">
                        <span><strong>{rt.testName}</strong> — {rt.purpose}</span>
                        <Badge tone={rt.status === 'ORDERED' ? 'info' : 'neutral'}>{rt.status.replace(/_/g, ' ')}</Badge>
                      </div>
                    ))}
                  </div>
                )}
                {analysis.followUpAppointments.length > 0 && (
                  <div className="mb-3">
                    <p className="font-semibold text-[#172B3A]">Follow-Up:</p>
                    <ul className="list-disc pl-4">
                      {analysis.followUpAppointments.map((f, i) => (
                        <li key={i}>{f.detail}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="font-semibold text-[#172B3A]">Precautions:</p>
                  <ul className="mt-1 space-y-1">
                    {analysis.precautions.map((p, i) => (
                      <li key={i}>• {p.instruction} <span className="text-[#89969D]">({p.source.replace(/_/g, ' ')})</span></li>
                    ))}
                  </ul>
                </div>
              </Section>

              <Section title={t('reports.questionsTitle')}>
                <ul className="list-disc space-y-1 pl-4">
                  {analysis.questionsForDoctor.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
                <div className="mt-4 space-y-2 border-t border-[#E4EBED] pt-3">
                  <div className="flex gap-2">
                    <input
                      value={followUp}
                      onChange={(e) => setFollowUp(e.target.value)}
                      placeholder="Ask a follow-up question about this report..."
                      className="flex-1 rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                    />
                    <Button size="sm" loading={asking} onClick={() => void askQuestion()}>
                      <Send className="h-3.5 w-3.5" /> Ask
                    </Button>
                  </div>
                  {followUpMsgs.map((msg, idx) => (
                    <div key={idx} className="rounded-xl bg-[#F8FBFA] p-2.5 text-xs">
                      <p className="font-semibold text-[#172B3A]">Q: {msg.q}</p>
                      <p className={`mt-1 ${msg.emergency ? 'font-bold text-[#DC2626]' : 'text-[#4A5568]'}`}>{msg.a}</p>
                    </div>
                  ))}
                </div>
              </Section>
            </div>

            {/* Right Column: Authoritative Cost Estimation */}
            <div className="space-y-4 lg:col-span-4">
              <Card className="sticky top-24 space-y-4">
                <h3 className="text-sm font-bold text-[#172B3A]">{t('reports.costTitle')}</h3>
                {!cost || cost.items.length === 0 ? (
                  <p className="text-xs text-[#667780]">
                    No billable medicines, tests, or procedures were identified in this report.
                  </p>
                ) : (
                  <>
                    <div className="space-y-2 text-xs">
                      {cost.items.map((it, idx) => (
                        <div key={idx} className="rounded-xl bg-[#F8FBFA] p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-[#172B3A]">{it.itemName}</span>
                            <ProvenanceBadge status={it.verificationStatus} />
                          </div>
                          <p className="mt-1 text-[#0AA58F] font-bold">
                            {it.available && it.totalMin !== null && it.totalMax !== null
                              ? `${formatINR(it.totalMin)} – ${formatINR(it.totalMax)}`
                              : 'Price information currently unavailable.'}
                          </p>
                          {it.sourceName && (
                            <p className="text-[10px] text-[#89969D]">{it.sourceName}</p>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5 border-t border-[#E4EBED] pt-3 text-xs">
                      {cost.hasVerifiedPrices && cost.overallVerifiedMin !== null && (
                        <div className="flex justify-between font-bold text-[#1A7A50]">
                          <span>Verified Total</span>
                          <span>{formatINR(cost.overallVerifiedMin)} – {formatINR(cost.overallVerifiedMax)}</span>
                        </div>
                      )}
                      {cost.hasDemoPrices && cost.overallDemoMin !== null && (
                        <div className="flex justify-between font-bold text-[#9A6012]">
                          <span>Illustrative Demo Total</span>
                          <span>{formatINR(cost.overallDemoMin)} – {formatINR(cost.overallDemoMax)}</span>
                        </div>
                      )}
                    </div>
                  </>
                )}

                <Link to="/patient/cost-estimator" className="block">
                  <Button size="sm" variant="secondary" className="w-full">
                    Customize in Cost Estimator
                  </Button>
                </Link>
                <p className="text-[10px] leading-relaxed text-[#667780]">{cost?.disclaimer || analysis.disclaimer}</p>
              </Card>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-[#F2A34A]/35 bg-[#FEF4E4]/75 px-4 py-3 text-xs text-[#9A6012]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{analysis.disclaimer}</p>
          </div>
        </div>
      )}
    </PatientLayout>
  );
}

export function MyReportsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['medical-reports'],
    queryFn: () => apiRequest<{ items: MedicalReportSummary[] }>('/medical-reports'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/medical-reports/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['medical-reports'] }),
  });

  const items = query.data?.items ?? [];

  return (
    <PatientLayout>
      <PageHeader
        eyebrow={t('nav.reportSimplifier')}
        title={t('reports.myReportsTitle')}
        subtitle="View, reopen, or delete your privately stored medical report analyses."
        action={
          <Link to="/patient/report-simplifier">
            <Button size="sm">
              <Sparkles className="h-4 w-4" /> Simplify New Report
            </Button>
          </Link>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No medical reports yet"
          description="Upload a report in the AI Medical Report Simplifier to see its history here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((rep) => (
            <Card key={rep.id} hoverable className="flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#172B3A]">{rep.title}</h3>
                    <p className="text-xs text-[#667780]">{rep.reportType} • {rep.selectedLanguage.toUpperCase()}</p>
                  </div>
                  <Badge tone={rep.processingStatus === 'COMPLETED' ? 'success' : rep.processingStatus === 'FAILED' ? 'danger' : 'warning'}>
                    {rep.processingStatus}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-[#89969D]">
                  Uploaded: {new Date(rep.uploadedAt).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#E4EBED] pt-2.5">
                <Link to={`/patient/report-simplifier?id=${rep.id}`}>
                  <Button size="sm" variant="secondary">Open Report</Button>
                </Link>
                <Button size="sm" variant="ghost" onClick={() => deleteMutation.mutate(rep.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </PatientLayout>
  );
}
