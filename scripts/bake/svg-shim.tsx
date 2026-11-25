// react-native-svg → plain SVG elements, so the phone's map art renders to an SVG string in Node.
// React DOM turns the camelCase props (strokeWidth, clipPath…) into SVG attributes.
import type { ReactNode } from 'react';

type P = Record<string, unknown> & { children?: ReactNode };
const el = (tag: string) =>
  function El(p: P) {
    const T = tag as unknown as (q: P) => ReactNode;
    return <T {...p} />;
  };

export const Circle = el('circle');
export const ClipPath = el('clipPath');
export const Defs = el('defs');
export const Ellipse = el('ellipse');
export const G = el('g');
export const Line = el('line');
export const Path = el('path');
export const Polygon = el('polygon');
export const Rect = el('rect');
export const Image = el('image');
export default {};
