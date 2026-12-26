import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const GITHUB_DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(ROOT_DIR, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const FONT_400_PATH = path.join(
  ROOT_DIR,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = path.join(
  ROOT_DIR,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-700-normal.woff2'
);

// Custom 24x24 SVG paths for icons not in simple-icons
const FALLBACK_ICONS = {
  visualstudiocode:
    'M17.583 2.203l-7.25 6.615-4.38-3.32L4 6.53v10.94l1.953 1.032 4.38-3.32 7.25 6.615L21 20.157V3.843l-3.417-1.64zm-.583 4.62v10.354l-4.96-3.76v-2.834l4.96-3.76zM6 14.37V9.63l2.74 2.37L6 14.37z',
  mux: 'M3 5h4v14H3V5zm7 0h4v9h-4V5zm7 0h4v14h-4V5z',
  webhooks:
    'M10.5 3.5a3.5 3.5 0 0 1 3.35 4.52l3.1 5.37a3.5 3.5 0 1 1-1.73 1l-2.62-4.53a3.5 3.5 0 0 1-4.2-.84L5.6 13.87a3.5 3.5 0 1 1-1.73-1l2.8-4.85A3.5 3.5 0 0 1 10.5 3.5zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6.5 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-11 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  linkedin:
    'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z',
  mail: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
  globe:
    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.987 7.987 0 0 1 5.08 16zm2.95-8H5.08a7.987 7.987 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.34.16-2h4.68c.09.66.16 1.32.16 2s-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z',
  instagram:
    'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z'
};

// 5x7 pixel font for YASH (and fallback A-Z, 0-9)
const PIXEL_FONT_5X7 = {
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001']
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getIconData(slug) {
  if (slug) {
    const prop = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
    if (simpleIcons[prop]?.path) {
      return {
        path: simpleIcons[prop].path,
        hex: simpleIcons[prop].hex ? `#${simpleIcons[prop].hex}` : null
      };
    }
    if (FALLBACK_ICONS[slug]) {
      const fallbackColors = {
        visualstudiocode: '#007ACC',
        mux: '#FF2D55',
        webhooks: '#E1141A',
        linkedin: '#0A66C2',
        mail: '#EA4335',
        globe: '#E1141A',
        instagram: '#E4405F'
      };
      return { path: FALLBACK_ICONS[slug], hex: fallbackColors[slug] || null };
    }
  }
  return { path: FALLBACK_ICONS.globe, hex: null };
}

function getContrastingBrandColor(hex, themeMode, fallbackColor) {
  if (!hex) return fallbackColor;
  const { r, g, b } = hexToRgb(hex);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (themeMode === 'dark' && lum < 45) return '#FBF3EC';
  if (themeMode === 'light' && lum > 220) return '#1E0B0C';
  return hex;
}

function wrapText(text, maxCharsPerLine, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxCharsPerLine) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > maxCharsPerLine - 3
      ? `${last.slice(0, maxCharsPerLine - 3)}...`
      : `${last}...`;
  }
  return lines;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHex(r, g, b) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

function buildSevenShades(theme) {
  const sq = theme.squares;
  return [
    sq[0],
    lerpColor(sq[0], sq[1], 0.5),
    sq[1],
    sq[2],
    lerpColor(sq[2], sq[3], 0.5),
    sq[3],
    sq[4]
  ];
}

async function loadPortraitMosaic(config, githubData, theme) {
  const customPath = path.join(ROOT_DIR, config.photo?.customPhotoPath || 'profile/photo.jpg');
  let imgBuffer = null;

  try {
    imgBuffer = await fs.readFile(customPath);
  } catch {
    const avatarUrl = githubData?.profile?.avatarUrl;
    if (avatarUrl && config.photo?.fallbackToGitHubAvatar !== false) {
      try {
        const res = await fetch(avatarUrl);
        if (res.ok) {
          imgBuffer = Buffer.from(await res.arrayBuffer());
        }
      } catch {
        // Fallback to procedural portrait below
      }
    }
  }

  const shades = buildSevenShades(theme);
  const size = 40;
  const grid = Array.from({ length: size }, () => Array(size).fill(-1));

  if (imgBuffer) {
    try {
      const meta = await sharp(imgBuffer).metadata();
      const imgW = meta.width || 1000;
      const imgH = meta.height || 1000;
      // Crop closer to the subject (upper-center portrait) so facial features are clear
      const cropSize = Math.round(Math.min(imgW, imgH) * 0.74);
      const left = Math.max(0, Math.round((imgW - cropSize) / 2));
      const top = Math.max(0, Math.round((imgH - cropSize) * 0.25));

      const { data } = await sharp(imgBuffer)
        .extract({ left, top, width: cropSize, height: cropSize })
        .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
        .sharpen({ sigma: 1.0 })
        .gamma(1.15)
        .normalize()
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Estimate corner background brightness to mask uniform outer background
      const cornerIndices = [0, size - 1, (size - 1) * size, size * size - 1];
      let bgSum = 0;
      for (const idx of cornerIndices) {
        const off = idx * 4;
        bgSum += 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
      }
      const bgLum = bgSum / cornerIndices.length;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const off = (y * size + x) * 4;
          const r = data[off];
          const g = data[off + 1];
          const b = data[off + 2];
          const a = data[off + 3];

          if (a < 100) {
            grid[y][x] = -1;
            continue;
          }

          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum < 14) {
            grid[y][x] = -1;
            continue;
          }

          const norm = Math.max(0, Math.min(1, (lum - 14) / 241));
          const shadeIdx = Math.min(6, Math.floor(norm * 7));
          grid[y][x] = shadeIdx;
        }
      }
      return { grid, shades, size };
    } catch {
      // Fallback below
    }
  }

  // Deterministic stylized monogram mosaic fallback if offline & no local photo
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - (size - 1) / 2) / (size * 0.45);
      const dy = (y - (size - 1) / 2) / (size * 0.45);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= 0.95) {
        grid[y][x] = Math.min(6, Math.max(0, Math.floor((1 - d) * 6)));
      }
    }
  }
  return { grid, shades, size };
}

class FontEmbedder {
  constructor(buf400, buf700) {
    this.buf400 = buf400;
    this.buf700 = buf700;
    this.cache = new Map();
  }

  async getCss(usedText) {
    const unique = Array.from(new Set((usedText + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:-_()[]/#@!$->%+*').split(''))).sort().join('');
    if (this.cache.has(unique)) return this.cache.get(unique);

    const [sub400, sub700] = await Promise.all([
      subsetFont(this.buf400, unique, { targetFormat: 'woff2' }),
      subsetFont(this.buf700, unique, { targetFormat: 'woff2' })
    ]);

    const css = `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${sub400.toString('base64')}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${sub700.toString('base64')}) format('woff2');
}`;
    this.cache.set(unique, css);
    return css;
  }
}

function wrapSvg({ width, height, theme, fontCss, extraCss, body, title }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    * { box-sizing: border-box; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .sans { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .card-bg { fill: ${theme.bg}; stroke: ${theme.border}; stroke-width: 1.5; }
    @keyframes buildCycle {
      0%, 4% { opacity: 0.08; transform: scale(0.75); }
      18%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.08; transform: scale(0.75); }
    }
    @keyframes fadeCycle {
      0%, 4% { opacity: 0.12; }
      18%, 84% { opacity: 1; }
      94%, 100% { opacity: 0.12; }
    }
    @keyframes pulseGlow {
      0%, 100% { filter: drop-shadow(0 0 0px transparent); }
      45%, 65% { filter: drop-shadow(0 0 5px ${theme.squares[3]}66); }
    }
    ${extraCss || ''}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="14" class="card-bg"/>
  ${body}
</svg>
`;
}

async function renderHeaderCard(config, githubData, theme, fontEmbedder) {
  const width = 1280;
  const height = 420;
  const { grid, shades, size } = await loadPortraitMosaic(config, githubData, theme);

  const cellPitch = 336 / size;
  const cellSize = (cellPitch * 0.86).toFixed(2);
  const mosaicX = 48;
  const mosaicY = 42;

  const delayClasses = Array.from({ length: 24 }, (_, i) => `.md${i}{animation-delay:${(i * 0.05).toFixed(2)}s}`).join('');
  let mosaicSvg = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shadeIdx = grid[y][x];
      const dIdx = (x + y) % 24;
      const px = (mosaicX + x * cellPitch).toFixed(1);
      const py = (mosaicY + y * cellPitch).toFixed(1);
      if (shadeIdx < 0) {
        mosaicSvg += `<rect x="${px}" y="${py}" width="${cellSize}" height="${cellSize}" rx="1.2" fill="${theme.squares[0]}" opacity="0.45"/>`;
      } else {
        mosaicSvg += `<rect x="${px}" y="${py}" width="${cellSize}" height="${cellSize}" rx="1.2" fill="${shades[shadeIdx]}" class="m md${dIdx}"/>`;
      }
    }
  }

  // 5x7 Pixel font embedded inside a 29x9 contribution grid
  const nameChars = (config.headerName || 'YASH').toUpperCase().split('');
  const gridCols = 29;
  const gridRows = 9;
  const gCell = 21;
  const gPitch = 25;
  const gridX = 436;
  const gridY = 42;

  // Mark lit cells for YASH (centered in 29x9: 4 chars * 5 cols + 3 * 2 gap = 26 cols -> startCol 1, startRow 1)
  const litMap = Array.from({ length: gridRows }, () => Array(gridCols).fill(false));
  nameChars.forEach((ch, charIdx) => {
    const bitmap = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7.A;
    const baseCol = 2 + charIdx * 7;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (bitmap[r][c] === '1' && baseCol + c < gridCols) {
          litMap[1 + r][baseCol + c] = true;
        }
      }
    }
  });

  let pixelGridSvg = '';
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const px = gridX + c * gPitch;
      const py = gridY + r * gPitch;
      if (litMap[r][c]) {
        const delay = (c * 0.045 + r * 0.03).toFixed(2);
        const color = r <= 2 ? theme.squares[4] : r <= 5 ? theme.squares[3] : theme.squares[2];
        pixelGridSvg += `<rect x="${px}" y="${py}" width="${gCell}" height="${gCell}" rx="3.5" fill="${color}" style="transform-box:fill-box;transform-origin:center;animation:buildCycle 12s ease-in-out ${delay}s infinite"/>`;
      } else {
        pixelGridSvg += `<rect x="${px}" y="${py}" width="${gCell}" height="${gCell}" rx="3.5" fill="${theme.squares[0]}" opacity="0.55"/>`;
      }
    }
  }

  const body = `
  <defs>
    <linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${theme.squares[4]}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${theme.squares[4]}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${theme.squares[4]}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="cardClip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="13"/>
    </clipPath>
  </defs>
  <g clip-path="url(#cardClip)">
    <rect x="-400" y="0" width="380" height="${height}" fill="url(#sweepGrad)" style="animation:lightSweep 12s ease-in-out infinite"/>
  </g>
  ${mosaicSvg}
  ${pixelGridSvg}
  <text x="436" y="318" class="mono" font-size="18.5" font-weight="700" fill="${theme.text}">${esc(config.role)}</text>
  <rect x="436" y="344" width="10" height="10" rx="2.5" fill="${theme.squares[3]}"/>
  <text x="456" y="354" class="mono" font-size="15" fill="${theme.secondaryText}">${esc(config.location)}</text>
  `;

  const extraCss = `
    .m { transform-box: fill-box; transform-origin: center; animation: buildCycle 12s ease-in-out infinite; }
    ${delayClasses}
    @keyframes lightSweep {
      0%, 15% { transform: translateX(0px); }
      45%, 100% { transform: translateX(1750px); }
    }
  `;

  const fontCss = await fontEmbedder.getCss(`${config.role}${config.location}${config.username}`);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    extraCss,
    body,
    title: `${config.name} — GitHub Profile Header`
  });
}

async function renderAboutCard(config, theme, fontEmbedder) {
  const width = 1280;
  const height = 330;
  const commits = config.about || [];

  let rowsSvg = '';
  const startY = 92;
  const rowGap = 58;

  commits.forEach((c, i) => {
    const y = startY + i * rowGap;
    const delay = (i * 0.32).toFixed(2);
    const isHead = Boolean(c.ref);
    const dotColor = isHead ? theme.squares[4] : theme.squares[2];
    const refBadge = isHead
      ? `<rect x="132" y="${y - 14}" width="118" height="20" rx="5" fill="${theme.squares[1]}" stroke="${theme.squares[3]}" stroke-width="1"/>
         <text x="140" y="${y}" class="mono" font-size="11.5" font-weight="700" fill="${theme.squares[4]}">${esc(c.ref)}</text>`
      : '';
    const msgX = isHead ? 262 : 132;
    const dateStr = c.date ? `  [${esc(c.date)}]` : '';

    rowsSvg += `
      <g style="animation:fadeCycle 12s ease-in-out ${delay}s infinite">
        <rect x="40" y="${y - 10}" width="12" height="12" rx="3" fill="${dotColor}"/>
        <text x="64" y="${y}" class="mono" font-size="13" font-weight="700" fill="${theme.squares[3]}">${esc(c.hash)}</text>
        ${refBadge}
        <text x="${msgX}" y="${y}" class="sans" font-size="15.5" font-weight="500" fill="${theme.text}">${esc(c.message)}${dateStr ? `<tspan class="mono" font-size="12" fill="${theme.secondaryText}">${dateStr}</tspan>` : ''}</text>
      </g>
    `;
  });

  // Sequential square accent bar at top right
  let squaresSvg = '';
  for (let i = 0; i < 8; i++) {
    const color = theme.squares[i % 5];
    squaresSvg += `<rect x="${1090 + i * 18}" y="30" width="12" height="12" rx="3" fill="${color}" style="animation:buildCycle 12s ease-in-out ${(i * 0.12).toFixed(2)}s infinite"/>`;
  }

  const body = `
    <line x1="46" y1="88" x2="46" y2="${startY + (commits.length - 1) * rowGap}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-dasharray="220" style="animation:branchDraw 12s ease-in-out infinite"/>
    <text x="40" y="42" class="mono" font-size="14" font-weight="700" fill="${theme.secondaryText}">$ git log --oneline --decorate -n 4</text>
    ${squaresSvg}
    <line x1="40" y1="58" x2="${width - 40}" y2="58" stroke="${theme.border}" stroke-width="1"/>
    ${rowsSvg}
  `;

  const extraCss = `
    @keyframes branchDraw {
      0%, 4% { stroke-dashoffset: 220; }
      22%, 86% { stroke-dashoffset: 0; }
      95%, 100% { stroke-dashoffset: 220; }
    }
  `;

  const allText = commits.map((c) => `${c.hash}${c.ref || ''}${c.message}${c.date || ''}`).join('');
  const fontCss = await fontEmbedder.getCss(allText);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    extraCss,
    body,
    title: 'About Me — Git Commit Log'
  });
}

async function renderStackCard(config, theme, themeMode, fontEmbedder) {
  const width = 1280;
  const cols = 8;
  const tileW = 134;
  const tileH = 114;
  const gap = 14;
  const items = config.techStack || [];
  const rows = Math.ceil(items.length / cols);
  const startX = (width - (cols * tileW + (cols - 1) * gap)) / 2;
  const startY = 82;
  const height = startY + rows * (tileH + gap) + 26;

  let tilesSvg = '';
  items.forEach((item, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = startX + col * (tileW + gap);
    const y = startY + row * (tileH + gap);
    const delay = (idx * 0.09).toFixed(2);
    const { path: iconPath, hex } = getIconData(item.slug);
    const iconColor = getContrastingBrandColor(hex, themeMode, theme.text);

    tilesSvg += `
      <g style="transform-box:fill-box;transform-origin:center;animation:buildCycle 12s ease-in-out ${delay}s infinite, pulseGlow 12s ease-in-out ${delay}s infinite">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
        <g transform="translate(${x + tileW / 2 - 20}, ${y + 22}) scale(1.66)">
          <path d="${iconPath}" fill="${iconColor}"/>
        </g>
        <text x="${x + tileW / 2}" y="${y + 94}" text-anchor="middle" class="mono" font-size="12.5" font-weight="700" fill="${theme.text}">${esc(item.name)}</text>
      </g>
    `;
  });

  const body = `
    <rect x="55" y="33" width="10" height="10" rx="2.5" fill="${theme.squares[3]}"/>
    <text x="74" y="44" class="mono" font-size="15" font-weight="700" fill="${theme.text}">stack</text>
    <text x="136" y="44" class="mono" font-size="13.5" fill="${theme.secondaryText}">ls ~/stack | wc -l  ${items.length}</text>
    <line x1="55" y1="60" x2="${width - 55}" y2="60" stroke="${theme.border}" stroke-width="1"/>
    ${tilesSvg}
  `;

  const allText = items.map((i) => i.name).join('');
  const fontCss = await fontEmbedder.getCss(allText);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: 'Technology Stack'
  });
}

async function renderStatsCard(githubData, theme, fontEmbedder) {
  const width = 630;
  const height = 420;
  const stats = githubData?.stats || {};

  const metrics = [
    { label: 'Contributions', value: stats.totalContributions },
    { label: 'Pull Requests', value: stats.pullRequests },
    { label: 'Issues', value: stats.issues },
    { label: 'Stars', value: stats.stars },
    { label: 'Public Repos', value: stats.publicRepos }
  ];

  const maxBlocks = 10;
  const towerWidth = 72;
  const towerGap = 32;
  const startX = 68;
  const baseY = 334;
  const blockH = 17;
  const blockGap = 4;

  // Logarithmic scaling: log10(val + 1), normalized against max log10 across available metrics (min scale 3 -> 1000)
  const numericVals = metrics.map((m) => (typeof m.value === 'number' ? m.value : 0));
  const maxLog = Math.max(2, ...numericVals.map((v) => Math.log10(v + 1)));

  let towersSvg = '';
  metrics.forEach((m, colIdx) => {
    const x = startX + colIdx * (towerWidth + towerGap);
    const available = typeof m.value === 'number';
    const filledBlocks = available
      ? m.value === 0
        ? 1
        : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks)))
      : 0;

    for (let b = 0; b < maxBlocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const isFilled = available && b < filledBlocks;
      const shadeIdx = isFilled ? Math.min(4, Math.floor((b / maxBlocks) * 4) + 1) : 0;
      const fill = isFilled ? theme.squares[shadeIdx] : theme.squares[0];
      const opacity = isFilled ? '1' : '0.35';
      const delay = (colIdx * 0.14 + b * 0.05).toFixed(2);
      const anim = isFilled ? `animation:buildCycle 12s ease-in-out ${delay}s infinite;` : '';
      towersSvg += `<rect x="${x}" y="${y}" width="${towerWidth}" height="${blockH}" rx="4" fill="${fill}" opacity="${opacity}" style="transform-box:fill-box;transform-origin:center;${anim}"/>`;
    }

    const displayVal = available ? String(m.value) : 'unavailable';
    const valColor = available ? theme.text : theme.secondaryText;
    const valSize = available ? '18' : '10.5';

    towersSvg += `
      <text x="${x + towerWidth / 2}" y="${baseY - maxBlocks * (blockH + blockGap) - 14}" text-anchor="middle" class="mono" font-size="${valSize}" font-weight="700" fill="${valColor}">${esc(displayVal)}</text>
      <text x="${x + towerWidth / 2}" y="${baseY + 24}" text-anchor="middle" class="mono" font-size="11.5" fill="${theme.secondaryText}">${esc(m.label)}</text>
    `;
  });

  const body = `
    <text x="36" y="44" class="mono" font-size="15" font-weight="700" fill="${theme.text}">GITHUB STATS</text>
    <text x="${width - 36}" y="44" text-anchor="end" class="mono" font-size="11.5" fill="${theme.secondaryText}">log-scaled towers</text>
    <line x1="36" y1="60" x2="${width - 36}" y2="60" stroke="${theme.border}" stroke-width="1"/>
    ${towersSvg}
    <text x="36" y="${height - 22}" class="mono" font-size="11" fill="${theme.secondaryText}">Source: GitHub ${esc(githubData?.source || 'unavailable')}</text>
  `;

  const fontCss = await fontEmbedder.getCss('GITHUB STATSunavailableContributionsPull RequestsIssuesStarsPublic Repos');
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: 'GitHub Statistics'
  });
}

async function renderLanguagesCard(githubData, theme, fontEmbedder) {
  const width = 630;
  const height = 420;
  const breakdown = githubData?.languages?.breakdown || [];

  // Allocate 100 squares (1% each)
  const topLangs = breakdown.slice(0, 4);
  const otherPct = breakdown.slice(4).reduce((sum, l) => sum + l.percentage, 0);
  const segments = topLangs.map((l, idx) => ({
    name: l.name,
    pct: l.percentage,
    color: theme.squares[4 - idx] || theme.squares[1]
  }));
  if (otherPct > 0.5) {
    segments.push({ name: 'Other', pct: otherPct, color: theme.squares[0] });
  }

  // Build 100-cell array
  const cells = [];
  for (const seg of segments) {
    const count = Math.round(seg.pct);
    for (let i = 0; i < count && cells.length < 100; i++) {
      cells.push(seg.color);
    }
  }
  while (cells.length < 100) {
    cells.push(segments.length > 0 ? segments[0].color : theme.squares[0]);
  }

  const gridX = 42;
  const gridY = 92;
  const cellSize = 24;
  const cellGap = 5;

  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * (cellSize + cellGap);
    const y = gridY + row * (cellSize + cellGap);
    const delay = (i * 0.025).toFixed(2);
    const fill = segments.length > 0 ? cells[i] : theme.squares[0];
    gridSvg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="4.5" fill="${fill}" style="transform-box:fill-box;transform-origin:center;animation:buildCycle 12s ease-in-out ${delay}s infinite"/>`;
  }

  let legendSvg = '';
  if (segments.length === 0) {
    legendSvg = `<text x="366" y="130" class="mono" font-size="13" fill="${theme.secondaryText}">Language data unavailable</text>`;
  } else {
    segments.forEach((seg, idx) => {
      const ly = 118 + idx * 52;
      legendSvg += `
        <rect x="366" y="${ly - 13}" width="16" height="16" rx="4" fill="${seg.color}"/>
        <text x="392" y="${ly}" class="mono" font-size="14" font-weight="700" fill="${theme.text}">${esc(seg.name)}</text>
        <text x="392" y="${ly + 18}" class="mono" font-size="12" fill="${theme.secondaryText}">${seg.pct.toFixed(1)}% (${Math.round(seg.pct)} sq)</text>
      `;
    });
  }

  const body = `
    <text x="36" y="44" class="mono" font-size="15" font-weight="700" fill="${theme.text}">PROGRAMMING LANGUAGES</text>
    <text x="${width - 36}" y="44" text-anchor="end" class="mono" font-size="11.5" fill="${theme.secondaryText}">1 square = 1%</text>
    <line x1="36" y1="60" x2="${width - 36}" y2="60" stroke="${theme.border}" stroke-width="1"/>
    ${gridSvg}
    ${legendSvg}
  `;

  const allText = segments.map((s) => s.name).join('');
  const fontCss = await fontEmbedder.getCss(allText);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: 'Programming Languages Breakdown'
  });
}

async function renderStreakCard(githubData, theme, fontEmbedder) {
  const width = 1280;
  const height = 360;
  const cal = githubData?.calendar;
  const stats = githubData?.stats || {};
  const available = Boolean(cal?.available && cal.weeks?.length);

  const cols = 53;
  const rows = 7;
  const cellSize = 18;
  const cellGap = 4;
  const gridWidth = cols * (cellSize + cellGap) - cellGap;
  const gridX = Math.round((width - gridWidth) / 2);
  const gridY = 166;

  const longestStart = stats.longestStreak?.startDate;
  const longestEnd = stats.longestStreak?.endDate;

  let gridSvg = '';
  let streakIdx = 0;

  if (available) {
    const weeks = cal.weeks.slice(-53);
    const maxCount = Math.max(
      1,
      ...weeks.flatMap((w) => (w.contributionDays || []).map((d) => d.contributionCount || 0))
    );

    weeks.forEach((week, wIdx) => {
      (week.contributionDays || []).forEach((day) => {
        const dIdx = day.weekday ?? 0;
        const x = gridX + wIdx * (cellSize + cellGap);
        const y = gridY + dIdx * (cellSize + cellGap);
        const count = day.contributionCount || 0;
        const level =
          count === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((count / maxCount) * 4)));
        const isLongest =
          longestStart && longestEnd && day.date >= longestStart && day.date <= longestEnd;

        const delay = isLongest ? (streakIdx++ * 0.06).toFixed(2) : ((wIdx % 12) * 0.04).toFixed(2);
        const stroke = isLongest ? `stroke="${theme.text}" stroke-width="1.2"` : '';
        const anim = isLongest
          ? `animation:buildCycle 12s ease-in-out ${delay}s infinite, pulseGlow 12s ease-in-out ${delay}s infinite;`
          : `animation:fadeCycle 12s ease-in-out ${delay}s infinite;`;

        gridSvg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${theme.squares[level]}" ${stroke} style="transform-box:fill-box;transform-origin:center;${anim}"/>`;
      });
    });
  } else {
    for (let w = 0; w < cols; w++) {
      for (let d = 0; d < rows; d++) {
        const x = gridX + w * (cellSize + cellGap);
        const y = gridY + d * (cellSize + cellGap);
        const delay = ((w + d) % 16 * 0.05).toFixed(2);
        gridSvg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${theme.squares[0]}" opacity="0.45" style="animation:fadeCycle 12s ease-in-out ${delay}s infinite"/>`;
      }
    }
  }

  const totalText = typeof stats.totalContributions === 'number' ? String(stats.totalContributions) : 'unavailable';
  const curText = stats.currentStreak ? `${stats.currentStreak.count} days` : 'unavailable';
  const longText = stats.longestStreak ? `${stats.longestStreak.count} days` : 'unavailable';
  const longDates =
    stats.longestStreak?.startDate && stats.longestStreak?.endDate
      ? `${stats.longestStreak.startDate} to ${stats.longestStreak.endDate}`
      : 'Set GITHUB_TOKEN to fetch calendar';

  const body = `
    <text x="58" y="44" class="mono" font-size="15" font-weight="700" fill="${theme.text}">CONTRIBUTION STREAK &amp; CALENDAR</text>
    <line x1="58" y1="60" x2="${width - 58}" y2="60" stroke="${theme.border}" stroke-width="1"/>

    <text x="190" y="96" text-anchor="middle" class="mono" font-size="22" font-weight="700" fill="${theme.squares[4]}">${esc(totalText)}</text>
    <text x="190" y="120" text-anchor="middle" class="mono" font-size="12" fill="${theme.secondaryText}">Total Contributions</text>

    <line x1="410" y1="76" x2="410" y2="136" stroke="${theme.border}" stroke-width="1"/>

    <text x="640" y="96" text-anchor="middle" class="mono" font-size="22" font-weight="700" fill="${theme.text}">${esc(curText)}</text>
    <text x="640" y="120" text-anchor="middle" class="mono" font-size="12" fill="${theme.secondaryText}">Current Streak</text>

    <line x1="870" y1="76" x2="870" y2="136" stroke="${theme.border}" stroke-width="1"/>

    <text x="1080" y="96" text-anchor="middle" class="mono" font-size="22" font-weight="700" fill="${theme.squares[3]}">${esc(longText)}</text>
    <text x="1080" y="120" text-anchor="middle" class="mono" font-size="12" fill="${theme.secondaryText}">Longest Streak (${esc(longDates)})</text>

    ${gridSvg}
  `;

  const fontCss = await fontEmbedder.getCss(`${totalText}${curText}${longText}${longDates}`);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: 'Contribution Streak and Full-Year Calendar'
  });
}

async function renderProjectsHeadingCard(config, theme, fontEmbedder) {
  const width = 1280;
  const height = 92;
  let squares = '';
  for (let i = 0; i < 6; i++) {
    squares += `<rect x="${width - 58 - i * 20}" y="38" width="14" height="14" rx="3" fill="${theme.squares[4 - (i % 4)]}" style="animation:buildCycle 12s ease-in-out ${(i * 0.1).toFixed(2)}s infinite"/>`;
  }

  const body = `
    <text x="48" y="52" class="mono" font-size="18" font-weight="700" fill="${theme.text}">FEATURED PROJECTS</text>
    <text x="278" y="52" class="mono" font-size="13" fill="${theme.secondaryText}">// verified repositories &amp; production builds</text>
    ${squares}
  `;

  const fontCss = await fontEmbedder.getCss('FEATURED PROJECTS verified repositories');
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: 'Featured Projects'
  });
}

async function renderProjectCard(project, index, githubData, theme, fontEmbedder) {
  const width = 630;
  const height = 264;

  // Match verified repo from githubData if repoName is set
  const matchedRepo = project.repoName
    ? (githubData?.repositories || []).find(
        (r) => r.name.toLowerCase() === project.repoName.toLowerCase()
      )
    : null;

  const primaryLang = matchedRepo?.primaryLanguage || project.primaryLanguage || 'TypeScript';
  const verifiedUrl = matchedRepo?.url || project.url || null;
  const lines = wrapText(project.description, 58, 3);

  let descSvg = '';
  lines.forEach((line, i) => {
    descSvg += `<text x="34" y="${116 + i * 24}" class="sans" font-size="14.5" fill="${theme.secondaryText}">${esc(line)}</text>`;
  });

  let tagsSvg = '';
  let tagX = 34;
  const tags = (project.tags || []).slice(0, 3);
  tags.forEach((tag, i) => {
    const w = tag.length * 7.8 + 20;
    const delay = (index * 0.15 + i * 0.1).toFixed(2);
    tagsSvg += `
      <g style="animation:fadeCycle 12s ease-in-out ${delay}s infinite">
        <rect x="${tagX}" y="198" width="${w}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${tagX + 10}" y="214" class="mono" font-size="11.5" fill="${theme.text}">${esc(tag)}</text>
      </g>
    `;
    tagX += w + 10;
  });

  const urlDisplay = verifiedUrl ? verifiedUrl.replace(/^https?:\/\//, '') : 'Local / Concept';
  const statusColor = project.url || matchedRepo ? theme.squares[4] : theme.squares[2];

  const body = `
    <rect x="34" y="34" width="12" height="12" rx="3" fill="${statusColor}" style="animation:buildCycle 12s ease-in-out ${(index * 0.15).toFixed(2)}s infinite"/>
    <text x="56" y="45" class="mono" font-size="17" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>
    <rect x="${width - 34 - (project.statusLabel.length * 7.5 + 20)}" y="27" width="${project.statusLabel.length * 7.5 + 20}" height="24" rx="6" fill="${theme.squares[1]}"/>
    <text x="${width - 44}" y="43" text-anchor="end" class="mono" font-size="11" font-weight="700" fill="${theme.text}">${esc(project.statusLabel)}</text>
    <line x1="34" y1="68" x2="${width - 34}" y2="68" stroke="${theme.border}" stroke-width="1"/>
    ${descSvg}
    ${tagsSvg}
    <circle cx="${width - 134}" cy="210" r="5" fill="${theme.squares[3]}"/>
    <text x="${width - 122}" y="214" class="mono" font-size="12" fill="${theme.text}">${esc(primaryLang)}</text>
    <text x="34" y="246" class="mono" font-size="11.5" fill="${theme.squares[3]}">${esc(urlDisplay)}</text>
  `;

  const allText = `${project.name}${project.statusLabel}${project.description}${primaryLang}${tags.join('')}${urlDisplay}`;
  const fontCss = await fontEmbedder.getCss(allText);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: `${project.name} — Project Card`
  });
}

function getSocialButtons(config) {
  const buttons = [
    { id: 'github', label: 'GitHub', sub: `@${config.username}`, slug: 'github', url: config.githubUrl },
    { id: 'linkedin', label: 'LinkedIn', sub: 'Connect', slug: 'linkedin', url: config.linkedinUrl },
    { id: 'email', label: 'Email', sub: config.email, slug: 'mail', url: `mailto:${config.email}` },
    { id: 'website', label: 'Portfolio', sub: 'atozonlinetutors.com', slug: 'globe', url: config.website }
  ];
  if (config.instagramUrl && config.instagramUrl.trim() !== '') {
    buttons.push({
      id: 'instagram',
      label: 'Instagram',
      sub: 'Profile',
      slug: 'instagram',
      url: config.instagramUrl.trim()
    });
  }
  return buttons;
}

async function renderSingleLinkCard(btn, idx, theme, themeMode, fontEmbedder) {
  const width = 300;
  const height = 140;
  const { path: iconPath, hex } = getIconData(btn.slug);
  const iconColor = getContrastingBrandColor(hex, themeMode, theme.text);
  const delay = (idx * 0.14).toFixed(2);

  const body = `
    <rect x="20" y="20" width="10" height="10" rx="2.5" fill="${theme.squares[(idx % 4) + 1]}" style="animation:buildCycle 12s ease-in-out ${delay}s infinite"/>
    <g transform="translate(132, 28) scale(1.5)">
      <path d="${iconPath}" fill="${iconColor}"/>
    </g>
    <text x="150" y="92" text-anchor="middle" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${esc(btn.label)}</text>
    <text x="150" y="114" text-anchor="middle" class="mono" font-size="11" fill="${theme.secondaryText}">${esc(btn.sub)}</text>
  `;

  const fontCss = await fontEmbedder.getCss(`${btn.label}${btn.sub}`);
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: `${btn.label} Link`
  });
}

async function renderLinksOverviewCard(buttons, theme, themeMode, fontEmbedder) {
  const width = 1280;
  const height = 150;
  const count = buttons.length;
  const tileW = Math.floor((width - 80 - (count - 1) * 18) / count);
  const startX = 40;

  let itemsSvg = '';
  buttons.forEach((btn, idx) => {
    const x = startX + idx * (tileW + 18);
    const { path: iconPath, hex } = getIconData(btn.slug);
    const iconColor = getContrastingBrandColor(hex, themeMode, theme.text);
    const delay = (idx * 0.15).toFixed(2);
    itemsSvg += `
      <g style="animation:buildCycle 12s ease-in-out ${delay}s infinite">
        <rect x="${x}" y="24" width="${tileW}" height="102" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
        <g transform="translate(${x + tileW / 2 - 14}, 38) scale(1.2)">
          <path d="${iconPath}" fill="${iconColor}"/>
        </g>
        <text x="${x + tileW / 2}" y="88" text-anchor="middle" class="mono" font-size="14" font-weight="700" fill="${theme.text}">${esc(btn.label)}</text>
        <text x="${x + tileW / 2}" y="108" text-anchor="middle" class="mono" font-size="11" fill="${theme.secondaryText}">${esc(btn.sub)}</text>
      </g>
    `;
  });

  const fontCss = await fontEmbedder.getCss(buttons.map((b) => `${b.label}${b.sub}`).join(''));
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body: itemsSvg,
    title: 'Social Links'
  });
}

async function renderFooterCard(theme, fontEmbedder) {
  const width = 1280;
  const height = 124;

  let barSvg = '';
  const blocks = 28;
  for (let i = 0; i < blocks; i++) {
    const x = 44 + i * 24;
    const delay = (i * 0.06).toFixed(2);
    const fill = theme.squares[Math.min(4, Math.floor((i / blocks) * 4) + 1)];
    barSvg += `<rect x="${x}" y="64" width="18" height="16" rx="3.5" fill="${fill}" style="transform-box:fill-box;transform-origin:center;animation:buildCycle 12s ease-in-out ${delay}s infinite"/>`;
  }

  const body = `
    <text x="44" y="42" class="mono" font-size="14.5" font-weight="700" fill="${theme.text}">$ git push origin main</text>
    <text x="${width - 44}" y="42" text-anchor="end" class="mono" font-size="13" fill="${theme.squares[4]}" style="animation:fadeCycle 12s ease-in-out 1.4s infinite">Everything up-to-date.</text>
    ${barSvg}
  `;

  const fontCss = await fontEmbedder.getCss('$ git push origin main Everything up-to-date.');
  return wrapSvg({
    width,
    height,
    theme,
    fontCss,
    body,
    title: 'Footer'
  });
}

function generateReadme(config, githubData, socialButtons) {
  const pictureBlock = (fileBase, alt, widthAttr) => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/${fileBase}-dark.svg?v=7" />
  <source media="(prefers-color-scheme: light)" srcset="cards/${fileBase}-light.svg?v=7" />
  <img src="cards/${fileBase}-dark.svg?v=7" alt="${esc(alt)}" width="${widthAttr}" />
</picture>`;

  const projectLinks = config.projects.map((p) => {
    const matched = p.repoName
      ? (githubData?.repositories || []).find((r) => r.name.toLowerCase() === p.repoName.toLowerCase())
      : null;
    const url = matched?.url || p.url;
    const pic = pictureBlock(p.id, `${p.name} — ${p.statusLabel}`, '49%');
    return url ? `<a href="${url}">${pic}</a>` : pic;
  });

  const socialHtml = socialButtons
    .map((btn) => {
      const pic = pictureBlock(`link-${btn.id}`, `${btn.label}: ${btn.sub}`, '23%');
      return `<a href="${btn.url}">${pic}</a>`;
    })
    .join('\n  ');

  return `<div align="center">

${pictureBlock('header', `${config.name} — ${config.role}`, '100%')}

<br/>

${pictureBlock('about', 'About Me — Git Commit History', '100%')}

<br/>

${pictureBlock('stack', 'Technology Stack', '100%')}

<br/>

<p align="center">
  ${pictureBlock('stats', 'GitHub Statistics', '49%')}
  ${pictureBlock('languages', 'Programming Languages Breakdown', '49%')}
</p>

${pictureBlock('streak', 'Contribution Streak and Calendar', '100%')}

<br/>

${pictureBlock('projects-heading', 'Featured Projects', '100%')}

<p align="center">
  ${projectLinks[0]}
  ${projectLinks[1]}
</p>
<p align="center">
  ${projectLinks[2]}
  ${projectLinks[3]}
</p>

<p align="center">
  ${socialHtml}
</p>

${pictureBlock('footer', 'Git Terminal Footer — Everything up-to-date.', '100%')}

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  let githubData = null;
  try {
    githubData = JSON.parse(await fs.readFile(GITHUB_DATA_PATH, 'utf8'));
  } catch {
    console.warn('[render] profile/data/github.json not found; rendering with config-only fallback.');
  }

  const [buf400, buf700] = await Promise.all([
    fs.readFile(FONT_400_PATH),
    fs.readFile(FONT_700_PATH)
  ]);
  const fontEmbedder = new FontEmbedder(buf400, buf700);

  await fs.mkdir(CARDS_DIR, { recursive: true });
  const socialButtons = getSocialButtons(config);

  for (const mode of ['light', 'dark']) {
    const theme = config.themes[mode];
    const tasks = [
      ['header', renderHeaderCard(config, githubData, theme, fontEmbedder)],
      ['about', renderAboutCard(config, theme, fontEmbedder)],
      ['stack', renderStackCard(config, theme, mode, fontEmbedder)],
      ['stats', renderStatsCard(githubData, theme, fontEmbedder)],
      ['languages', renderLanguagesCard(githubData, theme, fontEmbedder)],
      ['streak', renderStreakCard(githubData, theme, fontEmbedder)],
      ['projects-heading', renderProjectsHeadingCard(config, theme, fontEmbedder)],
      ['links', renderLinksOverviewCard(socialButtons, theme, mode, fontEmbedder)],
      ['footer', renderFooterCard(theme, fontEmbedder)]
    ];

    config.projects.forEach((proj, idx) => {
      tasks.push([proj.id, renderProjectCard(proj, idx, githubData, theme, fontEmbedder)]);
    });

    socialButtons.forEach((btn, idx) => {
      tasks.push([`link-${btn.id}`, renderSingleLinkCard(btn, idx, theme, mode, fontEmbedder)]);
    });

    const results = await Promise.all(
      tasks.map(async ([name, promise]) => [name, await promise])
    );

    for (const [name, svg] of results) {
      const outFile = path.join(CARDS_DIR, `${name}-${mode}.svg`);
      await fs.writeFile(outFile, svg, 'utf8');
    }
  }

  const readme = generateReadme(config, githubData, socialButtons);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`[render] Generated all light & dark SVG cards in ${path.relative(ROOT_DIR, CARDS_DIR)}/`);
  console.log(`[render] Generated ${path.relative(ROOT_DIR, README_PATH)}`);
}

main().catch((err) => {
  console.error('[render] Error:', err);
  process.exit(1);
});
