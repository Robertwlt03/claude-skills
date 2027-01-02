// Checks check-site.mjs on a page that is right and on the same page with typical mistakes.
//
// Start:  node --test scripts/check-site.test.mjs
// Needs:  Node 18 or later.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check, phoneShown, timeShown } from "./check-site.mjs";

const business = {
  "@context": "https://schema.org",
  "@type": "Bakery",
  name: "Brot & Korn",
  telephone: "+49 89 1234567",
  address: { "@type": "PostalAddress", streetAddress: "Lindenweg 5", postalCode: "86152",
    addressLocality: "Augsburg", addressCountry: "DE" },
  openingHoursSpecification: [
    { dayOfWeek: ["Monday"], opens: "07:00", closes: "18:00" },
    { dayOfWeek: "Saturday", opens: "00:00", closes: "23:59" },
    { dayOfWeek: "Sunday", opens: "00:00", closes: "00:00" },
  ],
};

const page = (data, body) => `<!doctype html><html lang="de"><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brot &amp; Korn – Backhaus in Augsburg</title>
<meta name="description" content="Brot aus Augsburg">
<script type="application/ld+json">${JSON.stringify(data)}</script>
</head><body>${body}</body></html>`;

const goodBody = `<h1>Brot &amp; Korn</h1><address>Lindenweg 5<br>86152 Augsburg</address>
<table><tr><td><a href="tel:+49891234567">089 1234567</a></td><td>12 Uhr</td></tr></table>
<p>Montag 7:00–18:00 Uhr, Samstag rund um die Uhr, Sonntag geschlossen</p>
<p>[TODO PHOTO: Foto der Theke]</p>`;

test("a page whose markup matches its text passes", () => {
  const { problems, placeholders } = check(page(business, goodBody));
  assert.deepEqual(problems, []);
  assert.deepEqual(placeholders, ["PHOTO"]);
});

test("markup that the text does not show fails", () => {
  const body = goodBody.replace("Lindenweg 5", "Lindenw. 5").replace("7:00", "8:00");
  const { problems } = check(page(business, body));
  assert.ok(problems.some((p) => p.startsWith("streetAddress")));
  assert.ok(problems.some((p) => p.includes("07:00")));
});

test("a placeholder in the markup, a wrong tel link and a font host fail", () => {
  const data = { ...business, email: "[TODO EMAIL: Adresse]" };
  const body = goodBody.replace("tel:+49891234567", "tel:+49891234568")
    + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">';
  const { problems } = check(page(data, body));
  assert.ok(problems.some((p) => p.includes("placeholder")));
  assert.ok(problems.some((p) => p.startsWith("no tel: link")));
  assert.ok(problems.some((p) => p.includes("fonts.googleapis.com")));
});

test("an empty description, a placeholder link and a font in the stylesheet fail", () => {
  const html = page(business, `${goodBody}<a href="[TODO LEGAL: Impressum]">Impressum</a>`)
    .replace('content="Brot aus Augsburg"', 'content=""');
  const css = "@import url('https://fonts.googleapis.com/css2?family=Inter');";
  const { problems } = check(html, css);
  assert.ok(problems.includes("no meta description"));
  assert.ok(problems.some((p) => p.startsWith("a placeholder in the title")));
  assert.ok(problems.some((p) => p === "CSS loads from another host: fonts.googleapis.com"));
});

test("phone and time formats", () => {
  assert.ok(phoneShown("+49 89 1234567", "Ruf an: 089 / 123 45 67"));
  assert.ok(phoneShown("+49 89 1234567", "+49 89 1234567"));
  assert.ok(!phoneShown("+49 89 1234567", "089 7654321"));
  assert.ok(timeShown("07:00", "ab 7.00 Uhr"));
  assert.ok(!timeShown("07:00", "17:00"));
});

test("a page with neither address nor phone passes only while both are open placeholders", () => {
  const { telephone, address, ...rest } = business;
  const open = "<h1>Brot &amp; Korn</h1><p>[TODO ADDRESS: Adresse] [TODO PHONE: Telefonnummer]</p>"
    + "<p>Montag 7:00–18:00 Uhr, Samstag rund um die Uhr, Sonntag geschlossen</p>";
  const missing = "no JSON-LD node with the business's address or telephone";
  assert.ok(!check(page(rest, open)).problems.includes(missing));
  assert.ok(check(page(rest, open.replace("[TODO PHONE", "[X"))).problems.includes(missing));
});

test("started through a link it does the same as started directly", () => {
  const dir = mkdtempSync(join(tmpdir(), "link-test-"));
  try {
    const here = fileURLToPath(new URL(".", import.meta.url));
    symlinkSync(here, join(dir, "linked"), "junction");
    const run = (folder) => {
      const script = join(folder, "check-site.mjs");
      const { status, stderr } = spawnSync(process.execPath, [script], { encoding: "utf8" });
      return { status, stderr };
    };
    const direct = run(here);
    assert.equal(direct.status, 2);
    assert.deepEqual(run(join(dir, "linked")), direct);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
