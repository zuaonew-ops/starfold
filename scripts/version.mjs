#!/usr/bin/env node
// Keep every version field in the repository in step and bump the patch
// version before a release build. Usage:
//   node scripts/version.mjs show
//   node scripts/version.mjs patch [--dry-run]
//   node scripts/version.mjs minor|major [--dry-run]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const command = args.find((arg) => !arg.startsWith("-")) ?? "patch";
const dryRun = args.includes("--dry-run");

const paths = {
  package: "package.json",
  packageLock: "package-lock.json",
  cargoToml: "src-tauri/Cargo.toml",
  cargoLock: "src-tauri/Cargo.lock",
};

const read = (path) => readFileSync(join(root, path), "utf8");
const write = (path, contents) => {
  if (!dryRun) writeFileSync(join(root, path), contents);
};

function cargoTomlVersion(text) {
  return /^version = "([^"]+)"/m.exec(text)?.[1] ?? null;
}

function cargoLockVersion(text) {
  return /\[\[package\]\]\r?\nname = "starfold"\r?\nversion = "([^"]+)"/.exec(text)?.[1] ?? null;
}

function nextVersion(current, kind) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(current);
  if (!match) throw new Error("Unsupported version format: " + current);
  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);
  if (kind === "major") {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (kind === "minor") {
    minor += 1;
    patch = 0;
  } else if (kind === "patch") {
    patch += 1;
  } else {
    throw new Error("Unknown bump kind: " + kind);
  }
  return major + "." + minor + "." + patch;
}

const packageText = read(paths.package);
const packageJson = JSON.parse(packageText);
const packageLockText = read(paths.packageLock);
const packageLock = JSON.parse(packageLockText);
const cargoTomlText = read(paths.cargoToml);
const cargoLockText = read(paths.cargoLock);

const versions = [
  [paths.package, packageJson.version],
  [paths.packageLock, packageLock.version],
  [paths.cargoToml, cargoTomlVersion(cargoTomlText)],
  [paths.cargoLock, cargoLockVersion(cargoLockText)],
];

if (command === "show") {
  for (const [path, version] of versions) console.log(path + ": " + (version ?? "missing"));
  process.exit(0);
}

if (!["patch", "minor", "major"].includes(command)) {
  console.error("Usage: node scripts/version.mjs [show|patch|minor|major] [--dry-run]");
  process.exit(1);
}

const unique = new Set(versions.map(([, version]) => version));
if (unique.size !== 1) {
  console.error("Version fields are out of sync:");
  for (const [path, version] of versions) console.error("  " + path + ": " + (version ?? "missing"));
  process.exit(1);
}

const current = packageJson.version;
const next = nextVersion(current, command);

const nextPackageText = packageText.replace(/("version"\s*:\s*")[^"]+(")/, "$1" + next + "$2");
if (nextPackageText === packageText) throw new Error("Could not update package.json version");

packageLock.version = next;
if (packageLock.packages?.[""]) packageLock.packages[""].version = next;
const nextPackageLockText = JSON.stringify(packageLock, null, 2) + "\n";

const nextCargoTomlText = cargoTomlText.replace(/^version = "[^"]+"/m, 'version = "' + next + '"');
if (nextCargoTomlText === cargoTomlText) throw new Error("Could not update Cargo.toml version");

const nextCargoLockText = cargoLockText.replace(
  /(\[\[package\]\]\r?\nname = "starfold"\r?\nversion = ")[^"]+(")/,
  "$1" + next + "$2",
);
if (nextCargoLockText === cargoLockText) throw new Error("Could not update Cargo.lock version");

console.log("Starfold " + current + " -> " + next + (dryRun ? " (dry run)" : ""));
write(paths.package, nextPackageText);
write(paths.packageLock, nextPackageLockText);
write(paths.cargoToml, nextCargoTomlText);
write(paths.cargoLock, nextCargoLockText);

