import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = pkg.version || '0.2.0';

const srcDir = path.join(rootDir, 'browser-extension');
const outDir = path.join(rootDir, 'dist-extension');

console.log(`Packaging HyperDM Browser Extensions v${version}...`);

fs.mkdirSync(outDir, { recursive: true });

// Remove stale extension zip archives from older versions
for (const entry of fs.readdirSync(outDir)) {
  if (entry.endsWith('.zip')) {
    fs.unlinkSync(path.join(outDir, entry));
  }
}

const chromeDir = path.join(outDir, 'chrome-edge');
const firefoxDir = path.join(outDir, 'firefox');

fs.rmSync(chromeDir, { recursive: true, force: true });
fs.rmSync(firefoxDir, { recursive: true, force: true });

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDir(srcDir, chromeDir);
copyDir(srcDir, firefoxDir);

const manifestRaw = fs.readFileSync(path.join(srcDir, 'manifest.json'), 'utf8');

// 1. Chrome / Edge / Brave MV3 manifest
const chromeManifest = JSON.parse(manifestRaw);
chromeManifest.version = version;
fs.writeFileSync(path.join(chromeDir, 'manifest.json'), JSON.stringify(chromeManifest, null, 2));

// 2. Firefox MV3 manifest with Gecko ID
const firefoxManifest = JSON.parse(manifestRaw);
firefoxManifest.version = version;
firefoxManifest.browser_specific_settings = {
  gecko: {
    id: 'hdm-connector@hyperdownloadmanager.internal',
    strict_min_version: '115.0',
  },
};
firefoxManifest.background = {
  scripts: ['background.js'],
};
fs.writeFileSync(path.join(firefoxDir, 'manifest.json'), JSON.stringify(firefoxManifest, null, 2));

console.log(`Prepared unpacked extensions in dist-extension/chrome-edge & dist-extension/firefox (v${version})`);

function createZip(sourceDir, destZip) {
  if (process.platform === 'win32') {
    execSync(
      `powershell -NoProfile -Command "Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${destZip}' -Force"`
    );
  } else {
    execSync(`cd "${sourceDir}" && zip -r "${destZip}" .`, { stdio: 'inherit' });
  }
}

const chromeZip = path.join(outDir, `hyper-dm-extension-chrome-edge-v${version}.zip`);
const firefoxZip = path.join(outDir, `hyper-dm-extension-firefox-v${version}.zip`);

try {
  createZip(chromeDir, chromeZip);
  console.log(`Generated ${path.relative(rootDir, chromeZip)}`);
  createZip(firefoxDir, firefoxZip);
  console.log(`Generated ${path.relative(rootDir, firefoxZip)}`);
} catch (err) {
  console.warn('Warning while compressing extension archives:', err.message);
}
