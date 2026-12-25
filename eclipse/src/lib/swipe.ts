/** Letting go of a panel closes it after a short pull (in points) or a quick flick downwards (points a second); a pull that turned back up does not. */
export const closesOnRelease = (dy: number, vy: number): boolean => vy > -100 && (dy > 60 || (dy > 8 && vy > 350));
