const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const ROOT = __dirname;
const ASSETS = path.join(ROOT, 'assets');
const PHOTO_PATH = path.join(ROOT, 'photo.jpg');
const GRID_SIZE = 40;
const TILE_SIZE = 6;
const TILE_GAP = 2;
const STEP = TILE_SIZE + TILE_GAP;
const PADDING = 32;
const PHOTO_SIZE = GRID_SIZE * STEP;
const NAME = '404mohits';
const TEXT_GRID_WIDTH = NAME.length * 6 - 1;
const TEXT_GRID_HEIGHT = 7;
const TEXT_X = PADDING + PHOTO_SIZE + 32;
const TEXT_Y = PADDING + Math.floor((PHOTO_SIZE - TEXT_GRID_HEIGHT * STEP) / 2);
const WIDTH = TEXT_X + TEXT_GRID_WIDTH * STEP + PADDING;
const HEIGHT = PHOTO_SIZE + PADDING * 2;
const CYCLE_SECONDS = 10;

const FONT = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  m: ['00000', '11011', '10101', '10101', '10101', '10101', '10101'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  o: ['00000', '01110', '10001', '10001', '10001', '10001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  t: ['00100', '00100', '11111', '00100', '00100', '00100', '00011'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  s: ['00000', '01111', '10000', '01110', '00001', '00001', '11110'],
  n: ['00000', '11110', '10001', '10001', '10001', '10001', '10001'],
  g: ['00000', '01110', '10001', '10001', '01111', '00001', '01110'],
};

const THEMES = {
  dark: {
    background: '#0d1117',
    photoShades: ['#0e4429', '#006d32', '#26a641', '#39d353', '#7ee787'],
    nameColor: '#7ee787',
  },
  light: {
    background: '#f6f8fa',
    photoShades: ['#d4edda', '#a7d8ae', '#6fbe7c', '#2da44e', '#116329'],
    nameColor: '#116329',
  },
};

function randomInt(max) {
  return Math.floor(Math.random() * max);
}

function buildNameCells() {
  const cells = [];
  let column = 0;
  for (const character of NAME) {
    const glyph = FONT[character];
    if (glyph) {
      for (let x = 0; x < 5; x += 1) {
        for (let y = 0; y < TEXT_GRID_HEIGHT; y += 1) {
          if (glyph[y][x] === '1') cells.push({ x: column + x, y });
        }
      }
    }
    column += 6;
  }
  return cells;
}

function toShadeIndex(gray) {
  const contrasted = Math.max(0, Math.min(255, (gray - 128) * 1.55 + 128));
  if (contrasted < 48) return 0;
  if (contrasted < 96) return 1;
  if (contrasted < 144) return 2;
  if (contrasted < 192) return 3;
  return 4;
}

function rect(x, y, fill, extra = '') {
  return `<rect x="${x}" y="${y}" width="${TILE_SIZE}" height="${TILE_SIZE}" rx="1.4" fill="${fill}"${extra}/>`;
}

function nameCellKeyframes(index, randomColor, revealOrder, revealCount) {
  if (revealOrder === null) {
    return `@keyframes tile-${index}{0%,12%,82%,100%{opacity:1;fill:${randomColor}}19%,72%,77%{opacity:0;fill:${randomColor}}}`;
  }

  const revealStart = 21 + (revealOrder / Math.max(1, revealCount - 1)) * 37;
  const revealEnd = revealStart + 0.65;
  return `@keyframes tile-${index}{0%,12%{opacity:1;fill:${randomColor}}19%,${revealStart.toFixed(2)}%{opacity:0;fill:${randomColor}}${revealEnd.toFixed(2)}%,66%{opacity:1;fill:var(--name-color)}72%,77%{opacity:0;fill:var(--name-color)}82%,100%{opacity:1;fill:${randomColor}}}`;
}

function makeSvg(pixels, themeName) {
  const theme = THEMES[themeName];
  const photo = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const shade = toShadeIndex(pixels.data[y * pixels.info.width + x]);
      photo.push(rect(PADDING + x * STEP, PADDING + y * STEP, theme.photoShades[shade]));
    }
  }

  const nameCells = buildNameCells();
  const targetMap = new Map(nameCells.map((cell, index) => [`${cell.x},${cell.y}`, index]));
  const randomPalette = theme.photoShades.slice(0, 4);
  const animatedCells = [];
  const keyframes = [];
  let index = 0;
  for (let y = 0; y < TEXT_GRID_HEIGHT; y += 1) {
    for (let x = 0; x < TEXT_GRID_WIDTH; x += 1) {
      const targetOrder = targetMap.get(`${x},${y}`);
      const isTarget = targetOrder !== undefined;
      if (!isTarget && Math.random() > 0.64) continue;

      const color = isTarget ? randomPalette[randomInt(randomPalette.length)] : randomPalette[randomInt(randomPalette.length)];
      const animationIndex = index++;
      const revealOrder = isTarget ? targetOrder : null;
      const animation = `tile-${animationIndex}`;
      const animationDuration = `${CYCLE_SECONDS}s`;
      const targetAttrs = isTarget ? ' class="target"' : ' class="random"';
      animatedCells.push(rect(TEXT_X + x * STEP, TEXT_Y + y * STEP, color, `${targetAttrs} style="animation:${animation} ${animationDuration} linear infinite"`));
      keyframes.push(nameCellKeyframes(animationIndex, color, revealOrder, nameCells.length));
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="title description">
  <title id="title">${NAME} animated pixel-art header</title>
  <desc id="description">A green pixel portrait and the name ${NAME}, drawn in animated contribution squares.</desc>
  <style>
    :root{--name-color:${theme.nameColor}}
    ${keyframes.join('\n    ')}
    @media(prefers-reduced-motion:reduce){.random{opacity:0!important}.target{opacity:1!important;fill:var(--name-color)!important;animation:none!important}}
  </style>
  <rect width="${WIDTH}" height="${HEIGHT}" rx="16" fill="${theme.background}"/>
  ${photo.join('\n  ')}
  ${animatedCells.join('\n  ')}
</svg>
`;
}

async function main() {
  await fs.mkdir(ASSETS, { recursive: true });
  const pixels = await sharp(PHOTO_PATH)
    .resize(GRID_SIZE, GRID_SIZE, { fit: 'fill' })
    .greyscale()
    .normalize()
    .linear(1.55, -70.4)
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (const theme of Object.keys(THEMES)) {
    const output = path.join(ASSETS, `header-${theme}.svg`);
    await fs.writeFile(output, makeSvg(pixels, theme), 'utf8');
    console.log(`Created ${path.relative(ROOT, output)}`);
  }
}

main().catch((error) => {
  console.error('Failed to build animated header:', error);
  process.exitCode = 1;
});
