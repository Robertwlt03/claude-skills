// Both ways through the mine. A step needs a jump onto a ledge, a gap needs a jump across.
// "ceiling" is the height of the spikes above the place where the player jumps.
export const ROOMS = {
  shaft: [
    { kind: 'walk', length: 12 },
    { kind: 'step', height: 2.9 },
    { kind: 'walk', length: 8 },
    { kind: 'step', height: 2.5 },
    { kind: 'walk', length: 10 },
  ],
  tunnel: [
    { kind: 'walk', length: 10 },
    { kind: 'gap', length: 3, ceiling: 3.4 },
    { kind: 'walk', length: 6 },
    { kind: 'gap', length: 3.5, ceiling: 3.3 },
    { kind: 'walk', length: 6 },
    { kind: 'gap', length: 3, ceiling: 3.4 },
    { kind: 'walk', length: 8 },
  ],
};
