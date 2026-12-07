import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { TabScreen } from '@/components/TabScreen';
import { Card, type IconName, Pill, ScreenHeader, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

const POINTS: [IconName, string][] = [
  ['people-outline', 'When an invite is accepted, the two families get a private Common room.'],
  ['chatbubbles-outline', 'Parents, siblings and the bride and groom from both sides talk there together.'],
  ['lock-closed-outline', 'It’s a closed, temporary group: only the two families are in it.'],
  ['heart-outline', 'The bride and groom also get their own one-to-one chat, separate from the Common room.'],
];

/** Placeholder for the two-family group chat, built in Phase 3. */
export default function CommonRoomScreen() {
  const t = useT();
  return (
    <TabScreen
      header={
        <ScreenHeader
          title={t('Common room')}
          subtitle={t('A private group where both families get to know each other.')}
          right={<Pill text={t('Coming soon')} tone="gold" />}
        />
      }
    >
      <Card style={{ gap: space(4) }}>
        {POINTS.map(([icon, text]) => (
          <View key={text} style={{ flexDirection: 'row', gap: space(3), alignItems: 'flex-start' }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={icon} size={18} color={colors.primary} />
            </View>
            <Text style={[styles.body, { flex: 1, paddingTop: space(1.5) }]}>{t(text)}</Text>
          </View>
        ))}
      </Card>
    </TabScreen>
  );
}
