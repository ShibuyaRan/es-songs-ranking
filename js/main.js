import { allUnits, getParent, getSong, getUnit, pickLimit } from './catalog.js';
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

function openUnit(unit) {
  Object.assign(page, { parent: getParent(unit), unit });
  render();
  window.scrollTo(0, 0);
}

function goHome() {
  Object.assign(page, { parent: null, unit: null });
  render();
  window.scrollTo(0, 0);
}

// 从组合页返回时，停在刚才那个组合的位置。
function backToList() {
  const { id } = page.parent;
  goHome();
  const tile = screen.querySelector(`[data-key="${id}"]`);
  tile.scrollIntoView({ block: 'center' });
  tile.focus({ preventScroll: true });
}

const actions = {
  home: backToList,
  unit: id => openUnit(getUnit(id)),
  tab: id => {
    page.unit = getUnit(id);
    render();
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

render();
