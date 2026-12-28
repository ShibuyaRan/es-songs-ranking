import { pickLimit, withSubunits } from '../catalog.js';
import { escapeHtml } from '../dom.js';
import { getPicks } from '../store.js';

export const unitName = unit =>
  unit.logo
    ? `<img class="logo" src="${escapeHtml(unit.logo)}" alt="${escapeHtml(unit.name)}" data-fallback="${escapeHtml(unit.name)}">`
    : `<span class="unit-name ${unit.serifName ? 'serif' : ''}">${escapeHtml(unit.name)}</span>`;

const sum = (units, count) => units.reduce((total, unit) => total + count(unit), 0);

export function unitTile(unit) {
  const units = withSubunits(unit);
  const picked = sum(units, u => getPicks(u).length);
  return `
    <button type="button" class="tile" style="--unit:${unit.color}" data-action="unit" data-key="${unit.id}">
      ${unitName(unit)}
      <span class="count ${picked ? 'has-picks' : ''}">${picked} / ${sum(units, pickLimit)}</span>
    </button>`;
}
