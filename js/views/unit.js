import { allUnits, getSongs, getUnit, pickLimit, withSubunits } from '../catalog.js';
import { refreshSongRow, songRow } from '../components/song-row.js';
import { unitName } from '../components/tile.js';
import { escapeHtml } from '../dom.js';
import { getPicks } from '../store.js';

const pickCount = unit => `${getPicks(unit).length} / ${pickLimit(unit)}`;

function tabs(parent, current) {
  if (!parent.subunits) return '';
  const buttons = withSubunits(parent).map(
    unit =>
      `<button type="button" aria-pressed="${unit === current}" data-action="tab" data-key="${unit.id}">${escapeHtml(unit.name)}<span class="count"></span></button>`,
  );
  return `<div class="segments">${buttons.join('')}</div>`;
}

function stepButton(unit, label, path) {
  const name = unit ? `${label}：${escapeHtml(unit.name)}` : label;
  return `<button type="button" class="icon-button" ${unit ? `data-action="unit" data-key="${unit.id}"` : 'disabled'} aria-label="${name}" title="${name}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg></button>`;
}

// parent 是首页上的组合，unit 是当前显示的组合；只有切到小队时两者不同。
export function unitView(parent, unit) {
  const index = allUnits.indexOf(unit);
  const next = allUnits[index + 1];
  return `
  <button type="button" class="back-link" data-action="home"><svg viewBox="0 0 16 16" width="16" aria-hidden="true"><path d="M13 8H3M7 4L3 8l4 4"/></svg>全部组合</button>
  <div class="hero" style="--unit:${unit.color}">
    ${stepButton(allUnits[index - 1], '上一个', 'M10 3L5 8l5 5')}
    <div class="hero-name">${unitName(unit)}</div>
    ${stepButton(next, '下一个', 'M6 3l5 5-5 5')}
  </div>
  ${tabs(parent, unit)}
  <div class="list-header">
    <span id="pickCount"></span>
    <span class="muted">共 ${unit.songs.length} 首</span>
    <button type="button" class="text-button" id="reorderUnit" data-action="reorder" data-key="${unit.id}" aria-haspopup="dialog">调整名次</button>
    <button type="button" class="text-button" id="clearUnit" data-action="clear-unit" data-key="${unit.id}">清空本组</button>
  </div>
  <div class="songs" style="--unit:${unit.color}">${getSongs(unit).map(songRow).join('')}</div>
  ${next ? `<button type="button" class="secondary next-unit" data-action="unit" data-key="${next.id}">下一个：${escapeHtml(next.name)}</button>` : ''}`;
}

export function refreshUnitView(screen, unit) {
  screen.querySelectorAll('.song').forEach(refreshSongRow);
  screen.querySelector('#pickCount').textContent = `已选 ${pickCount(unit)}`;
  screen.querySelector('#reorderUnit').hidden = getPicks(unit).length < 2;
  screen.querySelector('#clearUnit').hidden = !getPicks(unit).length;
  screen.querySelectorAll('.segments button').forEach(button => {
    button.querySelector('.count').textContent = pickCount(getUnit(button.dataset.key));
  });
}
