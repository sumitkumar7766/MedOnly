import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@medonly/design-tokens';
import type { HospitalSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { MedButton, MedCard, MedInput } from '../../components/ui';

const DAYS = [
  { d: 'Mon', n: 13 },
  { d: 'Tue', n: 14 },
  { d: 'Wed', n: 15 },
  { d: 'Thu', n: 16 },
  { d: 'Fri', n: 17 },
  { d: 'Sat', n: 18 },
  { d: 'Sun', n: 19 },
];

const SLOTS = ['09:30 AM', '11:00 AM', '01:30 PM', '03:00 PM', '04:30 PM', '06:00 PM'];

export default function DiscoverTab() {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState(15);
  const [mode, setMode] = useState<'in_person' | 'video'>('in_person');
  const [slot, setSlot] = useState('11:00 AM');
  const [fav, setFav] = useState(false);

  const [city, setCity] = useState('');
  const [hospitals, setHospitals] = useState<HospitalSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const qs = city.trim() ? `?city=${encodeURIComponent(city.trim())}` : '';
      const data = await mobileApiRequest<{ items: HospitalSummary[] }>(`/hospitals${qs}`);
      setHospitals(data.items);
    } catch {
      // keep silent when offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleBook = () => {
    Alert.alert(
      'Appointment Preview',
      `Dr. Jonathan Miller • April ${selectedDay}, 2026 at ${slot} (${mode === 'in_person' ? 'In-Person' : 'Video Visit'}).`,
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Featured Doctor Booking Card matching Screen 3 */}
        <View style={styles.heroWrap}>
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.circleBtn} onPress={() => router.push('/(tabs)')}>
              <Text style={styles.circleIcon}>←</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.circleBtn} onPress={() => setFav((v) => !v)}>
              <Text style={[styles.circleIcon, fav && { color: colors.heartRed }]}>
                {fav ? '♥' : '♡'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroSplit}>
            <View style={styles.heroLeft}>
              <Text style={styles.spec}>Dermatology</Text>
              <Text style={styles.docName}>Dr. Jonathan{'\n'}Miller</Text>
              <Text style={styles.fee}>
                <Text style={styles.feeStrong}>$110 </Text>/session
              </Text>
              <View style={styles.ratingPill}>
                <Text style={styles.ratingText}>4.7 ★</Text>
              </View>
              <View style={styles.expCard}>
                <Text style={styles.expIcon}>⛨</Text>
                <Text style={styles.expValue}>10+ yrs</Text>
                <Text style={styles.expLabel}>Experience</Text>
              </View>
            </View>
            <Image
              source={require('../../assets/images/doctor-dermatology.jpg')}
              style={styles.heroImg}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Calendar Strip */}
        <View style={styles.calendarWrap}>
          <View style={styles.calHeader}>
            <Text style={styles.month}>April 2026</Text>
            <Text style={styles.chevrons}>‹   ›</Text>
          </View>
          <View style={styles.daysRow}>
            {DAYS.map((item) => {
              const active = selectedDay === item.n;
              return (
                <TouchableOpacity
                  key={item.n}
                  style={[styles.dayPill, active && styles.dayPillActive]}
                  onPress={() => setSelectedDay(item.n)}
                >
                  <Text style={styles.dayLabel}>{item.d}</Text>
                  <View style={[styles.dateCircle, active && styles.dateCircleActive]}>
                    <Text style={styles.dateNum}>{item.n}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Consultation Type + Slots + Book CTA */}
        <View style={styles.sheetBody}>
          <Text style={styles.sheetTitle}>Consultation Type</Text>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggleBtn, mode === 'in_person' && styles.toggleBtnActive]}
              onPress={() => setMode('in_person')}
            >
              <Text style={[styles.toggleText, mode === 'in_person' && styles.toggleTextActive]}>
                In-Person
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, mode === 'video' && styles.toggleBtnActive]}
              onPress={() => setMode('video')}
            >
              <Text style={[styles.toggleText, mode === 'video' && styles.toggleTextActive]}>
                Video Visit
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.sheetTitle, { marginTop: 18 }]}>Time Slots</Text>
          <View style={styles.slotGrid}>
            {SLOTS.map((s) => {
              const active = slot === s;
              return (
                <TouchableOpacity
                  key={s}
                  style={[styles.slotChip, active && styles.slotChipActive]}
                  onPress={() => setSlot(s)}
                >
                  <Text style={[styles.slotText, active && styles.slotTextActive]}>{s}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={styles.bookBtn} onPress={handleBook} activeOpacity={0.88}>
            <Text style={styles.bookBtnText}>Book Appointment</Text>
          </TouchableOpacity>
        </View>

        {/* Live Hospital Directory */}
        <View style={styles.directory}>
          <Text style={styles.dirTitle}>Search Hospitals</Text>
          <MedCard>
            <MedInput label="Filter by City" value={city} onChangeText={setCity} placeholder="e.g., Indore" />
            <MedButton title="Search Hospitals" onPress={() => void load()} loading={loading} />
          </MedCard>
          {hospitals.map((h) => (
            <MedCard key={h.id}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.mainText }}>{h.name}</Text>
              <Text style={{ fontSize: 12, color: colors.secondaryText, marginTop: 2 }}>
                {h.city}, {h.state} • {h.provenance?.verificationStatus}
              </Text>
              <Text style={{ fontSize: 12, color: colors.primaryTealDark, marginTop: 6, fontWeight: '600' }}>
                {h.specialties.slice(0, 3).join(', ')}
              </Text>
            </MedCard>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#EFF3EE' },
  container: { paddingBottom: 112 },
  heroWrap: { paddingHorizontal: 18, paddingTop: 10 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  circleIcon: { fontSize: 18, color: colors.mainText },
  heroSplit: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  heroLeft: { flex: 1, paddingBottom: 18, zIndex: 2 },
  spec: { fontSize: 12, color: colors.secondaryText, fontWeight: '600' },
  docName: { fontSize: 24, fontWeight: '700', color: colors.mainText, lineHeight: 28, marginTop: 2 },
  fee: { fontSize: 13, color: colors.secondaryText, marginTop: 10 },
  feeStrong: { fontSize: 16, fontWeight: '700', color: colors.mainText },
  ratingPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.sageSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 8,
  },
  ratingText: { fontSize: 12, fontWeight: '700', color: colors.mainText },
  expCard: {
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 20,
    padding: 12,
    width: 122,
  },
  expIcon: { fontSize: 16, color: colors.secondaryText },
  expValue: { fontSize: 16, fontWeight: '700', color: colors.mainText, marginTop: 6 },
  expLabel: { fontSize: 11, color: colors.secondaryText },
  heroImg: { width: 175, height: 245, marginRight: -10 },
  calendarWrap: {
    backgroundColor: '#E5EDE3',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  month: { fontSize: 14, fontWeight: '700', color: colors.mainText },
  chevrons: { fontSize: 18, color: colors.mainText, fontWeight: '600' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayPill: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 999, gap: 6 },
  dayPillActive: { backgroundColor: '#C4D6BF' },
  dayLabel: { fontSize: 10, fontWeight: '600', color: colors.secondaryText },
  dateCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleActive: { backgroundColor: colors.white },
  dateNum: { fontSize: 12, fontWeight: '700', color: colors.mainText },
  sheetBody: { backgroundColor: colors.white, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 22 },
  sheetTitle: { fontSize: 15, fontWeight: '700', color: colors.mainText },
  toggleRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  toggleBtn: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5EBE4',
    backgroundColor: '#F5F7F4',
    paddingVertical: 12,
    alignItems: 'center',
  },
  toggleBtnActive: { borderColor: colors.secondaryTeal, backgroundColor: colors.sageSoft },
  toggleText: { fontSize: 13, fontWeight: '600', color: colors.secondaryText },
  toggleTextActive: { color: colors.mainText },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  slotChip: {
    width: '31.5%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E9E0',
    backgroundColor: '#F4F7F3',
    paddingVertical: 9,
    alignItems: 'center',
  },
  slotChipActive: { backgroundColor: colors.primaryTeal, borderColor: colors.primaryTeal },
  slotText: { fontSize: 11.5, fontWeight: '600', color: colors.mainText },
  slotTextActive: { color: colors.white },
  bookBtn: {
    marginTop: 20,
    backgroundColor: colors.obsidian,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
  },
  bookBtnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  directory: { padding: 18 },
  dirTitle: { fontSize: 16, fontWeight: '700', color: colors.mainText, marginBottom: 10 },
});
