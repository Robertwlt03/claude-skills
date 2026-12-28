// Tidewright: where the camera, the sun and the sea stand at each stop of the page.
// az, el: direction of the view; high, wide: how much world fits; sx, sy: shift on the screen (1 is half a screen).
window.POSES = (() => {
  const base = { x: 0, y: 1, z: 0, sx: 0, sy: 0, sunEl: 30, story: 1, night: 0, haze: 1, lens: 6 };
  const wide = {
    hero: { ...base, az: 212, el: 11, high: 5.7, wide: 9.1, x: -1.5, y: 2.05, sx: .1, sunAz: 152, sea: .07 },
    leave: { ...base, az: 164, el: 15, high: 7.2, wide: 11.5, y: 1.5, sx: .32, sunAz: 101, sea: -.04 },
    falling: { ...base, az: 112, el: 25, high: 7.9, wide: 12.6, y: .8, sx: .28, sunAz: 47, sea: -.42 },
    dive: { ...base, az: 14, el: 46, high: 4.2, wide: 6.7, x: 2.5, y: -.2, z: -.9, sx: .22, lens: 15, sunAz: 14, sunEl: 32, sea: -.74, haze: .7 },
    low: { ...base, az: 20, el: 7, high: 1.7, wide: 2.7, x: 2.62, y: -.2, z: -1, sx: .22, lens: 24, sunAz: 0, sunEl: 32, sea: -.79 }, // down on the seabed, beside the boat
    rise: { ...base, az: 22, el: 48, high: 6, wide: 9.6, x: 1.6, y: 0, z: -.5, sx: .28, lens: 12, sunAz: -14, sunEl: 35, sea: -.79, haze: .5 },
    play: { ...base, az: 45, el: 50, high: 10.6, wide: 17.8, x: .1, y: .2, sx: .325, sunAz: -25, sunEl: 36, sea: -.79, story: 0, haze: .32 },
    game: { ...base, az: -22, el: 13, high: 6, wide: 9.6, x: 2.3, y: 2.2, z: -2, sx: .34, sunAz: -84, sunEl: 27, sea: .05 },
    makers: { ...base, az: -44, el: 12, high: 6.2, wide: 9.9, x: 1, y: 2.25, sx: .24, sunAz: -96, night: 1, sea: .03 },
    end: { ...base, az: -56, el: 11, high: 6.4, wide: 10.2, x: 1.2, y: 2.45, sx: .21, sunAz: -106, night: 1, sea: .07 }
  };
  const tall = { // phones held upright
    hero: { high: 9.8, wide: 4.5, x: -3, y: 2.2, sx: 0, sy: -.28 },
    leave: { high: 11, wide: 5.6, x: -.6, sx: 0, sy: -.22 }, falling: { high: 14, wide: 7.6, sx: 0, sy: -.2 }, dive: { high: 6.4, wide: 3.6, sx: 0, sy: -.1 }, low: { high: 2.5, wide: 1.4, y: -.05, sx: .06, sy: -.2 }, rise: { high: 11, wide: 6.4, sx: 0, sy: .1 },
    play: { high: 21, wide: 12.4, x: 0, sx: 0, sy: .345 },
    game: { high: 10.4, wide: 4.8, x: 3.3, y: 2.2, sx: 0, sy: -.44 }, makers: { high: 10, wide: 4.8, x: 1.6, z: -1, y: 2.3, sx: 0, sy: -.3 }, end: { high: 11, wide: 5.2, x: .8, z: -1.6, sx: 0, sy: -.46 }
  };
  const mix = (a, b, k) => a + (b - a) * k;
  return (aspect, height = 900) => { // between a wide and a tall screen everything glides
    const k = Math.min(1, Math.max(0, (1.25 - aspect) / .65));
    const poses = Object.fromEntries(Object.entries(wide).map(([name, p]) => [name, Object.fromEntries(Object.entries(p).map(([key, v]) => [key, mix(v, tall[name][key] ?? v, k)]))]));
    if (aspect > .9) { const tight = Math.min(1, Math.max(0, (1.6 - aspect) / .3)); poses.play.wide += 3.4 * tight; poses.play.sx += .035 * tight; poses.hero.sx += .06 * tight; } // room for the panel beside the map
    if (aspect < .7 && height <= 740) { poses.play.sy = .43; poses.play.wide *= aspect < .53 ? 1.12 : 1.04; poses.hero.sy = -.37; } // small phones: the panel needs the lower half
    if (aspect > 1.4 && height < 520) for (const [name, sx] of [["hero", .56], ["leave", .42], ["game", .52], ["makers", .66], ["end", .74]]) poses[name].sx = sx; // a phone held sideways: the world moves over for the words
    return poses;
  };
})();
