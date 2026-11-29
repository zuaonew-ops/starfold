#!/usr/bin/env node
// Sestaví latest.json pro tauri-plugin-updater z hotového NSIS instalátoru
// a jeho podpisu (.sig). Manifest se nahrává k release spolu s instalátorem.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const argv = process.argv.slice(2);

function arg(name, fallback) {
  const index = argv.indexOf(name);
  if (index >= 0 && index + 1 < argv.length) return argv[index + 1];
  const inline = argv.find((value) => value.startsWith(`${name}=`));
  return inline ? inline.slice(name.length + 1) : fallback;
}

const version = arg("--version", pkg.version);
const bundleDir = resolve(
  root,
  arg("--bundle-dir", "src-tauri/target/release/bundle/nsis"),
);
const installerName = arg("--file", `Starfold_${version}_x64-setup.exe`);
const installer = resolve(bundleDir, installerName);
const signaturePath = `${installer}.sig`;

if (!existsSync(installer)) {
  console.error(`Instalátor nenalezen: ${installer}`);
  process.exit(1);
}
if (!existsSync(signaturePath)) {
  console.error(`Podpis nenalezen: ${signaturePath}`);
  console.error("Spusť build s TAURI_SIGNING_PRIVATE_KEY (obsah klíče) a TAURI_SIGNING_PRIVATE_KEY_PASSWORD.");
  process.exit(1);
}

const signature = readFileSync(signaturePath, "utf8").trim();
if (signature.length < 20) {
  console.error(`Podpis je prázdný nebo poškozený: ${signaturePath}`);
  process.exit(1);
}

const baseUrl = arg(
  "--base-url",
  `https://github.com/zuaonew-ops/starfold/releases/download/v${version}`,
).replace(/\/+$/, "");
const url = arg("--url", `${baseUrl}/${encodeURIComponent(basename(installer))}`);
const pubDate = arg("--pub-date", new Date().toISOString().replace(/\.\d{3}Z$/, "Z"));
const notes = arg("--notes", `Starfold ${version}`);

const manifest = {
  version,
  notes,
  pub_date: pubDate,
  platforms: {
    "windows-x86_64": { signature, url },
  },
};

const out = resolve(root, arg("--out", join(bundleDir, "latest.json")));
writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(`latest.json: ${out}`);
console.log(`verze:       ${version}`);
console.log(`instalátor:  ${installer}`);
console.log(`podpis:      ${signature.length} B`);
console.log(`url:         ${url}`);
