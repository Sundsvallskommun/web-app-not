// Verifies that the sharp Next would load is a non-vulnerable release and that its native
// binaries work in this environment (in CI: the runtime image, as an arbitrary UID).
// Resolves sharp the way Next does, without reaching into Next's private internals.
const { createRequire } = require("node:module");
const { resolve } = require("node:path");

const MINIMUM_SHARP_MINOR = 35; // sharp 0.34.x is vulnerable with no patched release.

const appRequire = createRequire(resolve(process.cwd(), "package.json"));
const nextRequire = createRequire(appRequire.resolve("next/package.json"));
const sharp = nextRequire("sharp");

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const verifyNextSharp = async () => {
  const sharpVersion = sharp.versions.sharp;
  const [major, minor] = sharpVersion.split(".").map(Number);
  if (major === 0 && minor < MINIMUM_SHARP_MINOR) {
    throw new Error(`Next resolves vulnerable sharp ${sharpVersion}; expected 0.${MINIMUM_SHARP_MINOR} or newer.`);
  }

  const resized = await sharp(onePixelPng).resize(1).png({ quality: 75 }).toBuffer();
  const { format } = await sharp(resized).metadata();
  if (format !== "png") {
    throw new Error(`sharp ${sharpVersion} returned ${format ?? "an unknown format"} instead of png.`);
  }
};

void verifyNextSharp().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
