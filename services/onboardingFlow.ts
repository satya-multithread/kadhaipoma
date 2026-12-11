/**
 * Sign-up runs straight through (founder, 2026-12-11): basics → birth details/horoscope → Finish the profile →
 * photo → interests → recommended partner preferences → Matches. The account's onboarding step turns 'done' after
 * the horoscope (the main app's screens need it), so this flag tells app/index.tsx to carry on to Finish the profile
 * instead of Matches. In memory only: if the app is closed mid-way, they land on Matches and finish later.
 */
let continuing = false;

export function continueSignUp(): void {
  continuing = true;
}

/** True once, right after the horoscope step: the next stop is Finish the profile. */
export function takeContinueSignUp(): boolean {
  const was = continuing;
  continuing = false;
  return was;
}
