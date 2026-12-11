import { usePreventScreenCapture } from 'expo-screen-capture';

/**
 * Blocks screenshots and screen recording everywhere in the app while it's mounted (founder, 2026-12-11), so photos
 * and profiles can't be copied out. Android: FLAG_SECURE (also blanks the recent-apps preview). iOS 13+: screenshots
 * and recordings come out blank. Promised to families on app/finish-photo.tsx.
 */
export function NoScreenCapture() {
  usePreventScreenCapture();
  return null;
}
