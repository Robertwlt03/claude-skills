// Checks feel-scan.mjs on small projects for Roblox, Godot, Unity and the browser: a clean one of
// each gives no lead, and each planted fault gives its own lead and no other.
//
// Start:  node --test feel-scan.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { parseCode, RULES, scan } from "./feel-scan.mjs";

const SCRIPT = fileURLToPath(new URL("feel-scan.mjs", import.meta.url));
const LANGUAGE = { ".luau": "luau", ".gd": "gd", ".cs": "cs", ".js": "js", ".html": "page" };
const scanned = (project) => scan(Object.entries(project)
  .map(([name, text]) => parseCode(name, text, LANGUAGE[extname(name)])));
const rulesIn = (project) => [...new Set(scanned(project).leads.map((lead) => lead.rule))].sort();

const ROBLOX = {
  "src/client/Sword.client.luau": `local function swing()
	track:Play()
	playVaried(Sounds.Swing, root)
	Remotes.Swing:FireServer()
end
button.Activated:Connect(function()
	playVaried(Sounds.Click, button)
	swing()
end)
Remotes.Hit.OnClientEvent:Connect(function(target)
	hitStop(Feel.HitStop.Light, target)
	flashGated(target)
	Shake.Add(0.3)
end)
`,
  "src/server/Combat.server.luau": `Remotes.Swing.OnServerEvent:Connect(function(player)
	local target = findTarget(player)
	target.Humanoid:TakeDamage(DAMAGE)
	Remotes.Hit:FireAllClients(target)
end)
`,
  "src/shared/Feel.luau": `function Feel.CameraMayMove()
	return not GuiService.ReducedMotionEnabled
end
local flashGate = FeelCore.FlashGate()
`,
};

const GODOT = {
  "player.gd": `extends CharacterBody2D
signal hurt
var coyote := 0.0
var buffer := 0.0

func _physics_process(delta: float) -> void:
	if Input.is_action_just_pressed("jump") and (is_on_floor() or coyote > 0.0 or buffer > 0.0):
		jump()
	camera.position = camera.position.lerp(position, 1.0 - exp(-8.0 * delta))

func jump() -> void:
	velocity.y = -JUMP_SPEED
	$JumpSound.play()

func take_damage(amount: int) -> void:
	health -= amount
	hurt.emit()
`,
  "effects.gd": `extends Node

func _ready() -> void:
	player.hurt.connect(_on_hurt)

func _on_hurt() -> void:
	if not reduced_motion:
		shake.add_trauma(0.3)
	HitStop.hit(0.08)
	Input.start_joy_vibration(0, 0.2, 0.4, 0.1)
`,
};

const UNITY = {
  "Assets/Player.cs": `public class Player : MonoBehaviour
{
    float coyoteLeft, bufferLeft;

    void Update()
    {
        if (jumpPressed && (grounded || coyoteLeft > 0 || bufferLeft > 0))
        {
            Jump();
        }
    }

    void Jump()
    {
        body.linearVelocity = Vector3.up * jumpSpeed;
        animator.SetTrigger("Jump");
    }

    public void TakeDamage(int amount)
    {
        health -= amount;
        Freeze();
    }

    void Freeze()
    {
        freezeEnd = Time.unscaledTime + 0.08f;
    }

    void LateUpdate()
    {
        Time.timeScale = Time.unscaledTime < freezeEnd ? 0f : normalSpeed;
    }

    void OnDisable()
    {
        InputSystem.ResetHaptics();
    }
}
`,
};

const BROWSER = {
  "index.html": "<script src=\"game.js\"></script>",
  "game.js": `const still = matchMedia("(prefers-reduced-motion: reduce)");
let coyote = 0;
let buffer = 0;
addEventListener("keydown", (event) => {
  if (!event.repeat) jump();
});
function jump() {
  if (!onGround && coyote <= 0) return void (buffer = 0.1);
  player.vy = -JUMP_SPEED;
  playSound("jump");
}
function collect(coin) {
  score += 1;
  burst(coin.x, coin.y);
}
function update(dt) {
  buffer -= dt;
  if (onGround && buffer > 0) jump();
  camera.x += (player.x - camera.x) * (1 - Math.exp(-8 * dt));
  if (landed && !still.matches) addTrauma(0.2);
}
`,
};

for (const [engine, project] of Object.entries({ ROBLOX, GODOT, UNITY, BROWSER })) {
  test(`a clean ${engine} project gives no lead`, () => {
    const { leads, moments } = scanned(project);
    assert.deepEqual(leads, []);
    assert.ok(moments.length >= 2);
  });
}

const FREEZE = "freezeEnd = Time.unscaledTime + 0.08f;";
const coroutine = (wait, back) => `float before = Time.timeScale;
        Time.timeScale = 0.05f;
        yield return new ${wait}(0.08f);
        Time.timeScale = ${back};`;

// rule: [project, file, old text, new text]; the change plants the fault.
const PLANTED = {
  "no-feedback": [
    [ROBLOX, "src/client/Sword.client.luau", /\thitStop[\s\S]*?Shake.Add\(0.3\)\n/, "\tprint(1)\n"],
    [GODOT, "player.gd", "\t$JumpSound.play()\n", ""],
    [UNITY, "Assets/Player.cs", "        animator.SetTrigger(\"Jump\");\n", ""],
    [BROWSER, "game.js", "  burst(coin.x, coin.y);\n", ""]],
  "no-forgiveness": [[GODOT, "player.gd", " or coyote > 0.0", ""],
    [UNITY, "Assets/Player.cs", " || bufferLeft > 0", ""]],
  "no-reduced-motion": [[GODOT, "effects.gd", "if not reduced_motion:", "if strong:"],
    [BROWSER, "game.js", "prefers-reduced-motion", "min-width"]],
  "flash-unlimited": [[BROWSER, "game.js", "  burst(coin.x", "  game.flash = 1;\n  burst(coin.x"]],
  "shake-every-frame": [[BROWSER, "game.js", "if (landed && !still.matches) addTrauma",
    "addTrauma"]],
  "random-shake": [[BROWSER, "game.js", "  burst(", "  shakeX = Math.random() * 4;\n  burst("]],
  "scaled-wait": [[UNITY, "Assets/Player.cs", FREEZE,
    coroutine("WaitForSeconds", "normalSpeed")]],
  "speed-literal": [[UNITY, "Assets/Player.cs", FREEZE,
    coroutine("WaitForSecondsRealtime", "1f")]],
  "remembered-speed": [[UNITY, "Assets/Player.cs", FREEZE,
    coroutine("WaitForSecondsRealtime", "before")]],
  "fixed-smoothing": [[GODOT, "player.gd", "1.0 - exp(-8.0 * delta)", "0.1"],
    [BROWSER, "game.js", "(1 - Math.exp(-8 * dt))", "0.1"]],
  "key-repeat": [[BROWSER, "game.js", "if (!event.repeat) jump", "jump"]],
  "endless-rumble": [[GODOT, "effects.gd", "0.4, 0.1)", "0.4)"]],
  "server-feel": [[ROBLOX, "src/server/Combat.server.luau", "\tRemotes.Hit",
    "\tInstance.new(\"Highlight\", target)\n\tRemotes.Hit"]],
};
for (const [rule, faults] of Object.entries(PLANTED)) {
  test(`planted fault: ${rule}`, () => {
    for (const [project, file, before, after] of faults) {
      const changed = project[file].replace(before, after);
      assert.notEqual(changed, project[file], `${file} was changed`);
      assert.deepEqual(rulesIn({ ...project, [file]: changed }), [rule], file);
    }
  });
}

const lead = (rule, text, name = "a.js") =>
  assert.ok(rulesIn({ [name]: text }).includes(rule), `${rule} in ${text}`);
const noLead = (rule, text, name = "a.js") =>
  assert.ok(!rulesIn({ [name]: text }).includes(rule), `${rule} in ${text}`);
const hitWith = (line) => `function hit() {\n  hp -= 1;\n  ${line}\n}\n`;
const hitIn = { ".gd": (line) => `func hit():\n\thp -= 1\n\t${line}\n`,
  ".cs": (line) => `class A\n{\n    void Hit()\n    {\n        ${line}\n    }\n}\n`,
  ".luau": (line) => `local function hit()\n\t${line}\nend\n` };

test("the judge's look-alikes no longer hide a lead", () => {
  lead("no-feedback", "function jump() {\n  vy = -3;\n  requestAnimationFrame(loop);\n}\n");
  lead("no-feedback", "function jump() {\n  vy = -3;\n  requestAnimationFrame(loop);\n}\n"
    + "function loop() {\n  game.shake = 2;\n}\n");
  lead("no-feedback", "function collectCoin(coin) {\n  coins += 1;\n  Object.freeze(coin);\n}\n");
  const jump = "function jump() {\n  if (onGround) playSound();\n}\n";
  lead("no-forgiveness", `${jump}const bytes = new ArrayBuffer(8);\n`
    + "function shutdownGracefully() {\n  save(bytes);\n}\nshutdownGracefully();\n");
});

test("more look-alikes of feedback give a lead", () => {
  for (const line of ["cancelAnimationFrame(id);", "renderer.setAnimationLoop(step);",
    "deepFreeze(state);", "const audio = new AudioContext();", "settings.soundEnabled = true;",
    "sound.volume = 0.5;", "stopSound();", "sound.pause();", "loadSounds();", "isAnimating = true;",
    "let flash = 1;", "if (flash > 0) count();", "flashlight.toggle();", "handshake(peer);",
    "burstFire();", "industry.grow();", "player.soundId = 4;", "shake = 0;", "flash = false;",
    "game.shake = Math.max(0, game.shake - 2);", "stage.scale = window.devicePixelRatio;",
    "console.log(\"play the hit sound\");", "const text = `shake()`;", "const flashColor = 3;",
    "log(soundtrack);", "anims.create(walk);", "ctx.scale(2, 2);"]) {
    lead("no-feedback", hitWith(line));
  }
  const luau = ["table.freeze(result)", "local sound = Instance.new(\"Sound\")",
    "hitSound:Stop()", "highlight.Name = \"x\"", "sound.PlaybackSpeed = 2"];
  for (const line of luau) lead("no-feedback", hitIn[".luau"](line), "a.luau");
  for (const line of ["$Body.freeze = true", "var shake := 0.4", "$HitSound.stop()"]) {
    lead("no-feedback", hitIn[".gd"](line), "a.gd");
  }
  for (const line of ["float shake = 0.3f;", "body.freezeRotation = true;",
    "AudioListener.volume = 1f;"]) lead("no-feedback", hitIn[".cs"](line), "a.cs");
});

test("an empty function is no feedback", () => {
  for (const empty of ["function playSound() {}\n", "function playSound() {\n  return;\n}\n"]) {
    lead("no-feedback", hitWith("playSound();") + empty);
  }
  noLead("no-feedback", `${hitWith("playSound();")}function playSound() {\n  pool.next();\n}\n`);
  lead("no-feedback", `${hitIn[".gd"]("play_sound()")}func play_sound():\n\tpass\n`, "a.gd");
});

test("real feedback is still found in every language", () => {
  for (const line of ["playHitSFX();", "sounds[2].play();", "sfx.play(\"hit\");", "flash = 1;",
    "game.shake += 3;", "el.classList.add(\"shake\");", "sprite.setScale(1.2);", "shakeScreen();",
    "el.animate(frames, 200);", "particles.push(spark(x));", "burst(x, y);", "hitStop(0.08);",
    "feel.freeze(0.08);", "gamepad.vibrationActuator?.playEffect(\"dual-rumble\", {});",
    "tweens.add({ targets: p });", "flashTimer = 0.1;"]) noLead("no-feedback", hitWith(line));
  for (const line of ["$HitSound.play()", "$\"Hit Sound\".play()", "$Sparks.emitting = true",
    "get_tree().create_tween().tween_property(a, b, c, d)", "sprite.modulate = Color.RED",
    "Engine.time_scale = 0.05", "Input.start_joy_vibration(0, 1, 1, 0.1)",
    "mat.set_shader_parameter(\"flash_amount\", 1.0)", "hitstop(0.1)", "$Anim.play(\"hit\")"]) {
    noLead("no-feedback", hitIn[".gd"](line), "a.gd");
  }
  for (const line of ["hitSound:Play()", "sparks.Particles:Emit(10)", "Shake.Add(0.3)",
    "local h = Instance.new(\"Highlight\")", "hitStop(0.1, target)", "sound.Playing = true",
    "TweenService:Create(part, info, goal):Play()", "Camera.FieldOfView = 75", "track:Play()"]) {
    noLead("no-feedback", hitIn[".luau"](line), "a.luau");
  }
  for (const line of ["audioSource.PlayOneShot(clip);", "impulse.GenerateImpulse();",
    "animator.SetTrigger(\"Hit\");", "Instantiate(hitParticles, p, q); hitParticles.Play();",
    "StartCoroutine(Freeze());", "Time.timeScale = 0f;", "transform.localScale = big;"]) {
    noLead("no-feedback", hitIn[".cs"](line), "a.cs");
  }
});

const JUMP = "function jump() {\n  if (!onGround) return;\n  playSound();\n}\n";

test("coyote time and buffer count only where they are used for the jump", () => {
  for (const other of ["const COYOTE = 0.1;\n", "log(\"coyote coyote\");\n",
    "const buffer = ctx.createBuffer(1);\nsend(buffer.length);\n",
    "const gracePeriod = 9;\nlogoutAfter(gracePeriod);\n", "vertexBuffer -= 1;\n",
    "if (i < buffer.byteLength) i += 1;\n", "const jumpBufferMax = 1;\n"]) {
    const { leads } = scanned({ "a.js": JUMP + other });
    const found = leads.find((one) => one.rule === "no-forgiveness");
    assert.ok(found, other);
    if (!other.includes("grace")) assert.match(found.text, /no coyote[^,]*, no jump buffer/, other);
  }
  const save = "const gracePeriod = 9;\nlogoutAfter(gracePeriod);\n";
  assert.ok(rulesIn({ "a.js": JUMP, "save.js": save }).includes("no-forgiveness"));
  noLead("no-forgiveness", `${JUMP}let coyoteTime = 0;\ncoyoteTime -= 1;\nlet jumpBuffer = 0;\n`
    + "jumpBuffer -= 1;\n");
  noLead("no-forgiveness", `${JUMP}const help = createJump();\n`);
  const copied = readFileSync(new URL("feel-core.mjs", import.meta.url), "utf8");
  assert.ok(rulesIn({ "a.js": JUMP, "lib/feel-core.js": copied }).includes("no-forgiveness"));
});

const leadsTo = (text, name = "a.js") => scanned({ [name]: text }).leads
  .find((lead) => lead.rule === "no-forgiveness")?.text ?? "";

test("an unrelated grace timer or buffer is no coyote time and no jump buffer", () => {
  for (const other of ["let graceTimer = 3;\nfunction update(dt) {\n  graceTimer -= dt;\n"
    + "  if (graceTimer > 0) blink();\n  if (pressed) jump();\n}\n",
    "let graceTimer = 3;\nif (graceTimer > 0 && onGround) heal();\n",
    "if (graceTimer > 0) {\n  graceTimer -= 1;\n}\njump();\n",
    "const safe = graceTimer > 0;\nif (safe) heal();\n",
    "if (buffer > 0) flush();\nbuffer -= 1;\n"]) {
    assert.match(leadsTo(JUMP + other), /no coyote time found, no jump buffer found/, other);
  }
  const shield = "function jump() {\n  if (graceTimer > 0) return;\n  if (!onGround) return;\n"
    + "  playSound();\n}\n";
  assert.match(leadsTo(shield), /no coyote time found/);
});

test("a real coyote timer is recognized, whatever it is called", () => {
  const jump = "function jump() {\n  playSound();\n}\n";
  for (const real of ["if (onGround || graceTimer > 0) jump();\n",
    "if (\n  onGround ||\n  graceTimer > 0\n) {\n  jump();\n}\n",
    "const canLeave = onGround || graceTimer > 0;\nif (pressed && canLeave) {\n  jump();\n}\n",
    "function canLeave() {\n  return onGround || graceTimer > 0;\n}\nif (canLeave()) jump();\n",
    "if (onGround) coyoteTimer = 0.1;\nif (coyoteTimer > 0) jump();\n"]) {
    assert.doesNotMatch(leadsTo(jump + real), /coyote/, real);
    assert.match(leadsTo(jump + real), /no jump buffer/, real);
  }
  const guard = "function jump() {\n  if (!onGround && graceTimer <= 0) return;\n"
    + "  playSound();\n}\n";
  assert.doesNotMatch(leadsTo(guard), /coyote/);
  const gd = "func jump():\n\t$Jump.play()\nfunc _physics_process(delta):\n\tif is_on_floor() "
    + "or grace_left > 0.0:\n\t\tvelocity.y = -400\n";
  assert.doesNotMatch(leadsTo(gd, "a.gd"), /coyote/);
  const luau = "local function jump()\n\tsound:Play()\nend\nif grounded or graceTime > 0 then\n"
    + "\tjump()\nend\n";
  assert.doesNotMatch(leadsTo(luau, "a.luau"), /coyote/);
  const cs = "class A\n{\n    void Jump()\n    {\n        source.Play();\n    }\n"
    + "    void Update()\n    {\n        if (isGrounded || graceTimer > 0f)\n        {\n"
    + "            Jump();\n        }\n    }\n}\n";
  assert.doesNotMatch(leadsTo(cs, "a.cs"), /coyote/);
});

test("a setting nobody reads and a blinking time are no limit", () => {
  const shake = hitWith("addTrauma(0.3);");
  lead("no-reduced-motion", `${shake}const settings = { reducedMotion: false };\n`);
  lead("no-reduced-motion", `${shake}settings.reducedMotion = true;\n`);
  noLead("no-reduced-motion", `${shake}if (settings.reducedMotion) stop();\n`);
  const css = "@media (prefers-reduced-motion: reduce) { a { transition: none } }";
  assert.ok(rulesIn({ "a.js": shake, "a.html": css }).includes("no-reduced-motion"));
  const flash = hitWith("game.flash = 1;");
  for (const other of ["const FLASH_INTERVAL = 0.1;\nwait(FLASH_INTERVAL);\n",
    "let flashlightCooldown = 1;\nflashlightCooldown -= 1;\n", "const flashGap = 0.34;\n"]) {
    lead("flash-unlimited", flash + other);
  }
  noLead("flash-unlimited", `${flash}const flashGap = 0.34;\nif (now - last < flashGap) skip();\n`);
  noLead("flash-unlimited", hitWith("flashlight.toggle();"));
});

test("a repeated text is no check for a repeated key", () => {
  const handler = (line) => `addEventListener("keydown", (e) => {\n  ${line}\n  jump();\n});\n`;
  lead("key-repeat", handler("log(\"-\".repeat(3));"));
  lead("key-repeat", handler("repeatCount += 1;"));
  noLead("key-repeat", handler("if (e.repeat) return;"));
});

test("the code written out in the references is recognized", () => {
  const blocks = (name, language) => [...readFileSync(new URL(`../references/${name}.md`,
    import.meta.url), "utf8").matchAll(new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\`\`\``, "g"))]
    .map((found) => found[1]);
  const written = { godot: ["gdscript", ".gd"], unity: ["csharp", ".cs"] };
  for (const [name, [language, end]] of Object.entries(written)) {
    const files = blocks(name, language).map((text, index) => [`${index}${end}`, text]);
    const { leads } = scanned(Object.fromEntries(files));
    const expected = ["no-feedback", "no-reduced-motion", "speed-literal"]; // parts of a game only
    assert.deepEqual(leads.filter(({ rule }) => !expected.includes(rule)), [], name);
  }
});

test("every rule has a planted fault", () => {
  assert.deepEqual(Object.keys(PLANTED).sort(), Object.keys(RULES).sort());
});

test("Godot's own timer is judged by its last argument", () => {
  const freeze = (timer) => ({ "stop.gd": `func freeze():
	$HitSound.play()
	Engine.time_scale = 0.05
	await get_tree().create_timer(${timer}).timeout
	Engine.time_scale = normal_speed
` });
  assert.deepEqual(rulesIn(freeze("0.1, true, false, true")), []);
  assert.deepEqual(rulesIn(freeze("0.1")), ["scaled-wait"]);
});

test("a lead names the file and the line", () => {
  const { leads } = scanned({ "a.js": "const x = 1;\n\nfunction attack() {\n  swingAt(x);\n}\n" });
  assert.deepEqual(leads.map(({ file, line }) => `${file}:${line}`), ["a.js:3"]);
  assert.match(leads[0].text, /attack in attack/);
});

test("a comment is no feedback, a caller's feedback counts", () => {
  const body = (more) => `function hit() {\n  hp -= 1; // play the sound here\n}\n${more}`;
  assert.deepEqual(rulesIn({ "a.js": body("") }), ["no-feedback"]);
  const caller = body("function strike() {\n  hit();\n  playSound();\n}\n");
  assert.deepEqual(rulesIn({ "a.js": caller }), []);
});

test("an event nobody listens to is neither a lead nor feedback", () => {
  const { leads, moments } = scanned({ "a.gd": "func die():\n\tdied.emit()\n" });
  assert.deepEqual(leads, []);
  assert.deepEqual(moments[0].unheard, ["died"]);
});

test("the command: exit codes, folders left out, a link", () => {
  const folder = mkdtempSync(join(tmpdir(), "scan \u00fc "));
  const run = (...given) => spawnSync(process.execPath, given, { encoding: "utf8" });
  const write = (name, text) => {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  };
  try {
    assert.equal(run(SCRIPT).status, 2);
    write("notes.js", "const a = 1;\n");
    const empty = run(SCRIPT, folder);
    assert.equal(empty.status, 2);
    assert.match(empty.stdout, /^NOT RUN/);
    write("game.js", BROWSER["game.js"]);
    write("node_modules/lib/a.js", "function attack() {\n  x();\n}\n");
    const clean = run(SCRIPT, folder, "--all");
    assert.equal(clean.status, 0, clean.stdout);
    assert.match(clean.stdout, /^NO LEADS[\s\S]*jump has sound/);
    write("more.js", "function attack() {\n  x();\n}\n");
    write("packed.js", `var a=${"1+".repeat(2000)}1;`);
    const found = run(SCRIPT, folder);
    assert.equal(found.status, 1);
    assert.match(found.stdout, /more\.js:1 {2}no-feedback[\s\S]*left out: 1 files/);
    symlinkSync(SCRIPT, join(folder, "link.mjs"));
    assert.equal(run(join(folder, "link.mjs"), join(folder, "game.js")).status, 0);
    write("sends.gd", "func die():\n\tdied.emit()\n");
    const unheard = run(SCRIPT, join(folder, "sends.gd"));
    assert.equal(unheard.status, 2); // nobody can tell from the code: that is no clean result
    assert.match(unheard.stdout, /^CANNOT TELL/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
