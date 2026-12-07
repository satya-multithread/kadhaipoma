import { useRouter } from 'expo-router';
import React from 'react';
import { BotChat } from '@/components/BotChat';
import { BOT_INTRO, BOT_OUTRO, START_STEPS } from '@/services/onboardingScript';
import { createAccountAndProfile } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { onboardingStartSchema } from '@/types/schemas';

/**
 * Sign-up chat: only who the profile is for, the name(s) and bride/groom. Birth details and matches come next;
 * the other essentials wait for "Finish the profile" (app/finish).
 */
export default function BasicsChat() {
  const router = useRouter();
  const { session, refresh } = useSession();
  const { lang, t } = useLanguage();

  return (
    <BotChat
      steps={START_STEPS}
      draftKey={session ? `start:${session.userId}` : undefined}
      intro={BOT_INTRO(lang)}
      outro={BOT_OUTRO(lang)}
      onComplete={async (a) => {
        if (!session) throw new Error(t('Please sign in again.'));
        const parsed = onboardingStartSchema.safeParse(a);
        if (!parsed.success) throw new Error(t('Something was missed. Please restart the chat.'));
        await createAccountAndProfile(session.userId, parsed.data);
        await refresh();
      }}
      doneTitle={t('Add birth details →')}
      onDone={() => router.replace('/birth')}
    />
  );
}
