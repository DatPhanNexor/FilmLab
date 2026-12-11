#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PROVENANCE_PATH = path.join(ROOT, 'frontend/src/assets/images/IMAGE_PROVENANCE.json');
const LICENSES_PATH = path.join(ROOT, 'docs/ASSET_LICENSES.md');
const INDEX_PATH = path.join(ROOT, 'frontend/src/assets/images/index.ts');
const REPORT_PATH = path.join(ROOT, 'testing/reports/assets/image-asset-audit.json');

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.toLowerCase().endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function hammingDistanceHex64(hexA, hexB) {
  const xor = BigInt(`0x${hexA}`) ^ BigInt(`0x${hexB}`);
  let bits = 0;
  let v = xor;
  while (v > 0n) {
    bits += Number(v & 1n);
    v >>= 1n;
  }
  return bits;
}

function main() {
  const errors = [];
  const provenance = JSON.parse(fs.readFileSync(PROVENANCE_PATH, 'utf8'));
  const licensesMd = fs.existsSync(LICENSES_PATH) ? fs.readFileSync(LICENSES_PATH, 'utf8') : '';
  if (!licensesMd) errors.push('Missing docs/ASSET_LICENSES.md');

  const assets = provenance.assets ?? [];
  const shaSet = new Set();
  const manifestPaths = new Set();
  const assetKeyUsage = new Map();

  // Discover all local image files inside frontend & mobile asset folders
  const diskImages = [
    ...walkFiles(path.join(ROOT, 'frontend/src/assets/images'), ['.webp', '.png', '.jpg', '.jpeg', '.avif']),
    ...walkFiles(path.join(ROOT, 'mobile/assets/images'), ['.webp', '.png', '.jpg', '.jpeg', '.avif']),
  ].map((p) => path.relative(ROOT, p).replace(/\\/g, '/'));

  for (const asset of assets) {
    const absPath = path.join(ROOT, asset.localPath);
    manifestPaths.add(asset.localPath);

    if (!fs.existsSync(absPath)) {
      errors.push(`Missing file on disk: ${asset.localPath}`);
      continue;
    }

    const buf = fs.readFileSync(absPath);
    const actualSha = createHash('sha256').update(buf).digest('hex');
    if (buf.length !== asset.sizeBytes) {
      errors.push(`Size mismatch for ${asset.localPath}: expected ${asset.sizeBytes}, actual ${buf.length}`);
    }
    if (actualSha !== asset.sha256) {
      errors.push(`SHA-256 mismatch for ${asset.localPath}: expected ${asset.sha256}, actual ${actualSha}`);
    }
    if (shaSet.has(actualSha)) {
      errors.push(`Duplicate SHA-256 detected: ${asset.localPath}`);
    }
    shaSet.add(actualSha);

    if (!licensesMd.includes(asset.assetId) || !licensesMd.includes(asset.localPath)) {
      errors.push(`docs/ASSET_LICENSES.md missing entry for ${asset.assetId} (${asset.localPath})`);
    }
    if (typeof asset.aiGenerated !== 'boolean' || !asset.license || !asset.sourceUrl) {
      errors.push(`Asset ${asset.assetId} must record explicit aiGenerated boolean, license, and sourceUrl`);
    }
  }

  for (const rel of diskImages) {
    if (!manifestPaths.has(rel)) {
      errors.push(`Unlisted image asset on disk (not in IMAGE_PROVENANCE.json): ${rel}`);
    }
  }

  // Pairwise perceptual Hamming distance using recorded 64-bit dhash + optional live Python Pillow verification
  let liveDhashVerified = false;
  let minPairwiseDistance = Infinity;
  let closestPair = null;
  const computedDhash = new Map();
  try {
    const pyScript = [
      'import json, sys',
      'from PIL import Image',
      'out = {}',
      'for p in sys.argv[1:]:',
      '    im = Image.open(p).convert("L").resize((9, 8), Image.Resampling.LANCZOS)',
      '    px = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())',
      '    bits = 0',
      '    for y in range(8):',
      '        for x in range(8):',
      '            if px[y * 9 + x] > px[y * 9 + x + 1]:',
      '                bits |= 1 << (y * 8 + x)',
      '    out[p] = f"{bits:016x}"',
      'print(json.dumps(out))',
    ].join('\n');
    const raw = execFileSync(
      'python',
      ['-c', pyScript, ...assets.map((a) => a.localPath)],
      { encoding: 'utf8', cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const parsed = JSON.parse(raw);
    for (const asset of assets) {
      computedDhash.set(asset.assetId, parsed[asset.localPath]);
      if (parsed[asset.localPath] !== asset.dhash64) {
        errors.push(`dHash mismatch for ${asset.assetId}: manifest ${asset.dhash64}, live ${parsed[asset.localPath]}`);
      }
    }
    liveDhashVerified = true;
  } catch {
    for (const asset of assets) {
      computedDhash.set(asset.assetId, asset.dhash64);
    }
  }

  for (let i = 0; i < assets.length; i++) {
    for (let j = i + 1; j < assets.length; j++) {
      const d = hammingDistanceHex64(
        computedDhash.get(assets[i].assetId),
        computedDhash.get(assets[j].assetId),
      );
      if (d < minPairwiseDistance) {
        minPairwiseDistance = d;
        closestPair = `${assets[i].assetId} <-> ${assets[j].assetId}`;
      }
      if (d < 12) {
        errors.push(`Perceptually near-duplicate images (${d} bits apart): ${assets[i].assetId} vs ${assets[j].assetId}`);
      }
    }
  }

  // Parse exported EDITORIAL_PHOTOS keys and audit code usages
  const indexSrc = fs.readFileSync(INDEX_PATH, 'utf8');
  const keyMatches = Array.from(indexSrc.matchAll(/^\s{2}([a-zA-Z0-9_]+):\s*\{\s*src:/gm)).map((m) => m[1]);

  const tsFiles = walkFiles(path.join(ROOT, 'frontend/src'), ['.ts', '.tsx'])
    .filter((f) => path.resolve(f) !== path.resolve(INDEX_PATH));

  for (const key of keyMatches) {
    assetKeyUsage.set(key, []);
  }

  for (const file of tsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    for (const m of content.matchAll(/EDITORIAL_PHOTOS\.([a-zA-Z0-9_]+)\b/g)) {
      const key = m[1];
      if (!assetKeyUsage.has(key)) {
        errors.push(`Unknown EDITORIAL_PHOTOS.${key} referenced in ${rel}`);
      } else {
        // Deduplicate multiple references to .src/.width/.height of same photo in same expression/component
        const list = assetKeyUsage.get(key);
        const lineNum = content.slice(0, m.index).split('\n').length;
        // Treat references within 8 lines inside same file as single slot (src + width + height)
        const existing = list.find((item) => item.file === rel && Math.abs(item.line - lineNum) <= 8);
        if (!existing) {
          list.push({ file: rel, line: lineNum });
        }
      }
    }
  }

  const sharedCategoryUsages = {};
  for (const [key, usages] of assetKeyUsage.entries()) {
    if (usages.length === 0) {
      errors.push(`Unused editorial photo asset: EDITORIAL_PHOTOS.${key}`);
    } else if (usages.length > 1) {
      if (key.startsWith('hero')) {
        errors.push(
          `Duplicate Hero asset reuse for EDITORIAL_PHOTOS.${key}: ${usages.map((u) => `${u.file}:${u.line}`).join(', ')}`,
        );
      } else {
        sharedCategoryUsages[key] = usages.map((u) => `${u.file}:${u.line}`);
      }
    }
    if (key.startsWith('hero')) {
      const outsideHero = usages.filter((u) => !u.file.endsWith('HeroCarousel.tsx'));
      if (outsideHero.length > 0) {
        errors.push(`Hero asset ${key} reused outside HeroCarousel.tsx: ${outsideHero.map((u) => u.file).join(', ')}`);
      }
    }
  }

  // Enforce exact 5 Hero Slides with 5 unique hero assets
  const heroPath = path.join(ROOT, 'frontend/src/components/home/HeroCarousel.tsx');
  const heroSrc = fs.readFileSync(heroPath, 'utf8');
  const heroSlidePhotos = Array.from(heroSrc.matchAll(/photo:\s*EDITORIAL_PHOTOS\.([a-zA-Z0-9_]+)/g)).map((m) => m[1]);
  if (heroSlidePhotos.length !== 5) {
    errors.push(`HeroCarousel.tsx must configure exactly 5 slides (found ${heroSlidePhotos.length})`);
  }
  if (new Set(heroSlidePhotos).size !== heroSlidePhotos.length) {
    errors.push(`HeroCarousel.tsx contains duplicate slide assets: ${heroSlidePhotos.join(', ')}`);
  }

  const report = {
    timestamp: new Date().toISOString(),
    status: errors.length === 0 ? 'PASS' : 'FAIL',
    assetCount: assets.length,
    diskAssetCount: diskImages.length,
    liveDhashVerified,
    minPairwiseHammingDistance: Number.isFinite(minPairwiseDistance) ? minPairwiseDistance : null,
    closestPair,
    heroSlideAssets: heroSlidePhotos,
    usageSummary: Object.fromEntries(assetKeyUsage.entries()),
    sharedCategoryUsages,
    errors,
  };

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));

  if (errors.length > 0) {
    process.exit(1);
  }
}

main();
