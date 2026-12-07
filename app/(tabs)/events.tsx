import { useRouter } from 'expo-router';
import { useFinishFirst } from '@/state/finishFirst';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { EventMap } from '@/components/EventMap';
import { TabScreen } from '@/components/TabScreen';
import { Button, Card, EmptyState, Pill, ScreenHeader, formatDate, formatTime, styles } from '@/components/ui';
import { useStore } from '@/state/store';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

export default function EventsScreen() {
  const router = useRouter();
  const finishFirst = useFinishFirst();
  const t = useT();
  const { state } = useStore();
  const events = [...state.events].sort((a, b) => a.date.localeCompare(b.date));

  if (events.length === 0) {
    return (
      <TabScreen header={<ScreenHeader title={t('Weddings')} />}>
        <EmptyState
          icon="mail-open-outline"
          title={t('Going to a wedding soon?')}
          text={t('Scan the invitation, a printed card or a digital invite. We’ll add the wedding here and show you families from your circle who are going too.')}
          action={{ title: t('Scan an invitation'), icon: 'scan-outline', onPress: () => finishFirst.go('/scan') }}
        />
      </TabScreen>
    );
  }

  return (
    <TabScreen
      contentContainerStyle={{ gap: space(3) }}
      header={<ScreenHeader title={t('Weddings')} subtitle={t('Weddings you’re going to, and who you could meet there.')} />}
    >
      <Button title={t('Scan another invitation')} icon="scan-outline" onPress={() => finishFirst.go('/scan')} />
      <EventMap events={events} height={170} />
      {events.map((e) => (
        <Pressable
          key={e.id}
          onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })}
          accessibilityRole="button"
          accessibilityHint={t('Opens the wedding')}
          style={({ pressed }) => pressed && { opacity: 0.9 }}
        >
          <Card style={{ gap: space(1.5) }}>
            <Text style={styles.title}>
              {t('{couple}’s wedding', { couple: `${e.brideName.split(' ')[0]} & ${e.groomName.split(' ')[0]}` })}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Ionicons name="calendar-outline" size={15} color={colors.muted} />
              <Text style={styles.muted}>
                {formatDate(e.date)} · {formatTime(e.time)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Ionicons name="location-outline" size={15} color={colors.muted} />
              <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
                {e.venueName}
              </Text>
            </View>
            <View style={{ marginTop: space(1) }}>
              <Pill
                text={t(e.visibleToOthers ? 'You’re visible to families here' : 'Hidden: tap to see who’s coming')}
                icon={e.visibleToOthers ? 'eye-outline' : 'eye-off-outline'}
                tone={e.visibleToOthers ? 'green' : 'muted'}
              />
            </View>
          </Card>
        </Pressable>
      ))}
    </TabScreen>
  );
}
