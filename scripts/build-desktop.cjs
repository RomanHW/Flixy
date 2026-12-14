const { spawnSync } = require("node:child_process");
const path = require("node:path");

const projectDirectory = path.resolve(__dirname, "..");

if (process.platform !== "win32") {
  throw new Error("The Windows installer must be built on Windows.");
}

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, {
    cwd: projectDirectory,
    env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status || 1;
    return false;
  }
  return true;
}

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  throw new Error("Run this build through `npm run desktop:installer` so npm can be located.");
}

const buildEnvironment = { ...process.env, NEXT_PUBLIC_TMDB_API_KEY: "" };
const steps = [
  [process.execPath, [path.join(projectDirectory, "node_modules", "next", "dist", "bin", "next"), "build"], buildEnvironment],
  [process.execPath, [npmCli, "install", "--prefix", "electron-app"], process.env],
  [process.execPath, [path.join(projectDirectory, "scripts", "prepare-desktop.cjs")], process.env],
  [process.execPath, [path.join(projectDirectory, "node_modules", "electron-builder", "cli.js"), "--projectDir", "electron-app", "--win", "nsis"], process.env],
];

try {
  for (const [command, args, env] of steps) {
    if (!run(command, args, env)) break;
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
