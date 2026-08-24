const sharp = require('g:/bookshop/server/node_modules/sharp');
const fs = require('fs');
const path = require('path');

const outDir = 'g:/bookshop/web/public/icons';
fs.mkdirSync(outDir, { recursive: true });

const srcSvg = 'g:/bookshop/docs/icon.svg';
const maskableSvg = 'g:/bookshop/docs/icon-maskable.svg';

async function run() {
  // 标准图标（带圆角背景）
  await sharp(srcSvg).resize(512, 512).png().toFile(path.join(outDir, 'icon-512.png'));
  await sharp(srcSvg).resize(192, 192).png().toFile(path.join(outDir, 'icon-192.png'));
  // iOS apple-touch-icon（180x180，需要不透明的方形背景）
  await sharp(srcSvg).resize(180, 180).flatten({ background: '#0d1b2e' }).png().toFile('g:/bookshop/web/public/apple-touch-icon.png');
  // Android maskable（全出血背景，中间留安全区）
  await sharp(maskableSvg).resize(512, 512).png().toFile(path.join(outDir, 'icon-maskable.png'));
  console.log('done');
}
run().catch(e => { console.error(e); process.exit(1); });