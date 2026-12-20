import { ScrollView, Text } from 'react-native';
import { colors } from '@medonly/design-tokens';
import { MedCard } from '../../components/ui';

export default function CareTab() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBackground }} contentContainerStyle={{ padding: 16 }}>
      {[
        { title: 'Treatment Cost Estimator', desc: 'Uses the shared Express /api/v1/cost-estimator/estimate engine.' },
        { title: 'Healthcare Budget Planner', desc: 'Synced privately via /api/v1/budgets.' },
        { title: 'Medical Bill Analyzer', desc: 'Upload, verify totals, and flag potential duplicates via /api/v1/bills.' },
        { title: 'Medicine Cost Optimizer', desc: 'Strict equivalence comparison via /api/v1/medicines/compare.' },
      ].map((item) => (
        <MedCard key={item.title}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.mainText }}>{item.title}</Text>
          <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 4 }}>{item.desc}</Text>
        </MedCard>
      ))}
    </ScrollView>
  );
}
