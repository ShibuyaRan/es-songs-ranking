import { getSong, groups, others, pickLimit, withSubunits } from '../catalog.js';
import { bodyFont, loadFonts, titleFont } from '../fonts.js';
import { getPerson, getPicks } from '../store.js';
import { color, createCanvas, fillRounded, loadImages, roundedPath, toJpeg, unitTextColor } from './canvas.js';

export const RANKING_TITLE = '个人向es歌曲喜好表';
const WIDTH = 1320;
const COLUMNS = 3;
const ROW = 104;
const COVER = 53;

function fillEllipsis(ctx, text, x, y, max) {
  let fitted = text;
  while (ctx.measureText(fitted).width > max && fitted.length > 1) fitted = Array.from(fitted).slice(0, -1).join('');
  if (fitted !== text) fitted = Array.from(fitted).slice(0, -1).join('') + '…';
  ctx.fillText(fitted, x, y);
}

function fillTitle(ctx, title, x, y, max) {
  ctx.font = bodyFont(22, 500);
  const lines = [''];
  for (const char of title) {
    const line = lines.at(-1);
    if (line && ctx.measureText(line + char).width > max) lines.push(char);
    else lines[lines.length - 1] = line + char;
  }
  if (lines.length === 1) return ctx.fillText(title, x, y + 13);
  ctx.fillText(lines[0], x, y);
  fillEllipsis(ctx, lines.slice(1).join(''), x, y + 27, max);
}

function drawUnitName(ctx, unit, logo, cy) {
  if (logo) {
    const maxWidth = unit.exportLogoWidth?.ranking ?? 210;
    const scale = Math.min(maxWidth / logo.naturalWidth, 60 / logo.naturalHeight);
    const width = logo.naturalWidth * scale;
    const height = logo.naturalHeight * scale;
    ctx.drawImage(logo, 165 - width / 2, cy - height / 2, width, height);
    return;
  }
  ctx.save();
  ctx.fillStyle = unitTextColor(unit);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = unit.serifName ? '600 24px Georgia,"Times New Roman",serif' : titleFont(24);
  ctx.fillText(unit.name, 165, cy);
  ctx.restore();
}

function drawEmptySlot(ctx, x, y) {
  fillRounded(ctx, x, y + 30, COVER, COVER, 7, color('gold-3'));
  ctx.save();
  ctx.strokeStyle = color('gold-7');
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  roundedPath(ctx, x, y + 30, COVER, COVER, 7);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = color('gold-8');
  ctx.font = bodyFont(20);
  ctx.fillText('—', x + 65, y + 59);
}

function drawSlot(ctx, index, song, cover, x, y) {
  ctx.fillStyle = color('gold-11');
  ctx.font = bodyFont(15, 600);
  ctx.fillText(`TOP ${index + 1}`, x, y + 24);
  if (!song) return drawEmptySlot(ctx, x, y);
  if (cover) ctx.drawImage(cover, x, y + 30, COVER, COVER);
  else {
    fillRounded(ctx, x, y + 30, COVER, COVER, 7, color('gold-4'));
    ctx.fillStyle = color('gold-9');
    ctx.font = bodyFont(23);
    ctx.fillText('♫', x + 15, y + 64);
  }
  ctx.fillStyle = color('sand-12');
  fillTitle(ctx, song.title, x + 65, y + 49, 243);
}

// showEmpty 为 true 时，没选歌的组合和空名次也画出来。没有内容时返回 null。
export async function drawRanking(showEmpty) {
  const slots = unit => (showEmpty ? pickLimit(unit) : getPicks(unit).length);
  const rows = unit => Math.ceil(slots(unit) / COLUMNS);
  const sections = groups
    .map(group => ({ group, units: group.units.flatMap(withSubunits).filter(slots) }))
    .filter(section => section.units.length);
  if (!sections.length) return null;

  const units = sections.flatMap(section => section.units);
  const songs = units.flatMap(getPicks).map(getSong);
  const titleText = [RANKING_TITLE, '事务所', ...sections.map(section => section.group.name), ...units.map(unit => unit.name)];
  const bodyText = [`填表人：${getPerson()}TOP 0123456789—…♫`, ...songs.map(song => song.title)];
  const [{ images, missing }] = await Promise.all([
    loadImages([...songs.map(song => song.cover), ...units.map(unit => unit.logo)]),
    loadFonts(titleText.join(''), bodyText.join('')),
  ]);

  const hasAgencies = sections.some(({ group }) => group !== others);
  const height =
    185 + (hasAgencies ? 48 : 0) + sections.length * 58 + units.reduce((total, unit) => total + ROW * rows(unit), 0);
  const scale = Math.min(2, Math.sqrt(16000000 / (WIDTH * height)));
  const { canvas, ctx } = createCanvas(WIDTH, height, scale);

  ctx.textAlign = 'center';
  ctx.fillStyle = color('sand-12');
  ctx.font = titleFont(47);
  ctx.fillText(RANKING_TITLE, WIDTH / 2, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = color('sand-11');
  ctx.font = bodyFont(24);
  ctx.fillText(`填表人：${getPerson()}`, WIDTH - 58, 119);
  ctx.textAlign = 'left';

  let y = 152;
  if (hasAgencies) {
    ctx.fillStyle = color('sand-12');
    ctx.font = titleFont(29);
    ctx.fillText('事务所', 50, y + 32);
    y += 48;
  }
  for (const { group, units } of sections) {
    ctx.fillStyle = group === others ? color('sand-12') : color('sand-11');
    ctx.font = titleFont(group === others ? 29 : 22);
    ctx.fillText(group.name, 50, y + 32);
    y += 58;
    for (const unit of units) {
      const boxHeight = 94 + ROW * (rows(unit) - 1);
      fillRounded(ctx, 40, y, 1240, boxHeight, 14, color('sand-1'));
      drawUnitName(ctx, unit, images.get(unit.logo), y + boxHeight / 2);
      const picks = getPicks(unit).map(getSong);
      for (let i = 0; i < slots(unit); i++) {
        const x = 295 + (i % COLUMNS) * 322;
        const top = y + ROW * Math.floor(i / COLUMNS);
        drawSlot(ctx, i, picks[i], images.get(picks[i]?.cover), x, top);
      }
      y += ROW * rows(unit);
    }
  }
  return { blob: await toJpeg(canvas, 0.98), missing };
}
