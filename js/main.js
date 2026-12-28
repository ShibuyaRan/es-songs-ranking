import { allUnits, getParent, getSong, getUnit, pickLimit } from './catalog.js';
import { dismissDialog } from './components/dialog.js';
import { hideToast, toast } from './components/toast.js';
import { $ } from './dom.js';
import { openExport } from './export/dialog.js';
import { clearWithUndo, openClearRanking } from './features/clear.js';
import { openLegal } from './features/legal.js';
import { openNameDialog } from './features/name.js';
import { openReorder } from './features/reorder.js';
import { openReview } from './features/review.js';
import { getPerson, getPicks, isSaved, togglePick } from './store.js';
import { homeView } from './views/home.js';
import { refreshUnitView, unitView } from './views/unit.js';

const SITE_TITLE = document.title;
const screen = $('screen');
const page = { parent: null, unit: null }; // 都为 null 时是首页

function renderSummary() {
  const picked = allUnits.reduce((total, unit) => total + getPicks(unit).length, 0);
  const possible = allUnits.reduce((total, unit) => total + pickLimit(unit), 0);
  $('progressText').textContent = `已选 ${picked} 首${isSaved() ? '' : '，没有保存'}`;
  $('bar').style.width = `${(picked / possible) * 100}%`;
  $('nameButton').textContent = getPerson() || '填写昵称';
}

function render() {
  renderSummary();
  $('siteLegal').hidden = page.unit !== null;
  screen.innerHTML = page.unit ? unitView(page.parent, page.unit) : homeView();
  if (page.unit) refreshUnitView(screen, page.unit);
}

function refresh() {
  if (!page.unit) return render();
  renderSummary();
  refreshUnitView(screen, page.unit);
}

function show(unit) {
  const from = page.parent;
  Object.assign(page, { parent: unit && getParent(unit), unit });
  document.title = unit ? `${unit.name} - ${SITE_TITLE}` : SITE_TITLE;
  render();
  // 回到首页时，停在刚才那个组合的位置。
  const tile = !unit && from && screen.querySelector(`[data-key="${from.id}"]`);
  if (tile) {
    tile.scrollIntoView({ block: 'center' });
    tile.focus({ preventScroll: true });
  } else window.scrollTo(0, 0);
}

// 组合页的网址是 #组合id。从首页进组合会多一条浏览记录，组合之间切换不会，所以按一次返回键就能回到首页。
const unitFromUrl = () => getUnit(location.hash.slice(1)) ?? null;

function openUnit(unit) {
  if (page.unit) history.replaceState(history.state, '', `#${unit.id}`);
  else history.pushState({ fromHome: true }, '', `#${unit.id}`);
  show(unit);
}

function backToList() {
  if (history.state?.fromHome) history.back();
  else history.replaceState(null, '', location.pathname + location.search);
  show(null);
}

function goHome() {
  if (page.unit) backToList();
  window.scrollTo(0, 0);
}

window.addEventListener('popstate', () => {
  const unit = unitFromUrl();
  if (unit === page.unit) return;
  dismissDialog();
  show(unit);
});

// 页面切换时自己控制滚动位置，所以刷新后也要自己恢复。浏览器禁止存储时会报错，忽略就好。
const SCROLL_KEY = 'esrank-scroll';
history.scrollRestoration = 'manual';
window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(SCROLL_KEY, window.scrollY);
  } catch {}
});

function restoreScroll() {
  if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
  try {
    window.scrollTo(0, Number(sessionStorage.getItem(SCROLL_KEY)));
  } catch {}
}

const actions = {
  home: backToList,
  unit: id => openUnit(getUnit(id)),
  tab: id => {
    const { scrollY } = window;
    openUnit(getUnit(id));
    window.scrollTo(0, scrollY);
  },
  pick: id => {
    const limit = pickLimit(getSong(id).unit);
    if (!togglePick(id)) return toast(`已选满 ${limit} 首，先取消一首`);
    if (isSaved()) hideToast();
    refresh();
  },
  review: id => openReview(id, refresh),
  reorder: id => openReorder(getUnit(id), refresh),
  'clear-unit': id => clearWithUndo([getUnit(id)], refresh),
  'clear-ranking': () => openClearRanking(refresh),
};

screen.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action](button.dataset.key);
});

// logo 加载失败时显示组合名，封面失败时留出空位。error 事件不冒泡，要在捕获阶段监听。
screen.addEventListener(
  'error',
  ({ target }) => {
    if (target.dataset.fallback) {
      const name = document.createElement('span');
      name.className = 'unit-name';
      name.textContent = target.dataset.fallback;
      target.replaceWith(name);
    } else target.classList.add('failed');
  },
  true,
);

$('homeButton').onclick = goHome;
$('nameButton').onclick = () => openNameDialog(renderSummary);
$('exportButton').onclick = () => openExport(renderSummary);
$('legalButton').onclick = openLegal;

show(unitFromUrl());
restoreScroll();
