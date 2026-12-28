import { getSong, groups, others, withSubunits } from '../catalog.js';
import { bodyFont, loadFonts, titleFont } from '../fonts.js';
import { getReview, getReviewOrder } from '../store.js';
import { splitText } from '../text.js';
import { color, createCanvas, fillRounded, loadImages, roundedPath, toJpeg, unitTextColor } from './canvas.js';

export const REVIEW_TITLE = '个人向es乐评';

const COLUMNS = 3;
const ROWS_PER_PAGE = 4;
const WIDTH = 1800;
const MARGIN = 36;
const FIRST_COLUMN = 249;
const COLUMN_STEP = 505;
const COVER = 102;
const TEXT_OFFSET = 119;
const TEXT_WIDTH = 357;
const LINE = 30;
const TITLE_LINE = 33;

const DARK = color('sand-12');
const SOFT = color('sand-11');
const WOOD = color('gold-11');
const songFont = size => bodyFont(size, 700);

function chunk(list, size) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  return chunks;
}

// 每行最多三首同组合的歌，每页四行。
export function reviewPages() {
  const songs = getReviewOrder().map(getSong).filter(Boolean);
  const rows = groups.flatMap(group =>
    group.units.flatMap(withSubunits).flatMap(unit =>
      chunk(songs.filter(song => song.unit === unit), COLUMNS).map(entries => ({
        group,
        unit,
        entries: entries.map(song => ({ song, review: getReview(song.id) })),
      })),
    ),
  );
  return chunk(rows, ROWS_PER_PAGE);
}

// 换行时避免标点落在行首、前引号落在行尾。
function wrap(ctx, text, width) {
  const notAtStart = /^[，。！？、；：）》」】”’…,.!?;:）)]/u;
  const notAtEnd = /^[（《「【“‘(]/u;
  const lines = [];
  for (const paragraph of text.split(/\r\n?|\n/)) {
    const chars = splitText(paragraph);
    if (!chars.length) lines.push('');
    for (let start = 0; start < chars.length; ) {
      let end = start + 1;
      while (end < chars.length && ctx.measureText(chars.slice(start, end + 1).join('')).width <= width) end++;
      if (end < chars.length) {
        while (end > start + 1 && (notAtStart.test(chars[end]) || notAtEnd.test(chars[end - 1]))) end--;
      }
      lines.push(chars.slice(start, end).join(''));
      start = end;
    }
  }
  return lines;
}

function measure(rows) {
  const ctx = document.createElement('canvas').getContext('2d');
  const sections = [];
  const bands = [];
  let y = 112;
  rows.forEach(({ group, unit, entries }, index) => {
    if (sections.at(-1)?.group !== group) {
      sections.push({ group, y });
      y += 63;
    }
    if (bands.at(-1)?.unit !== unit) bands.push({ unit, y, rows: [] });
    const band = bands.at(-1);
    const items = entries.map(({ song, review }) => {
      ctx.font = songFont(25);
      const title = wrap(ctx, song.title, TEXT_WIDTH);
      ctx.font = bodyFont(20);
      return { song, title, body: wrap(ctx, review, TEXT_WIDTH) };
    });
    const titleHeight = TITLE_LINE * Math.max(...items.map(item => item.title.length));
    const bodyHeight = LINE * Math.max(6, ...items.map(item => item.body.length));
    const height = titleHeight + bodyHeight + 44;
    band.rows.push({ y, height, titleHeight, bodyHeight, items });
    y += height;
    band.height = y - band.y;
    if (rows[index + 1]?.unit !== unit) y += 14;
  });
  return { sections, bands, height: y + 22 };
}

function painter(ctx) {
  return {
    label(text, x, y, size, fill, { align = 'left', font = bodyFont, max = 1730 } = {}) {
      ctx.font = font(size);
      ctx.fillStyle = fill;
      ctx.textAlign = align;
      ctx.fillText(text, x, y, max);
    },
    line(x1, y1, x2, y2, stroke = color('gold-5')) {
      ctx.beginPath();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },
  };
}

function drawSection(ctx, { label, line }, { group, y }) {
  const isOther = group === others;
  const title = isOther ? group.name : '事务所';
  label(title, 49, y + 30, 26, DARK, { font: titleFont });
  let end = 49 + ctx.measureText(title).width;
  if (!isOther) {
    label(group.name, end + 22, y + 31, 21, WOOD, { font: titleFont });
    end += 22 + ctx.measureText(group.name).width;
  }
  line(end + 22, y + 31, WIDTH - 43, y + 31, color('gold-6'));
}

function drawUnitName(ctx, { label }, unit, logo, cy) {
  const middle = (MARGIN + FIRST_COLUMN - 22) / 2;
  if (logo) {
    const maxWidth = unit.exportLogoWidth?.review ?? 158;
    const scale = Math.min(maxWidth / logo.naturalWidth, 86 / logo.naturalHeight);
    const width = scale * logo.naturalWidth;
    const height = scale * logo.naturalHeight;
    ctx.drawImage(logo, middle - width / 2, cy - height / 2, width, height);
  } else if (unit.serifName) {
    ctx.font = '600 28px Georgia,"Times New Roman",serif';
    ctx.fillStyle = unitTextColor(unit);
    ctx.textAlign = 'center';
    ctx.fillText(unit.name, middle, cy, 174);
  } else {
    label(unit.name, middle, cy, 28, unitTextColor(unit), { align: 'center', font: titleFont, max: 174 });
  }
}

function drawItem(ctx, { label }, { song, title, body }, row, x, cover) {
  const textX = x + TEXT_OFFSET;
  const textY = row.y + 18;
  const coverY = row.y + (row.height - COVER) / 2;
  if (cover) {
    ctx.save();
    roundedPath(ctx, x, coverY, COVER, COVER, 12);
    ctx.clip();
    ctx.drawImage(cover, x, coverY, COVER, COVER);
    ctx.restore();
  } else {
    fillRounded(ctx, x, coverY, COVER, COVER, 12, color('gold-4'));
    label('♫', x + COVER / 2, coverY + COVER / 2, 30, WOOD, { align: 'center' });
  }
  title.forEach((text, i) =>
    label(text, textX, textY + 16.5 + TITLE_LINE * i, 25, DARK, { font: songFont, max: TEXT_WIDTH }),
  );

  let firstLine = textY + row.titleHeight + 8 + (row.bodyHeight - (body.length - 1) * LINE) / 2;
  if (body.length <= 4) {
    // 短评语按实际字形高度和封面居中对齐。
    ctx.font = bodyFont(20);
    const ascent = ctx.measureText(body[0] || '乐').actualBoundingBoxAscent;
    const descent = ctx.measureText(body.at(-1) || '乐').actualBoundingBoxDescent;
    firstLine = coverY + COVER / 2 - ((body.length - 1) * LINE) / 2 + (ascent - descent) / 2;
  }
  body.forEach((text, i) => label(text, textX, firstLine + i * LINE, 20, SOFT, { max: TEXT_WIDTH }));
}

export async function drawReviewPage(rows, author) {
  // 换行位置按字宽计算，要等字体下载好才能量。
  const titleText = rows.flatMap(({ group, unit }) => [group.name, unit.name]);
  const bodyText = rows.flatMap(({ entries }) => entries.flatMap(({ song, review }) => [song.title, review]));
  await loadFonts(`${REVIEW_TITLE}事务所${titleText.join('')}`, `填表人：${author}♫乐${bodyText.join('')}`);
  const { sections, bands, height } = measure(rows);
  const { images, missing } = await loadImages([
    ...bands.map(band => band.unit.logo),
    ...rows.flatMap(row => row.entries.map(entry => entry.song.cover)),
  ]);
  const scale = Math.min(2, Math.sqrt(14000000 / (WIDTH * height)), 8190 / height);
  const { canvas, ctx } = createCanvas(WIDTH, height, scale);
  const paint = painter(ctx);
  ctx.textBaseline = 'middle';

  paint.label(REVIEW_TITLE, WIDTH / 2, 65, 46, DARK, { align: 'center', font: titleFont, max: 900 });
  paint.label(`填表人：${author}`, WIDTH - 53, 85, 22, color('sand-11'), { align: 'right', max: 370 });
  for (const section of sections) drawSection(ctx, paint, section);
  for (const band of bands) {
    fillRounded(ctx, MARGIN, band.y, WIDTH - 2 * MARGIN, band.height, 20, color('sand-1'));
    drawUnitName(ctx, paint, band.unit, images.get(band.unit.logo), band.y + band.height / 2);
    paint.line(FIRST_COLUMN - 22, band.y + 23, FIRST_COLUMN - 22, band.y + band.height - 23);
    for (const row of band.rows) {
      if (row.y !== band.y) paint.line(FIRST_COLUMN, row.y, WIDTH - 60, row.y);
      row.items.forEach((item, i) => {
        const x = FIRST_COLUMN + i * COLUMN_STEP;
        if (i) paint.line(x - 15, row.y + 28, x - 15, row.y + row.height - 28);
        drawItem(ctx, paint, item, row, x, images.get(item.song.cover));
      });
    }
  }
  try {
    return { blob: await toJpeg(canvas, 0.97), missing };
  } finally {
    canvas.width = canvas.height = 1; // 立刻释放内存，手机上连续生成多页时需要
  }
}
