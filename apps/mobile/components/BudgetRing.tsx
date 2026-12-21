import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { formatINR, mColors } from './ui';

export function BudgetRing({
  spent,
  total,
  size = 148,
  strokeWidth = 14,
}: {
  spent: number;
  total: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(Math.max(spent / total, 0), 1) : 0;
  const strokeDashoffset = circumference * (1 - pct);
  const displayPct = total > 0 ? Math.round((spent / total) * 100) : 0;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#E4F1ED"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={pct > 0.9 ? mColors.danger : mColors.emerald}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ fontSize: 19, fontWeight: '800', color: mColors.ink }}>
          {formatINR(spent)}
        </Text>
        <Text style={{ fontSize: 11, color: mColors.secondary, marginTop: 1 }}>
          of {formatINR(total)}
        </Text>
        <Text style={{ fontSize: 11, fontWeight: '700', color: mColors.emerald, marginTop: 3 }}>
          {displayPct}% Used
        </Text>
      </View>
    </View>
  );
}
