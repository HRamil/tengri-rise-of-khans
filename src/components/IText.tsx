import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { fontFor } from './theme';

/**
 * Drop-in Text for the whole app:
 * - sets the Rubik face for the style's weight (custom fonts need a face per weight), and
 * - draws the game's emoji as icons from the Tengri set, so every phone shows the same art.
 * Game texts (engine messages, translations) keep their emoji; they become icons here.
 */
const EMOJI: Record<string, IconName | ''> = {
  '👨‍🌾': 'villager',
  '🍖': 'food',
  '🪵': 'wood',
  '🪨': 'stone',
  '🪙': 'gold',
  '⚔️': 'swords',
  '⚔': 'swords',
  '🗡️': 'sabre',
  '🗡': 'sabre',
  '🛡️': 'shield',
  '🛡': 'shield',
  '👣': 'move',
  '🏹': 'bow',
  '🎯': 'bow',
  '❤️': 'heart',
  '❤': 'heart',
  '🏆': 'trophy',
  '🏰': 'castle',
  '📜': 'book',
  '🤝': 'alliance',
  '🕊️': 'peace',
  '🕊': 'peace',
  '⚖️': 'trade',
  '⚖': 'trade',
  '👑': 'crown',
  '⭐': 'star',
  '★': 'star',
  '🔥': 'fire',
  '💥': 'burst',
  '☠️': 'skull',
  '☠': 'skull',
  '💀': 'skull',
  '🏠': 'yurt',
  '👥': 'people',
  '❓': 'question',
  '❔': 'question',
  '✅': 'ok',
  '✓': 'ok',
  '❌': 'no',
  '✖': 'no',
  '✕': 'no',
  '✋': 'no',
  '⚓': 'anchor',
  '⛵': 'ship',
  '⚪': 'dot',
  '🟢': 'online',
  '📨': 'letter',
  '🎮': 'letter',
  '💤': 'sleep',
  '⏫': 'up',
  '⬆️': 'up',
  '⬆': 'up',
  '⬇': 'down',
  '⏳': 'hourglass',
  '🔒': 'lock',
  '🎖️': 'medal',
  '🎖': 'medal',
  '🏳️': 'flag',
  '🏳': 'flag',
  '🐎': 'horse',
  '🌲': 'tree',
  '⛏️': 'pickaxe',
  '⛏': 'pickaxe',
  '🌾': 'wheat',
  '🧱': 'wall',
  '⚠️': 'warning',
  '⚠': 'warning',
  '🔨': 'hammer',
  '🔗': 'link',
  '🌐': 'globe',
  '🚪': 'door',
  '🗑': 'trash',
  '🙂': 'smile',
  '➕': 'g-plus',
  '↩': 'g-undo',
  // decoration only: dropped
  '👋': '',
  '🙈': '',
};

const RX = new RegExp(
  '(' +
    Object.keys(EMOJI)
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') +
    ')\\uFE0F?',
  'g',
);

/** what the nearest Text above passes down: its size and colour (icons follow them) */
const Ctx = createContext<{ size: number; color?: string } | null>(null);

function iconize(node: ReactNode, size: number, color: string | undefined, key: string): ReactNode {
  if (typeof node === 'string') {
    if (!RX.test(node)) return node;
    RX.lastIndex = 0;
    const out: ReactNode[] = [];
    let last = 0;
    let i = 0;
    for (const m of node.matchAll(RX)) {
      if (m.index! > last) out.push(node.slice(last, m.index));
      const name = EMOJI[m[1]];
      if (name) out.push(<Icon key={`${key}i${i++}`} name={name} size={Math.round(size * 1.3)} color={color} style={styles.inline} />);
      last = m.index! + m[0].length;
    }
    if (last < node.length) out.push(node.slice(last));
    return out;
  }
  if (Array.isArray(node)) return node.map((n, i) => iconize(n, size, color, `${key}.${i}`));
  return node;
}

export function Text({ style, children, ...rest }: TextProps) {
  const parent = useContext(Ctx);
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  // the top Text always gets a face; nested ones only when they change the weight (else they inherit)
  const own: TextStyle | undefined =
    !flat.fontFamily && (!parent || flat.fontWeight !== undefined) ? { fontFamily: fontFor(flat.fontWeight), fontWeight: 'normal' } : undefined;
  const size = flat.fontSize ?? parent?.size ?? 14;
  const color = (flat.color as string | undefined) ?? parent?.color;
  return (
    <Ctx.Provider value={{ size, color }}>
      <RNText style={[style, own]} {...rest}>
        {iconize(children, size, color, 'c')}
      </RNText>
    </Ctx.Provider>
  );
}

const styles = StyleSheet.create({
  // sits on the text line like a capital letter
  inline: { marginBottom: -3 },
});
