import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@medonly/design-tokens';
import { MedCard } from '../../components/ui';

export default function CareTab() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.pageBackground }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: colors.mainText, marginBottom: 4 }}>
          My Care &amp; Costs
        </Text>
        <Text style={{ fontSize: 13, color: colors.secondaryText, marginBottom: 18 }}>
          Transparent healthcare tools synced with your MedOnly account.
        </Text>
        {[
          { badge: 'Cost', title: 'Treatment Cost Estimator', desc: 'Uses the shared Express /api/v1/cost-estimator/estimate engine.' },
          { badge: 'Budget', title: 'Healthcare Budget Planner', desc: 'Synced privately via /api/v1/budgets.' },
          { badge: 'Bills', title: 'Medical Bill Analyzer', desc: 'Upload, verify totals, and flag potential duplicates via /api/v1/bills.' },
          { badge: 'Meds', title: 'Medicine Cost Optimizer', desc: 'Strict equivalence comparison via /api/v1/medicines/compare.' },
        ].map((item) => (
          <MedCard key={item.title}>
            <View style={{ alignSelf: 'flex-start', backgroundColor: colors.sageSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primaryTealDark }}>{item.badge}</Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.mainText }}>{item.title}</Text>
            <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 4, lineHeight: 19 }}>{item.desc}</Text>
          </MedCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
