import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { EmptyState, styles } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { listHidden } from '@/services/hidden';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { HiddenProfile } from '@/types/domain';

/**
 * Settings → Hidden profiles: everyone this person chose "Don't show" for, newest first, each with "Show again".
 * Hiding is per person: the family members on the same profile each have their own list.
 */
export default function HiddenProfilesScreen() {
  const t = useT();
  const { session } = useSession();
  const { hidden, unhide } = useShortlist();
  const [list, setList] = useState<HiddenProfile[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const key = [...hidden].join(',');

  useEffect(() => {
    if (!session) return;
    let live = true;
    listHidden(session.userId).then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, [session, key]);

  async function show(id: string) {
    setBusy(id);
    try {
      await unhide(id);
    } catch (e) {
      Alert.alert(t('Couldn’t do that'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(null);
    }
  }

  if (!session || list === null) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4), paddingBottom: space(10) }}>
      <Text style={styles.muted}>
        {t('Profiles you chose “Don’t show” for. Only you stop seeing them: in Matches, Favourites and Kalyana Virunthu. Invites from them still come to Invites as usual.')}
      </Text>
      {list.length === 0 ? (
        <EmptyState icon="eye-off-outline" title={t('No hidden profiles')} text={t('“Don’t show” on a match card hides it here.')} />
      ) : (
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          {list.map((h, i) => (
            <View
              key={h.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space(3),
                paddingLeft: space(4),
                paddingRight: space(2),
                minHeight: 60,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.border,
              }}
            >
              <Text style={{ flex: 1, fontSize: 16, fontFamily: fonts.medium, color: colors.text }} numberOfLines={1}>
                {h.name}
              </Text>
              <Pressable
                onPress={() => show(h.id)}
                disabled={busy === h.id}
                accessibilityRole="button"
                accessibilityLabel={t('Show {name} again', { name: h.name })}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space(3) }}
              >
                {busy === h.id ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Text style={{ color: colors.primary, fontFamily: fonts.semibold, fontSize: 15 }}>{t('Show again')}</Text>
                )}
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
