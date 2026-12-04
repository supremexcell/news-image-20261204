#!/usr/bin/env node
// news-image-20261204 — entry program.
//
// Copies the pre-rendered 4 December 2026 world-news image (entry.png,
// drawn by the Python generator in this repository) into the directory
// make.fun tells us to write to, then proves the copy is byte-identical
// to the source by comparing SHA-256 digests.
//
// Node 22, standard library only, no network. Deterministic: the same
// input bytes always produce the same output bytes.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const target = join(outDir, "entry.png");

// Make sure the destination directory exists. We only ever create the
// directory itself — we never remove it (the grader mounts it read-only
// from above, so deleting it fails with EACCES; see NusaStat, 26 Nov).
mkdirSync(outDir, { recursive: true });

const before = readFileSync(source);

// Reject anything that is not a real PNG of the expected size before we
// copy it: bad signature, or an IHDR that is not 1024x1024.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (before.length < 33 || !before.subarray(0, 8).equals(PNG_SIGNATURE)) {
  throw new Error("entry.png is not a PNG file (bad signature)");
}
const ihdrType = before.subarray(12, 16).toString("ascii");
if (ihdrType !== "IHDR") {
  throw new Error(`entry.png has no IHDR chunk (found ${ihdrType})`);
}
const width = before.readUInt32BE(16);
const height = before.readUInt32BE(20);
if (width !== 1024 || height !== 1024) {
  throw new Error(`entry.png is ${width}x${height}, expected 1024x1024`);
}

// The brief caps the image at 1 MiB. Refuse loudly instead of shipping
// an entry the grader would reject for size.
const ONE_MIB = 1024 * 1024;
if (before.length > ONE_MIB) {
  throw new Error(
    `entry.png is ${before.length} bytes, over the 1 MiB limit (${ONE_MIB})`,
  );
}

const digestBefore = createHash("sha256").update(before).digest("hex");

copyFileSync(source, target);

const after = readFileSync(target);
const digestAfter = createHash("sha256").update(after).digest("hex");

if (digestBefore !== digestAfter) {
  throw new Error(
    `entry.png copy mismatch: source ${digestBefore} != output ${digestAfter}`,
  );
}

const size = statSync(target).size;
console.log(`wrote ${target} (${size} bytes, sha256 ${digestAfter})`);
