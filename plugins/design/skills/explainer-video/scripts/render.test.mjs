// Checks render.mjs: its arguments, and a short page rendered to stills and to an MP4.
//
// Start:  node --test scripts/render.test.mjs
// Needs:  Node 22 or later; the rendering tests also Chrome and ffmpeg, and skip without them.

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parse, render } from "./render.mjs";

const template = fileURLToPath(new URL("../references/template.html", import.meta.url));
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

test("arguments are read and checked", () => {
  const options = parse(["v.html", "v.mp4", "--size", "1080x1920", "--fps", "25"]);
  assert.deepEqual([options.width, options.height, options.fps, options.stills],
    [1080, 1920, 25, false]);
  assert.deepEqual(parse(["v.html", "out/", "--at", "0,2.5"]).at, [0, 2.5]);
  assert.throws(() => parse(["v.html", "out/"]), /--at/);
  assert.throws(() => parse(["v.html", "out/", "--at", "2,"]), /--at/);
  assert.throws(() => parse(["v.html", "v.mov"]), /\.mp4/);
  assert.equal(parse(["v.html", "V.MP4"]).stills, false);
  assert.throws(() => parse(["v.html", "v.mp4", "--size", "1081x1920"]), /even/);
  assert.throws(() => parse(["v.html", "v.mp4", "--fps", "0"]), /--fps/);
  assert.throws(() => parse(["v.html"]), /usage/);
});

test("stills differ while a scene moves and hold still once it is done", async () => {
  const dir = mkdtempSync(join(tmpdir(), "render-test-"));
  try {
    const result = await render(
      parse([template, dir, "--at", "4.1,4.4,9,9.9", "--size", "640x360"]));
    assert.equal(result.duration, 14);
    const [a, b, c, d] = result.files.map((file) => readFileSync(file));
    assert.notDeepEqual(a, b, "a moving scene changes between frames");
    assert.deepEqual(c, d, "a finished scene holds still");
    await assert.rejects(render(parse([template, dir, "--at", "14"])), /past the end/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a page without seek is refused", async () => {
  const dir = mkdtempSync(join(tmpdir(), "render-test-"));
  try {
    writeFileSync(join(dir, "plain.html"), "<!doctype html><p>no seek</p>");
    await assert.rejects(render(parse([join(dir, "plain.html"), dir, "--at", "0"])), /seek/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the MP4 has the page's length, size and a format every player reads",
  { skip: !hasFfmpeg && "ffmpeg is not installed" }, async () => {
    const dir = mkdtempSync(join(tmpdir(), "render-test-"));
    try {
      const out = join(dir, "v.mp4");
      await render(parse([template, out, "--size", "320x568", "--fps", "10"]));
      mkdirSync(join(dir, "taken.mp4")); // ffmpeg cannot write over a folder
      await assert.rejects(render(parse([template, join(dir, "taken.mp4"), "--fps", "1"])),
        /ffmpeg stopped/);
      const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v",
        "-show_entries", "stream=codec_name,width,height,pix_fmt,nb_frames", "-of", "csv=p=0",
        out], { encoding: "utf8" }).trim();
      assert.equal(probe, "h264,320,568,yuv420p,140");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

test("started through a link it does the same as started directly", () => {
  const dir = mkdtempSync(join(tmpdir(), "link-test-"));
  try {
    const here = fileURLToPath(new URL(".", import.meta.url));
    symlinkSync(here, join(dir, "linked"), "junction");
    const run = (folder) => {
      const script = join(folder, "render.mjs");
      const { status, stderr } = spawnSync(process.execPath, [script], { encoding: "utf8" });
      return { status, stderr };
    };
    const direct = run(here);
    assert.equal(direct.status, 1);
    assert.deepEqual(run(join(dir, "linked")), direct);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
