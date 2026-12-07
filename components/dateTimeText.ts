const pad = (n: number) => String(n).padStart(2, '0');

/** "Wednesday, 14 February 1996" or "6:45 AM (morning)". */
export function describe(mode: 'date' | 'time', v: string, lang: 'en' | 'ta' = 'en') {
  if (mode === 'date') {
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  const [h, mi] = v.split(':').map(Number);
  const part =
    lang === 'ta'
      ? h < 4 ? 'இரவு' : h < 12 ? 'காலை' : h < 16 ? 'மதியம்' : h < 20 ? 'மாலை' : 'இரவு'
      : h < 4 ? 'night' : h < 12 ? 'morning' : h < 16 ? 'afternoon' : h < 20 ? 'evening' : 'night';
  return `${((h + 11) % 12) + 1}:${pad(mi)} ${h >= 12 ? 'PM' : 'AM'} (${part})`;
}
