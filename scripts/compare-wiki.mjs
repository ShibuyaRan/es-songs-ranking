// 和 Ensemble Stars Wiki 对比，列出网站还没有的歌。需要联网。用法：npm run compare
import { agencies, others } from '../data/index.js';

const API = 'https://ensemble-stars.fandom.com/api.php';
// 确定不收的类型。
const SKIP_CATEGORIES = ['Solo Song', 'Cover Song', 'Ultimate 9 Song', 'New Years Song'].map(name => `Category:${name}`);
const SKIP_TYPES = /stage play only|limited beatmap|global only/i;
// 确定不收的单首歌（Wiki 页面名）：solo 串烧，以及游戏里没有的搞笑曲。
const SKIP_PAGES =
  /^(Solo Medley \(|Ohanashi-dan no Kyoku \(|Ijiwaruna Sena no Zenshin ni Kabi)/;
// 网站已经有，但原名和 Wiki 写法不同的歌：Wiki 页面名 → 网站的歌曲 id。
const SAME_SONG = {
  'ONLY YOUR STARS! (10th Anniversary Mix) (Song)': 's0301',
};

const normalize = text =>
  text
    .replace(/\((album mix|with undead)\)/gi, '')
    .normalize('NFKC')
    .replace(/\((album mix|trickstar ver\.?)\)/gi, '')
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}\u3099\u309a]/gu, '')
    .toLowerCase();

async function readWiki() {
  const pages = [];
  let next = {};
  while (next) {
    const query = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'categorymembers',
      gcmtitle: 'Category:Song',
      gcmlimit: '50',
      prop: 'revisions|categories',
      rvprop: 'content',
      rvslots: 'main',
      cllimit: 'max',
      clcategories: SKIP_CATEGORIES.join('|'),
      ...next,
    });
    const response = await fetch(`${API}?${query}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = await response.json();
    if (!result.query) throw new Error(result.error?.info ?? '没有返回歌曲');
    pages.push(...result.query.pages);
    next = result.continue;
  }
  return pages;
}

function parse(page) {
  const text = page.revisions?.[0].slots.main.content ?? '';
  const field = name => (text.match(new RegExp(`^\\|\\s*${name}\\s*=[ \\t]*(.*)$`, 'm'))?.[1] ?? '').trim();
  const [, month, day, year] = /^(\d+)\/(\d+)\/(\d{4})/.exec(field('Release')) ?? [];
  return {
    page: page.title,
    names: [field('Kanji'), field('Name'), page.title.replace(/ \(Song\)$/, '')].filter(Boolean),
    unit: field('Unit').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replaceAll("''", ''),
    date: year ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : '日期未知',
    skip: Boolean(page.categories?.length) || SKIP_TYPES.test(field('Type')) || SKIP_PAGES.test(page.title),
  };
}

const songs = [...agencies, others]
  .flatMap(group => group.units)
  .flatMap(unit => [unit, ...(unit.subunits ?? [])])
  .flatMap(unit => unit.songs);
const ids = new Set(songs.map(song => song.id));
const known = new Set(songs.map(song => normalize(song.original)));

let wiki;
try {
  wiki = (await readWiki()).map(parse);
} catch (error) {
  console.error(`读取 Wiki 失败：${error.message}`);
  process.exit(1);
}

const missing = wiki
  .filter(song => !song.skip && !ids.has(SAME_SONG[song.page]) && !song.names.some(name => known.has(normalize(name))))
  .sort((a, b) => b.date.localeCompare(a.date));

console.log(`Wiki 上有 ${wiki.length} 首，其中 ${missing.length} 首网站还没有（solo、翻唱、跨年曲、舞台剧等不收的歌没有列出）。`);
console.log('日期是日服的。网站按日服进度加歌，还没有中文名的 title 填 null。');
for (const song of missing) console.log(`  ${song.date}  ${song.unit}  ${song.names[0]}`);
