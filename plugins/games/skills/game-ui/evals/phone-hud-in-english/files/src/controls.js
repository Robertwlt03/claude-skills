// Touch controls. The thumbstick listens in this area; it is measured from the lower left corner.
export const STICK = { width: 160, height: 160 };

export function stickArea(height) {
  return { x: 0, y: height - STICK.height, w: STICK.width, h: STICK.height };
}
