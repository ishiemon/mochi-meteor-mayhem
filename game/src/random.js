// Seeded mulberry32 PRNG with deterministic convenience helpers.

export function createRandom(seed) {
  let a = seed | 0;
  function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  random.range = (min, max) => min + (max - min) * random();
  random.int = (min, max) => Math.floor(min + (max - min + 1) * random());
  random.pick = (list) => list[Math.floor(random() * list.length)];
  return random;
}
