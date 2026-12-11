import type { InterestCategory, InterestTag } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
import { db } from './mocks/db';

/** Max picks per category (confirmed decision, PLAN.md §7). */
export const MAX_PICKS_PER_CATEGORY = 5;

/** The categories asked during onboarding, in screen order. The rest are added later from the profile. */
export const ONBOARDING_CATEGORIES: { category: InterestCategory; title: string; hint: string }[] = [
  // Everyday interests anyone can pick quickly (founder, 2026-12-11), instead of naming music directors.
  { category: 'creative', title: 'Creative', hint: 'Things you like to make or do' },
  { category: 'fun', title: 'Fun', hint: 'How you like to spend free time' },
  { category: 'sport_fitness', title: 'Fitness', hint: 'How you stay active' },
  { category: 'lifestyle', title: 'Other interests', hint: 'Anything else that’s you' },
];
/**
 * Approved catalogue tags, plus this user's own "Other" entries. Music directors are sorted so the ones from
 * the profile's languages come first.
 */
export async function listInterestTags(preferLanguages: string[] = []): Promise<InterestTag[]> {
  if (!USE_MOCKS) {
    const tags = await sb.listInterestTags();
    const rank = (t: InterestTag) => (t.languages.some((l) => preferLanguages.includes(l)) ? 0 : 1);
    return tags.sort((a, b) => rank(a) - rank(b));
  }
  await delay(150);
  const score = (t: InterestTag) => (t.languages.some((l) => preferLanguages.includes(l)) ? 0 : 1);
  return [...db.interestTags].sort((a, b) => score(a) - score(b));
}

/** "Other" — a free-text entry. Starts unapproved; an admin approves it for everyone later. */
export async function addCustomTag(category: InterestCategory, label: string): Promise<InterestTag> {
  if (!USE_MOCKS) return sb.addCustomTag(category, label.trim());
  await delay(150);
  const clean = label.trim();
  const existing = db.interestTags.find((t) => t.category === category && t.label.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  const created: InterestTag = { id: db.interestTags.length + 1, category, label: clean, languages: [], approved: false };
  db.interestTags.push(created);
  return created;
}

export async function getProfileInterests(profileId: string): Promise<number[]> {
  if (!USE_MOCKS) return sb.getProfileInterests(profileId);
  await delay(100);
  return db.profileInterests.get(profileId) ?? [];
}

export async function setProfileInterests(profileId: string, tagIds: number[]): Promise<void> {
  if (!USE_MOCKS) return sb.setProfileInterests(profileId, tagIds);
  await delay(250);
  db.profileInterests.set(profileId, [...new Set(tagIds)]);
}
