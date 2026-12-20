import { ScrollView, Text } from 'react-native';
import { colors } from '@medonly/design-tokens';
import { useMobileAuth } from '../../context/AuthContext';
import { MedCard } from '../../components/ui';

export default function HomeTab() {
  const { user } = useMobileAuth();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBackground }} contentContainerStyle={{ padding: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: colors.mainText }}>
        Hello, {user?.fullName || 'Patient'}
      </Text>
      <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 4, marginBottom: 16 }}>
        Better Healthcare. Smarter Decisions. Lower Costs.
      </Text>
      <MedCard>
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.mainText }}>AI Healthcare Navigation</Text>
        <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 4 }}>
          Use the AI Assistant tab to explore symptom-to-specialty guidance with built-in safety checks.
        </Text>
      </MedCard>
      <MedCard>
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.mainText }}>Hospital & Cost Intelligence</Text>
        <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 4 }}>
          Search verified/demo directory listings in Discover, or view cost, bill, and medicine tools in My Care.
        </Text>
      </MedCard>
    </ScrollView>
  );
}
