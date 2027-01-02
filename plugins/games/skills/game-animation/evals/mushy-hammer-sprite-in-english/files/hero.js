// Part of the scene. Phaser 4, hero.png and hero.json come from Aseprite.
export function preload(scene) {
  scene.load.aseprite("hero", "hero.png", "hero.json");
}

export function create(scene) {
  scene.anims.createFromAseprite("hero");
  const hero = scene.add.sprite(160, 120, "hero");
  hero.play({ key: "idle", repeat: -1 });
  let busy = false;

  scene.input.keyboard.on("keydown-SPACE", () => {
    if (busy) return;
    busy = true;
    hero.play("attack");
  });
  hero.on("animationupdate", (animation, frame) => {
    if (animation.key === "attack" && frame.index === 4) scene.events.emit("hammer-hit", hero.x);
  });
  hero.on("animationcomplete-attack", () => {
    busy = false;
    hero.play({ key: "idle", repeat: -1 });
  });
  return hero;
}
