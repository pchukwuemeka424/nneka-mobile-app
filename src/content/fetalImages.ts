import type { ImageSourcePropType } from 'react-native';

/**
 * Illustrated (not photographic) fetal development images, one per week (4–40).
 * Representative artwork only — never the user's actual baby.
 */
const FETAL_IMAGES: Record<number, ImageSourcePropType> = {
  4: require('../../assets/images/journey/baby/week-04.jpg'),
  5: require('../../assets/images/journey/baby/week-05.jpg'),
  6: require('../../assets/images/journey/baby/week-06.jpg'),
  7: require('../../assets/images/journey/baby/week-07.jpg'),
  8: require('../../assets/images/journey/baby/week-08.jpg'),
  9: require('../../assets/images/journey/baby/week-09.jpg'),
  10: require('../../assets/images/journey/baby/week-10.jpg'),
  11: require('../../assets/images/journey/baby/week-11.jpg'),
  12: require('../../assets/images/journey/baby/week-12.jpg'),
  13: require('../../assets/images/journey/baby/week-13.jpg'),
  14: require('../../assets/images/journey/baby/week-14.jpg'),
  15: require('../../assets/images/journey/baby/week-15.jpg'),
  16: require('../../assets/images/journey/baby/week-16.jpg'),
  17: require('../../assets/images/journey/baby/week-17.jpg'),
  18: require('../../assets/images/journey/baby/week-18.jpg'),
  19: require('../../assets/images/journey/baby/week-19.jpg'),
  20: require('../../assets/images/journey/baby/week-20.jpg'),
  21: require('../../assets/images/journey/baby/week-21.jpg'),
  22: require('../../assets/images/journey/baby/week-22.jpg'),
  23: require('../../assets/images/journey/baby/week-23.jpg'),
  24: require('../../assets/images/journey/baby/week-24.jpg'),
  25: require('../../assets/images/journey/baby/week-25.jpg'),
  26: require('../../assets/images/journey/baby/week-26.jpg'),
  27: require('../../assets/images/journey/baby/week-27.jpg'),
  28: require('../../assets/images/journey/baby/week-28.jpg'),
  29: require('../../assets/images/journey/baby/week-29.jpg'),
  30: require('../../assets/images/journey/baby/week-30.jpg'),
  31: require('../../assets/images/journey/baby/week-31.jpg'),
  32: require('../../assets/images/journey/baby/week-32.jpg'),
  33: require('../../assets/images/journey/baby/week-33.jpg'),
  34: require('../../assets/images/journey/baby/week-34.jpg'),
  35: require('../../assets/images/journey/baby/week-35.jpg'),
  36: require('../../assets/images/journey/baby/week-36.jpg'),
  37: require('../../assets/images/journey/baby/week-37.jpg'),
  38: require('../../assets/images/journey/baby/week-38.jpg'),
  39: require('../../assets/images/journey/baby/week-39.jpg'),
  40: require('../../assets/images/journey/baby/week-40.jpg'),
};

export const FETAL_IMAGE_WEEKS = Object.keys(FETAL_IMAGES)
  .map(Number)
  .sort((a, b) => a - b);

/** Nearest illustrated week at or below `week` (clamped to 4–40). */
export function fetalImageWeek(week: number): number {
  const clamped = Math.max(4, Math.min(40, Math.floor(week)));
  let best = FETAL_IMAGE_WEEKS[0];
  for (const w of FETAL_IMAGE_WEEKS) {
    if (w <= clamped) best = w;
  }
  return best;
}

export function fetalImageFor(week: number): ImageSourcePropType {
  return FETAL_IMAGES[fetalImageWeek(week)];
}
