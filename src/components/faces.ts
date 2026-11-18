import type { ImageSourcePropType } from 'react-native';

import type { CivId } from '@/game/types';

/** Each ruler's face, cut from the painted portrait — worn by that nation's units on the map */
export const FACES: Partial<Record<CivId, ImageSourcePropType>> = {
  china: require('../../assets/faces/china.png'),
  england: require('../../assets/faces/england.png'),
  europeanHuns: require('../../assets/faces/europeanHuns.png'),
  france: require('../../assets/faces/france.png'),
  gokturk: require('../../assets/faces/gokturk.png'),
  goldenHorde: require('../../assets/faces/goldenHorde.png'),
  greatHuns: require('../../assets/faces/greatHuns.png'),
  macedon: require('../../assets/faces/macedon.png'),
  maratha: require('../../assets/faces/maratha.png'),
  massagetae: require('../../assets/faces/massagetae.png'),
  mughal: require('../../assets/faces/mughal.png'),
  ottoman: require('../../assets/faces/ottoman.png'),
  persia: require('../../assets/faces/persia.png'),
  prussia: require('../../assets/faces/prussia.png'),
  rome: require('../../assets/faces/rome.png'),
  russia: require('../../assets/faces/russia.png'),
  safavid: require('../../assets/faces/safavid.png'),
  seljuk: require('../../assets/faces/seljuk.png'),
  spain: require('../../assets/faces/spain.png'),
  timurid: require('../../assets/faces/timurid.png'),
};
