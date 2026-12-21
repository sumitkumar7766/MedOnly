import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { BillSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { AmbientBackdrop, MedButton, MedCard, ScreenHeader, formatINR, mColors } from '../../components/ui';

export default function BillAnalyzerScreen() {
  const [bills, setBills] = useState<BillSummary[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await mobileApiRequest<{ items: BillSummary[] }>('/bills');
        setBills(res.items);
      } catch {
        setBills([]);
      }
    })();
  }, []);

  const promptUploadInfo = () => {
    Alert.alert(
      'Upload from Web or Install Picker',
      'Direct file/camera upload uses expo-document-picker / expo-image-picker. You can upload bills right now on the MedOnly Web Bill Analyzer and review results here.',
    );
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Medical Bill Analyzer" />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        {/* Dashed Upload Card matching reference */}
        <View style={s.uploadCard}>
          <View style={s.uploadIcon}>
            <Ionicons name="document-text" size={30} color={mColors.emerald} />
          </View>
          <Text style={s.uploadTitle}>Upload Medical Bill</Text>
          <Text style={s.uploadSub}>PDF, JPG or PNG (Max 10 MB)</Text>
          <MedButton title="Choose File" onPress={promptUploadInfo} style={{ marginTop: 14, width: '78%' }} />
        </View>

        <Text style={s.or}>OR</Text>

        <MedButton
          title="Take a Photo"
          variant="outline"
          icon="camera-outline"
          onPress={promptUploadInfo}
        />

        {/* How it works card matching reference */}
        <MedCard style={{ marginTop: 18 }}>
          <Text style={s.howTitle}>How it works?</Text>
          {[
            { n: '1', text: 'Upload your hospital bill securely.' },
            { n: '2', text: 'We extract and check arithmetic & possible duplicates.' },
            { n: '3', text: 'Review a clear report of items needing verification.' },
          ].map((step) => (
            <View key={step.n} style={s.stepRow}>
              <View style={s.stepNum}>
                <Text style={s.stepNumText}>{step.n}</Text>
              </View>
              <Text style={s.stepText}>{step.text}</Text>
            </View>
          ))}
        </MedCard>

        {/* Uploaded Bills History */}
        <Text style={s.histTitle}>Your Bills ({bills.length})</Text>
        {bills.length === 0 ? (
          <MedCard>
            <Text style={{ fontSize: 13, color: mColors.secondary }}>
              No uploaded bills yet. Automated OCR runs once an OCR provider is configured on the server.
            </Text>
          </MedCard>
        ) : (
          bills.map((b) => (
            <MedCard key={b.id}>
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
          ))
        )}
      </ScrollView>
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
    backgroundColor: 'rgba(255,255,255,0.88)',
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
});
