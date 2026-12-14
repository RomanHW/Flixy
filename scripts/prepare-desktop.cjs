const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const projectDirectory = path.resolve(__dirname, "..");
const standaloneDirectory = path.join(projectDirectory, ".next", "standalone");
const desktopRuntimeDirectory = path.join(projectDirectory, ".next", "desktop-runtime");
const staticDirectory = path.join(projectDirectory, ".next", "static");
const publicDirectory = path.join(projectDirectory, "public");
const iconSource = path.join(publicDirectory, "icon.svg");
const iconOutput = path.join(projectDirectory, ".next", "flixy.ico");

for (const requiredPath of [path.join(standaloneDirectory, "server.js"), staticDirectory, publicDirectory, iconSource]) {
  if (!fs.existsSync(requiredPath)) {
    throw new Error(`Missing desktop build input: ${requiredPath}. Run next build first.`);
  }
}

fs.cpSync(staticDirectory, path.join(standaloneDirectory, ".next", "static"), { recursive: true });
fs.cpSync(publicDirectory, path.join(standaloneDirectory, "public"), { recursive: true });
fs.rmSync(desktopRuntimeDirectory, { recursive: true, force: true });
fs.cpSync(standaloneDirectory, desktopRuntimeDirectory, { recursive: true });
fs.renameSync(
  path.join(desktopRuntimeDirectory, "node_modules"),
  path.join(desktopRuntimeDirectory, "runtime_modules"),
);

async function writeWindowsIcon() {
  const svg = fs.readFileSync(iconSource);
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = await Promise.all(
    sizes.map((size) => sharp(svg).resize(size, size).png().toBuffer()),
  );
  const directorySize = 6 + sizes.length * 16;
  const imageDataSize = pngs.reduce((total, png) => total + png.length, 0);
  const icon = Buffer.alloc(directorySize + imageDataSize);

  icon.writeUInt16LE(0, 0);
  icon.writeUInt16LE(1, 2);
  icon.writeUInt16LE(sizes.length, 4);

  let imageOffset = directorySize;
  sizes.forEach((size, index) => {
    const entryOffset = 6 + index * 16;
    const png = pngs[index];
    icon[entryOffset] = size === 256 ? 0 : size;
    icon[entryOffset + 1] = size === 256 ? 0 : size;
    icon.writeUInt16LE(1, entryOffset + 4);
    icon.writeUInt16LE(32, entryOffset + 6);
    icon.writeUInt32LE(png.length, entryOffset + 8);
    icon.writeUInt32LE(imageOffset, entryOffset + 12);
    png.copy(icon, imageOffset);
    imageOffset += png.length;
  });

  fs.writeFileSync(iconOutput, icon);
}

writeWindowsIcon().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
