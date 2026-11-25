// Every piece of the phone's map art the Godot map needs, as SVG strings (board pixels, tile centre at 0,0).
// Pieces in a player's colour are rendered twice (colour black, colour white): every pixel of that art is
// an affine function of the colour (MapArt only mixes it with fixed colours), so Godot gets any colour back
// with mix(black, white, colour) in a shader.
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import * as A from '../../src/components/MapArt';
import { ICONS } from '../../src/components/icons';

const M = A as unknown as Record<string, (p: Record<string, unknown>) => ReactNode> & { setPass: (p: string) => void; FIGURES: Record<string, { mount?: string; machine?: string }> };

export type Job = { name: string; team: boolean; svg: (color: string) => string; box?: [number, number, number, number] };

const BOX: [number, number, number, number] = [-64, -96, 128, 144];

function svg(node: ReactNode, box = BOX) {
  const [x, y, w, h] = box;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">${renderToStaticMarkup(<>{node}</>)}</svg>`;
}

const plain = (name: string, node: () => ReactNode): Job => ({ name, team: false, svg: () => svg(node()) });
const team = (name: string, node: (c: string) => ReactNode, pass = 'all'): Job => ({
  name,
  team: true,
  svg: (c) => {
    M.setPass(pass);
    const s = svg(node(c));
    M.setPass('all');
    return s;
  },
});

export function jobs(civs: string[]): Job[] {
  const out: Job[] = [];
  const { Pine, Mountain, Bush, Fish, Pearl, Sprite, Building, Idle, CityArt, UnitFigure } = M;
  // ---- tile decorations (TileDecor) ----
  out.push(
    plain('forest', () => (
      <>
        <Pine x={-14} y={-1} s={0.9} />
        <Pine x={4} y={-6} s={0.8} />
        <Pine x={12} y={4} />
      </>
    )),
    plain('forest_lumber', () => <Pine x={-14} y={0} s={0.8} />),
    plain('mountain', () => <Mountain x={-2} y={4} />),
    plain('mountain_gold', () => <Mountain x={-2} y={4} gold />),
    plain('fruit', () => <Sprite k="bush" x={-4} y={6} />),
    plain('fruit_small', () => <Bush x={-4} y={4} />),
    plain('animal', () => <Sprite k="deer" x={-2} y={7} />),
    plain('fish', () => <Fish x={0} y={4} />),
    plain('pearl', () => <Pearl x={0} y={2} />),
    plain('idle', () => <Idle cx={0} cy={0} />),
  );
  // ---- buildings, every level ----
  for (const type of ['farm', 'gatherer', 'hunter', 'lumber', 'quarry', 'goldmine', 'fishery', 'market']) {
    for (const lv of [1, 2, 3]) {
      out.push(plain(`b_${type}_${lv}`, () => <Building type={type} grow={false} level={lv} x={0} y={0} />));
      if (type === 'farm') out.push(plain(`b_farm_${lv}_grow`, () => <Building type="farm" grow level={lv} x={0} y={0} />));
    }
  }
  out.push(plain('b_port_1', () => <Building type="port" grow={false} x={0} y={0} />));
  // ---- towns (CityArt): houses = level + 1 (max 5), a tower for capitals and level 3+, walls ----
  out.push(plain('village', () => <CityArt c={{ owner: null, level: 1 }} cx={0} cy={0} />));
  for (const lv of [1, 2, 3, 4])
    for (const cap of [false, true])
      for (const walls of [false, true])
        out.push(team(`town_${lv}${cap ? '_cap' : ''}${walls ? '_walls' : ''}`, (c) => <CityArt c={{ owner: 'p', level: lv, isCapital: cap, walls }} cx={0} cy={0} color={c} />));
  // ---- units: pass a = body, pass b = hat, weapon, shield and mount (drawn over the ruler's face) ----
  for (const type of Object.keys(M.FIGURES)) {
    if (type === 'villager') continue;
    const elite = (A.ELITE as string[]).includes(type);
    out.push(team(`u_${type}_a`, (c) => <UnitFigure type={type} color={c} elite={elite} />, 'a'));
    out.push(team(`u_${type}_b`, (c) => <UnitFigure type={type} color={c} elite={elite} />, 'b'));
  }
  // a king carries his own state's flag
  for (const civ of civs) out.push(team(`u_king_b_${civ}`, (c) => <UnitFigure type="king" color={c} civ={civ} />, 'b'));
  return out;
}

/** The ruler's face on a figure: skin disc, the painted face cut round, a thin rim (Person in MapArt) */
export function faceSvg(href: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-6.5 -31.5 13 13" width="13" height="13"><defs><clipPath id="c"><circle cx="0" cy="-25" r="6"/></clipPath></defs><circle cx="0" cy="-25" r="6" fill="#f0c49a"/><image href="${href}" x="-6" y="-31" width="12" height="12" clip-path="url(#c)" preserveAspectRatio="xMidYMid slice"/><circle cx="0" cy="-25" r="6" fill="none" stroke="#7a4b2a" stroke-opacity="0.45" stroke-width="0.6"/></svg>`;
}

/** Where the face sits on each kind of figure (centre and radius, board pixels from the feet) */
export function faceSpots() {
  const out: Record<string, [number, number, number] | null> = {};
  for (const [type, f] of Object.entries(M.FIGURES)) {
    if (f.machine) out[type] = null;
    else if (f.mount === 'horse') out[type] = [-2, -11 - 25 * 0.82, 6 * 0.82];
    else if (f.mount === 'elephant') out[type] = [-1, -20 - 25 * 0.75, 6 * 0.75];
    else out[type] = [0, -25, 6];
  }
  return out;
}

export function iconSvgs() {
  return Object.entries(ICONS).map(([name, body]) => ({
    name,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" color="#ffffff">${body}</svg>`,
  }));
}
