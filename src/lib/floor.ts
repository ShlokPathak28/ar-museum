const WORDS: Record<string, number> = {
  "lower ground": -0.5,
  basement: -1,
  lower: -1,
  ground: 0,
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
};

/**
 * Where a floor label sits in the building, lowest first: "Ground floor" before
 * "First floor". Rooms are free text from the Studio, so this reads a leading
 * word ("Ground", "First") or a number ("Floor 2", "2nd floor") and sends
 * anything it cannot read to the end rather than guessing.
 */
export function floorRank(floor: string): number {
  const text = floor.toLowerCase();
  for (const [word, rank] of Object.entries(WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return rank;
  }
  const digits = /\d+/.exec(text);
  if (digits) return Number(digits[0]);
  return Number.MAX_SAFE_INTEGER;
}

/** Rooms in walking order: by floor, then by name. Returns a new array. */
export function sortRoomsByFloor<T extends { floor: string; name: string }>(rooms: T[]): T[] {
  return [...rooms].sort(
    (a, b) => floorRank(a.floor) - floorRank(b.floor) || a.name.localeCompare(b.name),
  );
}
