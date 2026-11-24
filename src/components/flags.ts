// Round state flags (192 px). Made from flags/out/*.svg.
import type { ImageSourcePropType } from 'react-native';
import type { CivId } from '@/game/types';

export const FLAGS: Record<CivId, ImageSourcePropType> = {
  europeanHuns: require('../../assets/flags/europeanHuns.webp'),
  greatHuns: require('../../assets/flags/greatHuns.webp'),
  ottoman: require('../../assets/flags/ottoman.webp'),
  safavid: require('../../assets/flags/safavid.webp'),
  gokturk: require('../../assets/flags/gokturk.webp'),
  seljuk: require('../../assets/flags/seljuk.webp'),
  timurid: require('../../assets/flags/timurid.webp'),
  goldenHorde: require('../../assets/flags/goldenHorde.webp'),
  rome: require('../../assets/flags/rome.webp'),
  france: require('../../assets/flags/france.webp'),
  macedon: require('../../assets/flags/macedon.webp'),
  persia: require('../../assets/flags/persia.webp'),
  massagetae: require('../../assets/flags/massagetae.webp'),
  mughal: require('../../assets/flags/mughal.webp'),
  maratha: require('../../assets/flags/maratha.webp'),
  russia: require('../../assets/flags/russia.webp'),
  spain: require('../../assets/flags/spain.webp'),
  prussia: require('../../assets/flags/prussia.webp'),
  england: require('../../assets/flags/england.webp'),
  china: require('../../assets/flags/china.webp'),
  mongols: require('../../assets/flags/mongols.webp'),
  japan: require('../../assets/flags/japan.webp'),
};
