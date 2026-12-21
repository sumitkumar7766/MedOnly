import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import type { MedicalReportSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { AmbientBackdrop, ProvenancePill, ScreenHeader, formatINR, mColors } from '../../components/ui';

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'mr', label: 'मराठी' },
  { code: 'ta', label: 'தமிழ்' },
];

interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
}

export default function MobileReportSimplifierScreen() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [title, setTitle] = useState('');
  const [lang, setLang] = useState('en');
  const [city, setCity] = useState('Bhopal');
  const [reportText, setReportText] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeReport, setActiveReport] = useState<MedicalReportSummary | null>(null);
  const [history, setHistory] = useState<MedicalReportSummary[]>([]);
  const [followUp, setFollowUp] = useState('');
  const [followUps, setFollowUps] = useState<Array<{ q: string; a: string }>>([]);

  const loadHistory = async () => {
    try {
      const res = await mobileApiRequest<{ items: MedicalReportSummary[] }>('/medical-reports');
      setHistory(res.items);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const pickPdf = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (!res.canceled) {
      const added = res.assets.map((a) => ({
        uri: a.uri,
        name: a.name || 'report.pdf',
        mimeType: a.mimeType || 'application/pdf',
      }));
      setFiles((prev) => [...prev, ...added].slice(0, 10));
      if (!title && added[0]) setTitle(added[0].name.replace(/\.[^.]+$/, ''));
    }
  };

  const captureCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Camera permission is required to photograph a report.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setFiles((prev) => [
        ...prev,
        { uri: a.uri, name: `report-${Date.now()}.jpg`, mimeType: 'image/jpeg' },
      ]);
    }
  };

  const pickGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
    });
    if (!res.canceled) {
      const added = res.assets.map((a, i) => ({
        uri: a.uri,
        name: a.fileName || `report-page-${i + 1}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
      }));
      setFiles((prev) => [...prev, ...added].slice(0, 10));
    }
  };

  const simplify = async () => {
    if (files.length === 0 && !reportText.trim()) {
      Alert.alert('Add report', 'Upload a PDF/image or paste report text first.');
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      files.forEach((f) => {
        fd.append('files', { uri: f.uri, name: f.name, type: f.mimeType } as unknown as Blob);
      });
      fd.append('title', title.trim() || 'Medical Report');
      fd.append('selectedLanguage', lang);
      if (reportText.trim()) fd.append('reportText', reportText.trim());

      const upJson = await mobileApiRequest<{ report: MedicalReportSummary }>(
        '/medical-reports/upload',
        {
          method: 'POST',
          body: fd,
        },
      );
      if (!upJson.report) {
        throw new Error('Upload failed.');
      }

      const rep = upJson.report;
      setActiveReport(rep);

      if (!rep.extractedTextAvailable && !reportText.trim()) {
        Alert.alert(
          'OCR unavailable',
          rep.errorMessage || 'Paste the text from your report below to simplify it safely.',
        );
        return;
      }

      const analyzed = await mobileApiRequest<{ report: MedicalReportSummary }>(
        `/medical-reports/${rep.id}/analyze`,
        {
          method: 'POST',
          body: JSON.stringify({
            reportText: reportText.trim() || undefined,
            selectedLanguage: lang,
            city: city.trim() || 'Bhopal',
          }),
        },
      );
      setActiveReport(analyzed.report);
      void loadHistory();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not simplify report.');
    } finally {
      setLoading(false);
    }
  };

  const askFollowUp = async () => {
    if (!activeReport || !followUp.trim()) return;
    try {
      const res = await mobileApiRequest<{ answer: string }>(
        `/medical-reports/${activeReport.id}/questions`,
        {
          method: 'POST',
          body: JSON.stringify({ question: followUp.trim() }),
        },
      );
      setFollowUps((prev) => [...prev, { q: followUp.trim(), a: res.answer }]);
      setFollowUp('');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not answer question.');
    }
  };

  const deleteReport = async (id: string) => {
    try {
      await mobileApiRequest(`/medical-reports/${id}`, { method: 'DELETE' });
      if (activeReport?.id === id) setActiveReport(null);
      setHistory((prev) => prev.filter((r) => r.id !== id));
    } catch {
      Alert.alert('Delete failed', 'Could not delete report.');
    }
  };

  const analysis = activeReport?.structuredAnalysis;
  const cost = activeReport?.costEstimate;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Report Simplifier" />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        <View style={s.privacy}>
          <Ionicons name="shield-checkmark-outline" size={16} color="#087B70" />
          <Text style={s.privacyText}>
            Private storage • Owner-only access • Educational explanation, not a diagnosis.
          </Text>
        </View>

        <View style={s.card}>
          <Text style={s.heading}>Upload or Paste Medical Report</Text>
          <View style={s.pickRow}>
            <TouchableOpacity style={s.pickBtn} onPress={() => void captureCamera()}>
              <Ionicons name="camera-outline" size={18} color={mColors.emerald} />
              <Text style={s.pickLabel}>Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.pickBtn} onPress={() => void pickGallery()}>
              <Ionicons name="images-outline" size={18} color={mColors.emerald} />
              <Text style={s.pickLabel}>Gallery</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.pickBtn} onPress={() => void pickPdf()}>
              <Ionicons name="document-outline" size={18} color={mColors.emerald} />
              <Text style={s.pickLabel}>PDF / File</Text>
            </TouchableOpacity>
          </View>

          {files.length > 0 && (
            <View style={{ gap: 6, marginTop: 8 }}>
              {files.map((f, idx) => (
                <View key={`${f.name}-${idx}`} style={s.fileChip}>
                  <Text style={s.fileName} numberOfLines={1}>{f.name}</Text>
                  <TouchableOpacity onPress={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}>
                    <Ionicons name="close-circle" size={18} color={mColors.danger} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Report title (optional)"
            placeholderTextColor={mColors.muted}
            style={s.input}
          />
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="City for cost estimate (e.g., Bhopal)"
            placeholderTextColor={mColors.muted}
            style={s.input}
          />

          <Text style={s.subLabel}>Explanation Language</Text>
          <View style={s.langRow}>
            {LANGS.map((l) => (
              <TouchableOpacity
                key={l.code}
                style={[s.chip, lang === l.code && s.chipActive]}
                onPress={() => setLang(l.code)}
              >
                <Text style={[s.chipText, lang === l.code && { color: '#FFF' }]}>{l.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            value={reportText}
            onChangeText={setReportText}
            placeholder="Paste report text (recommended when OCR is unavailable)..."
            placeholderTextColor={mColors.muted}
            multiline
            numberOfLines={4}
            style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]}
          />

          <TouchableOpacity style={s.cta} onPress={() => void simplify()} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={s.ctaText}>Simplify My Report</Text>
            )}
          </TouchableOpacity>
        </View>

        {analysis && (
          <View style={{ gap: 10 }}>
            {analysis.emergencyDetected && analysis.emergencyNotice && (
              <View style={s.emergBox}>
                <Text style={s.emergTitle}>Urgent Warning — Call 112 / 108</Text>
                <Text style={s.emergBody}>{analysis.emergencyNotice}</Text>
              </View>
            )}

            <View style={s.card}>
              <Text style={s.heading}>{analysis.reportOverview.reportTitle}</Text>
              <Text style={s.meta}>{analysis.reportOverview.reportCategory}</Text>
              <Text style={s.body}>{analysis.reportOverview.summary}</Text>
              <Text style={s.voiceNote}>
                Voice playback uses text fallback in this preview APK (native expo-speech not bundled).
              </Text>
            </View>

            {analysis.testResults.length > 0 && (
              <View style={s.card}>
                <Text style={s.heading}>Test Results ({analysis.testResults.length})</Text>
                {analysis.testResults.map((r, i) => (
                  <View key={i} style={s.rowBox}>
                    <Text style={s.rowTitle}>
                      {r.testName}:{' '}
                      <Text style={{ color: r.outsideReferenceRange ? '#B7791F' : mColors.ink }}>
                        {r.value} {r.unit || ''}
                      </Text>
                    </Text>
                    {r.referenceRange && <Text style={s.meta}>Ref: {r.referenceRange}</Text>}
                    <Text style={s.body}>{r.simpleExplanation}</Text>
                  </View>
                ))}
              </View>
            )}

            {cost && cost.items.length > 0 && (
              <View style={s.card}>
                <Text style={s.heading}>Estimated Healthcare Costs</Text>
                {cost.items.map((it, i) => (
                  <View key={i} style={s.rowBox}>
                    <Text style={s.rowTitle}>{it.itemName}</Text>
                    <Text style={s.price}>
                      {it.available && it.totalMin !== null && it.totalMax !== null
                        ? `${formatINR(it.totalMin)} – ${formatINR(it.totalMax)}`
                        : 'Price unavailable'}
                    </Text>
                    <ProvenancePill status={it.verificationStatus} />
                  </View>
                ))}
              </View>
            )}

            <View style={s.card}>
              <Text style={s.heading}>Ask About This Report</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TextInput
                  value={followUp}
                  onChangeText={setFollowUp}
                  placeholder="Ask a follow-up question..."
                  placeholderTextColor={mColors.muted}
                  style={[s.input, { flex: 1, marginTop: 0 }]}
                />
                <TouchableOpacity style={s.sendBtn} onPress={() => void askFollowUp()}>
                  <Ionicons name="send" size={16} color="#FFF" />
                </TouchableOpacity>
              </View>
              {followUps.map((f, i) => (
                <View key={i} style={s.rowBox}>
                  <Text style={s.rowTitle}>Q: {f.q}</Text>
                  <Text style={s.body}>{f.a}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={s.card}>
          <Text style={s.heading}>My Medical Reports ({history.length})</Text>
          {history.length === 0 ? (
            <Text style={s.meta}>No reports uploaded yet.</Text>
          ) : (
            history.map((rep) => (
              <View key={rep.id} style={s.histRow}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => setActiveReport(rep)}>
                  <Text style={s.rowTitle} numberOfLines={1}>{rep.title}</Text>
                  <Text style={s.meta}>
                    {rep.reportType} • {rep.processingStatus} • {rep.selectedLanguage.toUpperCase()}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => void deleteReport(rep.id)}>
                  <Ionicons name="trash-outline" size={18} color={mColors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { padding: 16, paddingBottom: 60, gap: 12 },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFFAF6',
    borderRadius: 12,
    padding: 10,
  },
  privacyText: { flex: 1, fontSize: 11.5, color: '#087B70', fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 14,
  },
  heading: { fontSize: 15, fontWeight: '800', color: mColors.ink },
  subLabel: { fontSize: 12, fontWeight: '700', color: mColors.secondary, marginTop: 10 },
  meta: { fontSize: 11.5, color: mColors.secondary, marginTop: 2 },
  body: { fontSize: 12.5, color: mColors.ink, marginTop: 4, lineHeight: 18 },
  pickRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  pickBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: mColors.tealLight,
    borderRadius: 14,
    paddingVertical: 12,
  },
  pickLabel: { fontSize: 12, fontWeight: '700', color: mColors.emerald },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FBFA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  fileName: { flex: 1, fontSize: 12, color: mColors.ink, paddingRight: 8 },
  input: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: mColors.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: mColors.ink,
  },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipActive: { backgroundColor: mColors.emerald, borderColor: mColors.emerald },
  chipText: { fontSize: 11.5, fontWeight: '600', color: mColors.ink },
  cta: {
    marginTop: 12,
    backgroundColor: mColors.emerald,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  emergBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  emergTitle: { fontSize: 13, fontWeight: '800', color: '#991B1B' },
  emergBody: { fontSize: 12, color: '#991B1B', marginTop: 4 },
  voiceNote: { fontSize: 11, color: '#9A6012', marginTop: 8, fontStyle: 'italic' },
  rowBox: {
    marginTop: 8,
    backgroundColor: '#F8FBFA',
    borderRadius: 12,
    padding: 10,
  },
  rowTitle: { fontSize: 13, fontWeight: '700', color: mColors.ink },
  price: { fontSize: 13, fontWeight: '800', color: mColors.emerald, marginVertical: 3 },
  sendBtn: {
    backgroundColor: mColors.emerald,
    borderRadius: 12,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: mColors.border,
  },
});
