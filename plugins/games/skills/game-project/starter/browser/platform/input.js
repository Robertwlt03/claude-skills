// Turns keys and fingers into action names. The rules only ever see the names.
const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  restart: ['KeyR', 'Enter'],
};
const ACTION_OF = new Map(Object.entries(KEYS).flatMap(([name, codes]) =>
  codes.map((code) => [code, name])));
const ONCE = new Set(['restart']); // one press, one answer, however long the key is down
const DEAD_ZONE = 12; // pixels a finger moves before it steers

export function createInput(page) {
  const keys = new Set();
  const pressed = new Set(); // since the last step, so a tap between two steps is not lost
  let finger = null;

  const clear = () => {
    keys.clear();
    pressed.clear();
    finger = null;
  };
  page.addEventListener('keydown', (event) => {
    if (!ACTION_OF.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(ACTION_OF.get(event.code));
  });
  page.addEventListener('keyup', (event) => keys.delete(event.code));
  page.addEventListener('pointerdown', (event) => {
    finger = { id: event.pointerId, fromX: event.clientX, fromY: event.clientY, x: 0, y: 0 };
    pressed.add('tap');
  });
  page.addEventListener('pointermove', (event) => {
    if (finger?.id !== event.pointerId) return;
    finger.x = event.clientX - finger.fromX;
    finger.y = event.clientY - finger.fromY;
  });
  for (const end of ['pointerup', 'pointercancel']) {
    page.addEventListener(end, (event) => {
      if (finger?.id === event.pointerId) finger = null;
    });
  }
  page.addEventListener('blur', clear); // the key goes up in another window: nobody tells us
  page.document.addEventListener('visibilitychange', clear);

  return {
    /** The names active in this step. */
    take() {
      const actions = new Set(pressed);
      pressed.clear();
      for (const code of keys) {
        const name = ACTION_OF.get(code);
        if (!ONCE.has(name)) actions.add(name);
      }
      if (finger?.x > DEAD_ZONE) actions.add('right');
      if (finger?.x < -DEAD_ZONE) actions.add('left');
      if (finger?.y > DEAD_ZONE) actions.add('down');
      if (finger?.y < -DEAD_ZONE) actions.add('up');
      return actions;
    },
  };
}
