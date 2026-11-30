const { createRequire } = require("node:module");
const { resolve } = require("node:path");

const packageRequire = createRequire(resolve(process.cwd(), "package.json"));

// Next >= 16.4 split the image optimizer into submodules; older versions export
// everything from next/dist/server/image-optimizer.
const loadImageOptimizer = () => {
  try {
    const { getSharp, optimizeImage } = packageRequire(
      "next/dist/server/image-optimizer/transform",
    );
    const { detectContentType } = packageRequire(
      "next/dist/server/image-optimizer/detect-content-type",
    );
    return { detectContentType, getSharp, optimizeImage };
  } catch (error) {
    if (error?.code !== "MODULE_NOT_FOUND") throw error;
    return packageRequire("next/dist/server/image-optimizer");
  }
};

const { detectContentType, getSharp, optimizeImage } = loadImageOptimizer();
for (const [name, fn] of Object.entries({ detectContentType, getSharp, optimizeImage })) {
  if (typeof fn !== "function") {
    throw new Error(`Could not find Next's ${name}(); its internal image-optimizer layout changed again.`);
  }
}

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const verifyNextSharp = async () => {
  const sharp = getSharp(undefined, undefined);

  if (!sharp.versions.sharp.startsWith("0.35.")) {
    throw new Error(
      `Next loaded vulnerable sharp ${sharp.versions.sharp}; expected the secured 0.35.x resolution.`,
    );
  }

  const optimizedImage = await optimizeImage({
    buffer: onePixelPng,
    contentType: "image/png",
    quality: 75,
    width: 1,
  });
  const contentType = await detectContentType(optimizedImage);
  if (contentType !== "image/png") {
    throw new Error(
      `Next image optimization returned ${contentType ?? "an unknown format"} instead of image/png.`,
    );
  }
};

void verifyNextSharp().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
