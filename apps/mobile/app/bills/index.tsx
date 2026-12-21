import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import type { BillFindingSummary, BillItemSummary, BillSummary } from '@medonly/shared-types';
import { mobileApiRequest, mobileUploadBill } from '../../services/api';
import {
  AmbientBackdrop,
  MedButton,
  MedCard,
  MedInput,
  ScreenHeader,
  formatINR,
  mColors,
} from '../../components/ui';

export default function BillAnalyzerScreen() {
  const [bills, setBills] = useState<BillSummary[]>([]);
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<{
    bill: BillSummary;
    items: BillItemSummary[];
    findings: BillFindingSummary[];
  } | null>(null);
  const [itemDesc, setItemDesc] = useState('');
  const [itemTotal, setItemTotal] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const loadBills = async () => {
    try {
      const res = await mobileApiRequest<{ items: BillSummary[] }>('/bills');
      setBills(res.items);
    } catch {
      setBills([]);
    }
  };

  useEffect(() => {
    void loadBills();
  }, []);

  const openBill = async (id: string) => {
    try {
      const detail = await mobileApiRequest<{
        bill: BillSummary;
        items: BillItemSummary[];
        findings: BillFindingSummary[];
      }>(`/bills/${id}`);
      setSelected(detail);
    } catch (err) {
      Alert.alert('Unable to load bill', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      setUploading(true);
      const uploaded = await mobileUploadBill<BillSummary>({
        uri: asset.uri,
        name: asset.name || 'medical-bill.pdf',
        mimeType: asset.mimeType || 'application/pdf',
      });
      await loadBills();
      await openBill(uploaded.id);
    } catch (err) {
      Alert.alert('Upload failed', err instanceof Error ? err.message : 'Could not upload file.');
    } finally {
      setUploading(false);
    }
  };

  const handleTakePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Camera permission is required to capture a bill photo.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      setUploading(true);
      const uploaded = await mobileUploadBill<BillSummary>({
        uri: asset.uri,
        name: asset.fileName || `bill-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
      await loadBills();
      await openBill(uploaded.id);
    } catch (err) {
      Alert.alert('Upload failed', err instanceof Error ? err.message : 'Could not capture photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddItem = async () => {
    if (!selected || !itemDesc.trim()) return;
    const total = itemTotal ? Number(itemTotal) : null;
    try {
      await mobileApiRequest(`/bills/${selected.bill.id}/items`, {
        method: 'POST',
        body: JSON.stringify({
          originalDescription: itemDesc.trim(),
          quantity: 1,
          unitPrice: total,
          totalAmount: total,
        }),
      });
      setItemDesc('');
      setItemTotal('');
      await openBill(selected.bill.id);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not add item.');
    }
  };

  const handleAnalyze = async () => {
    if (!selected) return;
    setAnalyzing(true);
    try {
      await mobileApiRequest(`/bills/${selected.bill.id}/analyze`, { method: 'POST' });
      await openBill(selected.bill.id);
      await loadBills();
    } catch (err) {
      Alert.alert('Analysis failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await mobileApiRequest(`/bills/${id}`, { method: 'DELETE' });
      setSelected(null);
      await loadBills();
    } catch {
      Alert.alert('Delete failed', 'Could not delete bill.');
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Medical Bill Analyzer" />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        <View style={s.uploadCard}>
          <View style={s.uploadIcon}>
            {uploading ? (
              <ActivityIndicator color={mColors.emerald} />
            ) : (
              <Ionicons name="document-text" size={30} color={mColors.emerald} />
            )}
          </View>
          <Text style={s.uploadTitle}>Upload Medical Bill</Text>
          <Text style={s.uploadSub}>PDF, JPG or PNG (Max 10 MB)</Text>
          <MedButton
            title={uploading ? 'Uploading...' : 'Choose File'}
            onPress={() => void handlePickDocument()}
            disabled={uploading}
            style={{ marginTop: 14, width: '78%' }}
          />
        </View>

        <Text style={s.or}>OR</Text>

        <MedButton
          title="Take a Photo"
          variant="outline"
          icon="camera-outline"
          onPress={() => void handleTakePhoto()}
          disabled={uploading}
        />

        <MedCard style={{ marginTop: 18 }}>
          <Text style={s.howTitle}>How it works?</Text>
          {[
            { n: '1', text: 'Upload or photograph your hospital bill privately.' },
            { n: '2', text: 'Add or verify items and run deterministic math checks.' },
            { n: '3', text: 'Review possible duplicate entries and discrepancies.' },
          ].map((step) => (
            <View key={step.n} style={s.stepRow}>
              <View style={s.stepNum}>
                <Text style={s.stepNumText}>{step.n}</Text>
              </View>
              <Text style={s.stepText}>{step.text}</Text>
            </View>
          ))}
        </MedCard>

        <Text style={s.histTitle}>Your Bills ({bills.length})</Text>
        {bills.length === 0 ? (
          <MedCard>
            <Text style={{ fontSize: 13, color: mColors.secondary }}>
              No uploaded bills yet. Tap Choose File or Take a Photo to start.
            </Text>
          </MedCard>
        ) : (
          bills.map((b) => (
            <TouchableOpacity key={b.id} activeOpacity={0.85} onPress={() => void openBill(b.id)}>
              <MedCard>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '700', color: mColors.ink }}>
                      {b.hospitalName || b.originalFileName}
                    </Text>
                    <Text style={{ fontSize: 12, color: mColors.secondary, marginTop: 2 }}>
                      {b.processingStatus.replace(/_/g, ' ')}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: mColors.emerald }}>
                    {formatINR(b.printedTotal)}
                  </Text>
                </View>
              </MedCard>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Bill Detail & Live Analyzer Modal */}
      <Modal visible={Boolean(selected)} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={s.modalTitle} numberOfLines={1}>
                {selected?.bill.originalFileName}
              </Text>
              <TouchableOpacity onPress={() => setSelected(null)}>
                <Ionicons name="close" size={24} color={mColors.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {selected?.bill.arithmeticValidation && (
                <View style={s.checkBox}>
                  <Text style={s.checkTitle}>
                    Arithmetic: {selected.bill.arithmeticValidation.status}
                  </Text>
                  <Text style={s.checkSub}>
                    {selected.bill.arithmeticValidation.explanation}
                  </Text>
                </View>
              )}

              <Text style={s.subHead}>Add Line Item</Text>
              <MedInput placeholder="e.g., CBC Blood Test" value={itemDesc} onChangeText={setItemDesc} />
              <MedInput placeholder="Amount (₹)" value={itemTotal} onChangeText={setItemTotal} keyboardType="numeric" />
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <MedButton title="Add Item" variant="secondary" onPress={() => void handleAddItem()} style={{ flex: 1 }} />
                <MedButton title="Run Analysis" onPress={() => void handleAnalyze()} loading={analyzing} style={{ flex: 1 }} />
              </View>

              <Text style={s.subHead}>Items ({selected?.items.length ?? 0})</Text>
              {(selected?.items ?? []).map((item) => (
                <View key={item.id} style={s.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: mColors.ink }}>{item.originalDescription}</Text>
                    <Text style={{ fontSize: 11, color: mColors.secondary }}>{item.category}</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: mColors.ink }}>{formatINR(item.totalAmount)}</Text>
                </View>
              ))}

              <Text style={[s.subHead, { marginTop: 14 }]}>Findings ({selected?.findings.length ?? 0})</Text>
              {(selected?.findings ?? []).map((f) => (
                <View key={f.id} style={s.findBox}>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: mColors.amber }}>{f.description}</Text>
                  <Text style={{ fontSize: 11.5, color: mColors.secondary, marginTop: 2 }}>{f.reason}</Text>
                </View>
              ))}

              {selected && (
                <MedButton
                  title="Delete Bill"
                  variant="danger"
                  onPress={() => void handleDelete(selected.bill.id)}
                  style={{ marginTop: 16 }}
                />
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 32 },
  uploadCard: {
    borderWidth: 1.8,
    borderStyle: 'dashed',
    borderColor: '#98D5C4',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  uploadIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: mColors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  uploadTitle: { fontSize: 17, fontWeight: '800', color: mColors.ink },
  uploadSub: { fontSize: 12.5, color: mColors.secondary, marginTop: 3 },
  or: { textAlign: 'center', fontSize: 12, fontWeight: '700', color: mColors.muted, marginVertical: 12 },
  howTitle: { fontSize: 15, fontWeight: '800', color: mColors.ink, marginBottom: 12 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 11 },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: mColors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: 12, fontWeight: '800', color: mColors.emerald },
  stepText: { flex: 1, fontSize: 13.5, color: mColors.secondary, lineHeight: 19 },
  histTitle: { fontSize: 15, fontWeight: '800', color: mColors.ink, marginTop: 10, marginBottom: 10 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(18,38,46,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
  },
  modalTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: mColors.ink, marginRight: 8 },
  subHead: { fontSize: 13, fontWeight: '800', color: mColors.ink, marginBottom: 8 },
  checkBox: { backgroundColor: mColors.tealLight, borderRadius: 14, padding: 12, marginBottom: 12 },
  checkTitle: { fontSize: 13, fontWeight: '800', color: mColors.emeraldDark },
  checkSub: { fontSize: 12, color: mColors.secondary, marginTop: 2 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: mColors.border,
  },
  findBox: { backgroundColor: mColors.amberBg, borderRadius: 12, padding: 10, marginBottom: 8 },
});
