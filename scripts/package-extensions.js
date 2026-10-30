import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'browser-extension');
const outDir = path.join(rootDir, 'dist-extension');

console.log('📦 Préparation des paquets d\'extensions pour les stores officiels...');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const chromeDir = path.join(outDir, 'chrome-edge');
const firefoxDir = path.join(outDir, 'firefox');

// Clean previous builds
fs.rmSync(chromeDir, { recursive: true, force: true });
fs.rmSync(firefoxDir, { recursive: true, force: true });

fs.mkdirSync(chromeDir, { recursive: true });
fs.mkdirSync(firefoxDir, { recursive: true });

// Copy all assets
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

// 1. Configure Chrome / Edge Manifest
const manifestRaw = fs.readFileSync(path.join(srcDir, 'manifest.json'), 'utf8');
const chromeManifest = JSON.parse(manifestRaw);
chromeManifest.version = '1.18.0';
fs.writeFileSync(path.join(chromeDir, 'manifest.json'), JSON.stringify(chromeManifest, null, 2));

// 2. Configure Firefox Manifest with Gecko Add-on ID
const firefoxManifest = JSON.parse(manifestRaw);
firefoxManifest.version = '1.18.0';
firefoxManifest.browser_specific_settings = {
  gecko: {
    id: "hdm-connector@hyperdownloadmanager.internal",
    strict_min_version: "115.0"
  }
};
// Firefox MV3 uses scripts array in background
firefoxManifest.background = {
  scripts: ["background.js"]
};
fs.writeFileSync(path.join(firefoxDir, 'manifest.json'), JSON.stringify(firefoxManifest, null, 2));

console.log('✓ Paquets non-empaquetés générés dans dist-extension/chrome-edge et dist-extension/firefox');

// 3. Create ZIP archives for Store upload
try {
  const chromeZip = path.join(outDir, 'hyper-dm-extension-chrome-edge-v1.18.0.zip');
  const firefoxZip = path.join(outDir, 'hyper-dm-extension-firefox-v1.18.0.zip');

  if (fs.existsSync(chromeZip)) fs.unlinkSync(chromeZip);
  if (fs.existsSync(firefoxZip)) fs.unlinkSync(firefoxZip);

  // Compress using PowerShell Compress-Archive
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${chromeDir}/*' -DestinationPath '${chromeZip}' -Force"`);
  console.log(`✓ Archive Chrome/Edge générée : ${path.relative(rootDir, chromeZip)}`);

  execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${firefoxDir}/*' -DestinationPath '${firefoxZip}' -Force"`);
  console.log(`✓ Archive Firefox AMO générée : ${path.relative(rootDir, firefoxZip)}`);
} catch (err) {
  console.warn('⚠️ Avertissement lors de la compression zip :', err.message);
}

console.log('🚀 Publication v1.3 prête pour Chrome Web Store, Firefox Add-ons et Edge Add-ons !');
