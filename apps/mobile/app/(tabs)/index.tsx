import { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@medonly/design-tokens';
import { useMobileAuth } from '../../context/AuthContext';
import { EcgBars } from '../../components/ui';

export default function HomeTab() {
  const { user } = useMobileAuth();
  const router = useRouter();
  const [prompt, setPrompt] = useState('');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.profileRow}>
            <Image
              source={require('../../assets/images/user-avatar.jpg')}
              style={styles.avatar}
            />
            <View>
              <Text style={styles.greeting}>Good Morning,</Text>
              <Text style={styles.name}>{user?.fullName || 'Olivia Reed'}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.bellBtn} activeOpacity={0.8}>
            <Text style={styles.bellIcon}>🔔</Text>
          </TouchableOpacity>
        </View>

        {/* Search / Ask AI Pill */}
        <View style={styles.searchPill}>
          <Text style={styles.sparkle}>✦</Text>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Ask anything about your health"
            placeholderTextColor={colors.secondaryText}
            onSubmitEditing={() => router.push('/(tabs)/assistant')}
            style={styles.searchInput}
          />
          <TouchableOpacity
            style={styles.micBtn}
            onPress={() => router.push('/(tabs)/assistant')}
            activeOpacity={0.85}
          >
            <Text style={styles.micIcon}>◉</Text>
          </TouchableOpacity>
        </View>

        {/* Today's Overview */}
        <Text style={styles.sectionTitle}>Today&apos;s Overview</Text>
        <View style={styles.overviewGrid}>
          {/* Heart Rate Card */}
          <View style={styles.heartCard}>
            <View style={styles.cardHead}>
              <View style={styles.heartBadge}>
                <Text style={styles.heartGlyph}>♥</Text>
              </View>
              <View>
                <Text style={styles.cardTitle}>Heart rate</Text>
                <Text style={styles.cardSub}>Normal</Text>
              </View>
            </View>
            <View style={styles.heartBody}>
              <View style={styles.ecgBox}>
                <EcgBars />
              </View>
              <View style={styles.bpmPill}>
                <Text style={styles.bpmValue}>76</Text>
                <Text style={styles.bpmUnit}>bpm</Text>
              </View>
            </View>
          </View>

          {/* Sleep Quality Card */}
          <View style={styles.sleepCard}>
            <View style={styles.cardHead}>
              <View style={styles.moonBadge}>
                <Text style={styles.moonGlyph}>☾</Text>
              </View>
              <View>
                <Text style={styles.cardTitle}>Sleep Quality</Text>
                <Text style={styles.cardSub}>Good</Text>
              </View>
            </View>
            <Text style={styles.sleepValue}>7h 24m</Text>
          </View>
        </View>

        {/* Medications Reminder Banner */}
        <TouchableOpacity
          style={styles.medsCard}
          activeOpacity={0.9}
          onPress={() => router.push('/(tabs)/care')}
        >
          <Image
            source={require('../../assets/images/med-pills.jpg')}
            style={styles.medsBg}
            resizeMode="cover"
          />
          <View style={styles.medsContent}>
            <View style={styles.medsHead}>
              <View style={styles.pillBadge}>
                <Text style={styles.pillGlyph}>💊</Text>
              </View>
              <Text style={styles.medsTitle}>Medications Reminder</Text>
            </View>
            <Text style={styles.medsSub}>Paracetamol – 10:00 AM</Text>
          </View>
        </TouchableOpacity>

        {/* Upcoming Appointment */}
        <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Upcoming Appointment</Text>
        <View style={styles.apptCard}>
          <View style={styles.apptLeft}>
            <View>
              <Text style={styles.apptSpec}>Cardiology</Text>
              <Text style={styles.apptName}>Dr. Sarah Lee</Text>
              <Text style={styles.apptTime}>◷ Tomorrow, 4:30 PM</Text>
            </View>
            <View style={styles.videoPill}>
              <Text style={styles.videoPillText}>Video Consultation</Text>
            </View>
          </View>
          <View style={styles.apptRight}>
            <Image
              source={require('../../assets/images/doctor-cardiology.jpg')}
              style={styles.doctorImg}
              resizeMode="contain"
            />
            <TouchableOpacity
              style={styles.arrowBtn}
              onPress={() => router.push('/(tabs)/discover')}
              activeOpacity={0.85}
            >
              <Text style={styles.arrowBtnText}>↗</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#EFF3EE' },
  container: { padding: 18, paddingBottom: 110 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: colors.white,
  },
  greeting: { fontSize: 17, fontWeight: '700', color: colors.mainText },
  name: { fontSize: 13, color: colors.secondaryText, marginTop: 1 },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  bellIcon: { fontSize: 16 },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    marginBottom: 22,
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  sparkle: { fontSize: 16, color: colors.primaryTeal, marginRight: 10 },
  searchInput: { flex: 1, fontSize: 14, color: colors.mainText, paddingVertical: 8 },
  micBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micIcon: { color: colors.white, fontSize: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.mainText, marginBottom: 12 },
  overviewGrid: { flexDirection: 'row', gap: 12 },
  heartCard: {
    flex: 1.15,
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 14,
    justifyContent: 'space-between',
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heartBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.heartBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartGlyph: { color: colors.heartRed, fontSize: 15 },
  moonBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moonGlyph: { color: colors.primaryTeal, fontSize: 16 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: colors.mainText },
  cardSub: { fontSize: 11, color: colors.secondaryText },
  heartBody: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 14 },
  ecgBox: {
    flex: 1,
    backgroundColor: '#EFF3EE',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  bpmPill: {
    width: 48,
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.primaryTeal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bpmValue: { fontSize: 17, fontWeight: '700', color: colors.white, lineHeight: 20 },
  bpmUnit: { fontSize: 10, color: 'rgba(255,255,255,0.85)' },
  sleepCard: {
    flex: 0.85,
    backgroundColor: '#D6E3D2',
    borderRadius: 24,
    padding: 14,
    justifyContent: 'space-between',
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  sleepValue: { fontSize: 25, fontWeight: '700', color: colors.mainText, marginTop: 22 },
  medsCard: {
    marginTop: 12,
    borderRadius: 24,
    backgroundColor: colors.slatePillBg,
    overflow: 'hidden',
    minHeight: 88,
    justifyContent: 'center',
  },
  medsBg: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '75%', opacity: 0.9 },
  medsContent: { padding: 16 },
  medsHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pillBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillGlyph: { fontSize: 14 },
  medsTitle: { fontSize: 14, fontWeight: '700', color: colors.mainText },
  medsSub: { fontSize: 12, fontWeight: '600', color: '#3C4B5A', marginTop: 8 },
  apptCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderRadius: 26,
    padding: 16,
    overflow: 'hidden',
    minHeight: 196,
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 4,
  },
  apptLeft: { flex: 1, justifyContent: 'space-between', paddingRight: 8 },
  apptSpec: { fontSize: 12, color: colors.secondaryText, fontWeight: '600' },
  apptName: { fontSize: 20, fontWeight: '700', color: colors.mainText, marginTop: 2 },
  apptTime: { fontSize: 12, fontWeight: '600', color: '#3D4840', marginTop: 8 },
  videoPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EFF3EE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  videoPillText: { fontSize: 11, fontWeight: '600', color: '#3D4840' },
  apptRight: { width: 132, alignItems: 'flex-end', justifyContent: 'flex-end' },
  doctorImg: { width: 132, height: 170, position: 'absolute', bottom: -16, right: -8 },
  arrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBtnText: { color: colors.white, fontSize: 18, fontWeight: '700' },
});
