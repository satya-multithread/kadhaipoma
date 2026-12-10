import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import FamilyChat from '@/components/FamilyChat';

/**
 * The conversation with one family whose invite was accepted. Reached only from their profile (no inbox, no chat
 * tab): one family at a time, so it never turns into a messenger (founder, 2026-12-06). Phones use the CometChat UI
 * Kit (components/FamilyChat.tsx); the web app keeps the Supabase chat (components/FamilyChat.web.tsx).
 */
export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FamilyChat otherProfileId={id} />;
}
