/**
 * chat-token: a CometChat auth token for the signed-in user (services/chat.ts logs in with it).
 *
 * The chat uid is always the caller's own Supabase user id, never anything from the request. The chat user is
 * created on first use with their first name; chat-open later gives them their family label ("Sekar (Priya's
 * father)") when it adds them to a family group.
 */
import { authToken, firstName, serve, upsertUser } from '../_shared/cometchat.ts';

serve('chat-token', async ({ userId, admin }) => {
  const { data } = await admin.from('accounts').select('full_name').eq('id', userId).maybeSingle();
  await upsertUser(userId, firstName(data?.full_name), false);
  return { uid: userId, authToken: await authToken(userId) };
});
