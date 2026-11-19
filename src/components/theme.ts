/**
 * Tengri look: the Göktürk sky. Deep lapis panels, gold for the one thing to press,
 * Seljuk-tile turquoise for information and selection, parchment text.
 */
export const theme = {
  /** night sky — screens */
  bg: '#121733',
  /** cards, sheets, bars */
  panel: '#1b2246',
  /** raised controls on a panel */
  panel2: '#29315e',
  /** hairlines and frames */
  line: 'rgba(233,185,73,0.22)',
  lineSoft: 'rgba(243,233,210,0.10)',
  /** primary actions, titles */
  gold: '#e9b949',
  goldDeep: '#b8862b',
  /** text on gold */
  onGold: '#1d1733',
  /** secondary accent: information, selection, links */
  turq: '#3fb8af',
  turqDeep: '#23807d',
  text: '#f3e9d2',
  dim: '#a3a8c6',
  sea: '#1f5b8c',
  danger: '#d0453a',
  ok: '#57a85a',
  ink: '#1d1733',
};

/**
 * Fonts. Commissioner for the interface (sturdy, carved terminals, even numbers),
 * Alegreya for titles (a chronicle's calligraphy). Both have ə, Turkish letters and Cyrillic
 * (Rubik and Philosopher were dropped: no ə).
 */
export const fonts = {
  regular: 'Commissioner_400Regular',
  medium: 'Commissioner_500Medium',
  semibold: 'Commissioner_600SemiBold',
  bold: 'Commissioner_700Bold',
  heavy: 'Commissioner_800ExtraBold',
  title: 'Alegreya_700Bold',
  titleHeavy: 'Alegreya_800ExtraBold',
};

/** The Commissioner face for a React Native fontWeight */
export function fontFor(weight?: string | number): string {
  const w = Number(weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : weight);
  if (w >= 800) return fonts.heavy;
  if (w >= 700) return fonts.bold;
  if (w >= 600) return fonts.semibold;
  if (w >= 500) return fonts.medium;
  return fonts.regular;
}
