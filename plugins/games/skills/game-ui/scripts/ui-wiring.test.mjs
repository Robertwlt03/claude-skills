// Tests ui-wiring.mjs on small projects, one planted fault at a time.
//
// Start:  node --test ui-wiring.test.mjs
// Needs:  Node 22 or later. Writes into the system's temporary folder and deletes it again.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { wiring } from "./ui-wiring.mjs";

const script = fileURLToPath(new URL("ui-wiring.mjs", import.meta.url));

// Writes the files into a folder with a space and an umlaut in its name, and hands it over.
function inProject(files, look) {
  const outer = mkdtempSync(join(tmpdir(), "ui-wiring-"));
  const root = join(outer, "Mein Men\u00fc");
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), typeof text === "string" ? text : JSON.stringify(text));
  }
  try {
    return look(root);
  } finally {
    rmSync(outer, { recursive: true });
  }
}
const judge = (files) => inProject(files, wiring);
const leads = (files) => judge(files).failures.map(({ file, message }) => `${file} ${message}`);

// Roblox ------------------------------------------------------------------------------------------

const part = ($className, $properties, children = {}) => ({ $className, $properties, ...children });
const tree = (shop = {}) => ({
  name: "Game",
  tree: {
    $className: "DataModel",
    StarterGui: {
      Hud: part("ScreenGui", {}, {
        Coins: part("TextLabel", { Text: "0" }),
        Title: part("TextLabel", { Text: "Inventory" }),
        Shop: part("Frame", { Visible: false }, { Close: part("TextButton", { Text: "X" }) }),
        ...shop,
      }),
    },
  },
});
const HUD = `
local player = game:GetService("Players").LocalPlayer
local hud = player:WaitForChild("PlayerGui")
	:WaitForChild("Hud")
local coins = hud:WaitForChild("Coins") :: TextLabel
local shop: Frame = hud:WaitForChild("Shop")
coins.Text = "5"
shop.Visible = not shop.Visible
shop:WaitForChild("Close").Activated:Connect(function() shop.Visible = false end)
player.Character:WaitForChild("Humanoid") -- hud:WaitForChild("Comment")
`;
const roblox = (code = HUD, parts) => ({
  "default.project.json": tree(parts),
  "src/client/Hud.client.luau": code,
});

test("Roblox: a connected interface is a pass", () => {
  const result = judge(roblox());
  assert.deepEqual([result.verdict, result.failures, result.notRun], ["PASS", [], []]);
  assert.deepEqual([result.passed, result.total], [7, 7]);
  assert.match(result.notes.join(), /1 lookup\(s\) outside the interface/);
});

test("Roblox: a name that no file has", () => {
  const found = leads(roblox(HUD.replace('"Close"', '"CloseButton"')));
  assert.equal(found.length, 1);
  assert.match(found[0], /^src\/client\/Hud\.client\.luau:9 lead: name-missing .*"CloseButton"/);
});

test("Roblox: a label nobody writes to, a plain title left alone", () => {
  const found = leads(roblox(HUD.replace('coins.Text = "5"', "print(coins.Text)")));
  assert.equal(found.length, 1);
  assert.match(found[0], /label-unwritten {2}Coins shows a placeholder/);
});

test("Roblox: a panel nobody opens, and one that is only ever closed", () => {
  const closed = leads(roblox(HUD.replace("shop.Visible = not shop.Visible", "")));
  assert.match(closed.join(), /panel-unopened {2}Shop starts hidden, and the code only ever hides/);
  assert.equal(closed.length, 1);
  const extra = { Bag: part("Frame", { Visible: { Bool: false } }) };
  const never = leads(roblox(HUD, extra));
  assert.equal(never.length, 1);
  assert.match(never[0], /panel-unopened {2}Bag starts hidden, and no code opens it/);
});

test("Roblox: names made at run time are not judged", () => {
  const made = `${HUD}
for i = 1, 3 do local slot = Instance.new("Frame") slot.Name = "Slot" .. i end
hud:WaitForChild("Slot2")
hud:WaitForChild(name)`;
  const result = judge(roblox(made));
  assert.equal(result.verdict, "NOT RUN");
  assert.deepEqual(result.failures, []);
  assert.match(result.notRun[0], /"Slot2" may be made at run time from "Slot"/);
  assert.match(result.notRun[1], /looks up a name made at run time/);
  const window = judge(roblox(`${HUD}\nmanager(shop)`.replace("shop.Visible = not", "x = ")));
  assert.match(window.notRun.join(), /Shop starts hidden and is handed on/);
});

test("Roblox: a window manager that opens by name counts", () => {
  const code = HUD.replace("shop.Visible = not shop.Visible", 'windows:open("Shop")');
  assert.equal(judge(roblox(code)).verdict, "PASS");
});

test("Roblox: an interface saved as rbxmx, as model.json, or only in Studio", () => {
  const item = (type, name, more) =>
    `<Item class="${type}"><Properties><string name="Name">${name}</string>${more}</Properties>`;
  const xml = `<roblox>${item("ScreenGui", "Hud", "")}
${item("TextLabel", "Coins", '<string name="Text">0</string>')}</Item>
${item("Frame", "Shop", '<bool name="Visible">false</bool>')}
${item("TextButton", "Close", "")}</Item></Item></Item></roblox>`;
  const code = { "src/Hud.client.luau": HUD };
  assert.equal(judge({ ...code, "gui/Hud.rbxmx": xml }).verdict, "PASS");
  const silent = HUD.replace('coins.Text = "5"', "");
  const found = leads({ "src/Hud.client.luau": silent, "gui/Hud.rbxmx": xml });
  assert.match(found.join(), /^gui\/Hud\.rbxmx:2 lead: label-unwritten {2}Coins/);
  const children = [
    { Name: "Coins", ClassName: "TextLabel", Properties: { Text: "0" } },
    { Name: "Shop", ClassName: "Frame", Properties: { Visible: false },
      Children: [{ Name: "Close", ClassName: "TextButton" }] },
  ];
  const model = { ClassName: "ScreenGui", Children: children };
  assert.equal(judge({ ...code, "gui/Hud.model.json": model }).verdict, "PASS");
  const studio = judge({ ...code, "place.rbxl": "binary" });
  assert.equal(studio.verdict, "NOT RUN");
  assert.match(studio.notRun.join(), /no interface is in the files[^]*place\.rbxl cannot be read/);
});

// Browser -----------------------------------------------------------------------------------------

const PAGE = `<!doctype html>
<body>
  <!-- <p id="old">0</p> -->
  <span id="coins">0</span> <h1 id="title">Arena</h1>
  <button id="open-shop" class="main">Shop</button>
  <dialog id="shop"><button class="close">Close</button></dialog>
  <div id="help" popover>Help</div><button popovertarget="help">?</button>
  <script>document.querySelector(".main").focus();</script>
  <script src="hud.js"></script>
</body>`;
const PLAY = `
const $ = (q, root = document) => root.querySelector(q);
const ui = { coins: document.getElementById("coins") };
const shop = $("#shop");
ui.coins.textContent = 5; // document.getElementById("comment")
$("#open-shop").addEventListener("click", () => shop.showModal());
$(".close", shop).addEventListener("click", () => shop.close());
`;
const page = (code = PLAY, html = PAGE) => ({ "index.html": html, "hud.js": code });

test("browser: a connected interface is a pass", () => {
  const result = judge(page());
  assert.deepEqual([result.verdict, result.failures, result.notRun], ["PASS", [], []]);
});

test("browser: a name that no file has", () => {
  const found = leads(page(PLAY.replace('"#open-shop"', '"#shop-open"')));
  assert.deepEqual(found.length, 1);
  assert.match(found[0], /^hud\.js:6 lead: name-missing {2}looks up "#shop-open"/);
  const inPage = leads(page(PLAY, PAGE.replace('(".main")', '(".mian")')));
  assert.match(inPage.join(), /^index\.html:8 lead: name-missing {2}looks up "\.mian"/);
});

test("browser: a label nobody writes to", () => {
  const found = leads(page(PLAY.replace("ui.coins.textContent = 5;", "")));
  assert.equal(found.length, 1);
  assert.match(found[0], /^index\.html:4 lead: label-unwritten {2}#coins/);
});

test("browser: a value of the same name is not the label", () => {
  const silent = PLAY.replace("ui.coins.textContent = 5;", "state.coins += 5; save(state.coins);")
    .replace('coins: document.getElementById("coins")', "");
  assert.match(leads(page(silent)).join(), /label-unwritten {2}#coins/);
});

test("browser: a panel nobody opens", () => {
  const found = leads(page(PLAY.replace("shop.showModal()", "{}")));
  assert.equal(found.length, 1);
  assert.match(found[0], /panel-unopened {2}#shop starts hidden, and the code only ever hides it/);
  const help = leads(page(PLAY, PAGE.replace('popovertarget="help"', "")));
  assert.match(help.join(), /panel-unopened {2}#help starts hidden, and no code opens it/);
  const hides = (attributes) => PAGE.replace('<h1 id="title"', `<h1 id="title" ${attributes}`);
  for (const way of ["hidden", 'style="display: none"', 'class="hidden"']) {
    assert.match(leads(page(PLAY, hides(way))).join(), /#title starts hidden/, way);
  }
});

test("browser: every usual way to open a panel counts", () => {
  const ways = [
    "title.hidden = false", 'title.removeAttribute("hidden")', 'title.classList.remove("hidden")',
    'title.style.display = "block"', 'document.querySelector("#title").hidden = !on',
    'showPanel("title")',
  ];
  const html = PAGE.replace('<h1 id="title"', '<h1 id="title" hidden');
  for (const way of ways) assert.deepEqual(leads(page(`${PLAY}\n${way};`, html)), [], way);
  assert.equal(leads(page(`${PLAY}\ntitle.hidden = true;`, html)).length, 1);
});

test("browser: names made at run time are not judged", () => {
  const made = `${PLAY}
bag.innerHTML = \`<i id="slot-\${n}"></i>\`;
document.getElementById("slot-3").focus();
document.getElementById(\`tab-\${n}\`).focus();`;
  const result = judge(page(made));
  assert.equal(result.verdict, "NOT RUN");
  assert.deepEqual(result.failures, []);
  assert.match(result.notRun.join(), /"#slot-3" may be made at run time from "#slot-"/);
  assert.match(result.notRun.join(), /it begins with "#tab-"/);
  const helper = judge(page(PLAY.replace("shop.showModal()", "manager.push(shop)")));
  assert.match(helper.notRun.join(), /#shop starts hidden and is handed on/);
});

test("Roblox: an empty entry among the children is skipped", () => {
  const shop = { className: "Frame", name: "Shop", properties: { Visible: false } };
  const files = { "src/Hud.model.json": { className: "ScreenGui", children: [null, 5, shop] } };
  assert.match(leads(files).join(), /panel-unopened {2}Shop/);
});

// The command line --------------------------------------------------------------------------------

test("the command line: exit codes, and nothing is written unless it is asked for", () => {
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  inProject(page(), (root) => {
    const out = join(root, "checks");
    const good = run(root);
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /^PASS {2}ui-wiring {2}\d+\/\d+\n/);
    assert.equal(existsSync(out), false);
    writeFileSync(join(root, "hud.js"), 'document.getElementById("gone")');
    assert.equal(run(root, "--out", out).status, 1);
    const saved = JSON.parse(readFileSync(join(out, "check-result.json"), "utf8"));
    assert.equal(saved.verdict, "FAIL");
    assert.equal(run(root, "--out").status, 2);
  });
  inProject({ "readme.md": "x" }, (root) => {
    const { status, stdout } = run(root);
    assert.equal(status, 2);
    assert.match(stdout, /^NOT RUN[^]*no interface was found/);
  });
  for (const [name, text] of [["a.project.json", "{"], ["a.model.json", "null"]]) {
    inProject({ [name]: text }, (root) => {
      const out = join(root, "checks");
      const { status, stdout } = run(root, "--out", out);
      assert.equal(status, 2);
      assert.match(stdout, new RegExp(`^NOT RUN[^]*${name.replaceAll(".", "\\.")} cannot be read`));
      const saved = JSON.parse(readFileSync(join(out, "check-result.json"), "utf8"));
      assert.equal(saved.verdict, "NOT RUN");
    });
  }
  assert.equal(run().status, 2);
  assert.equal(run("no-such-folder").status, 2);
});
