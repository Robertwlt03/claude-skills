// Progress with a version number. An unreadable save falls back to the copy before it, an old one
// is brought forward step by step, and one from a newer version of the game is never overwritten.
export const SAVE_KEY = 'my-game.save';
const SPARE_KEY = `${SAVE_KEY}.spare`;
const VERSION = 2;
const FRESH = { version: VERSION, wins: 0, bestSeconds: null };

// UPGRADE[n] turns a save of version n into version n + 1. Never change one that was released.
const UPGRADE = {
  1: ({ best }) => ({ version: 2, wins: best === null ? 0 : 1, bestSeconds: best }),
};

function parse(text) {
  try {
    const data = JSON.parse(text);
    return Number.isInteger(data?.version) && data.version >= 1 ? data : null;
  } catch {
    return null;
  }
}

/** `getStorage` is a function: merely touching localStorage throws in some private modes. */
export function openSave(getStorage) {
  const attempt = (work) => {
    try {
      return work(getStorage());
    } catch {
      return null;
    }
  };
  let data = attempt((s) => parse(s.getItem(SAVE_KEY)) ?? parse(s.getItem(SPARE_KEY)));
  const newer = data !== null && data.version > VERSION;
  if (data === null || newer) data = { ...FRESH };
  while (data.version < VERSION) data = UPGRADE[data.version](data);

  return {
    data,
    /** False when nothing was stored: blocked, full, or the save belongs to a newer version. */
    write() {
      if (newer) return false;
      const text = JSON.stringify(data);
      return attempt((s) => {
        const before = s.getItem(SAVE_KEY);
        if (parse(before)) s.setItem(SPARE_KEY, before);
        s.setItem(SAVE_KEY, text);
        return s.getItem(SAVE_KEY) === text;
      }) ?? false;
    },
  };
}
