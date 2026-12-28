import { allUnits, getSong, getSongs, getUnit, pickLimit } from './catalog.js';
import { toast } from './components/toast.js';
import { legacySongs, legacyUnits } from '../data/legacy-ids.js';

const PREFIX = 'esrank-v2:';
const LEGACY_PREFIX = 'esrank-v1';
export const NAME_LIMIT = 15;

function readKey(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

// 最近一次没存进去的内容。之后存成功了就会移除。
const unsaved = new Set();
export const isSaved = () => unsaved.size === 0;

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    unsaved.delete(key);
  } catch {
    unsaved.add(key);
    toast('浏览器存不下了，关掉页面后这次的改动会丢失', { duration: 6000 });
  }
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const asArray = value => (Array.isArray(value) ? value : []);
const own = (object, key) => (Object.hasOwn(object, key) ? object[key] : undefined);

// 更早的版本在存档里另存了一份歌曲列表，ID 规则也不同，只能靠组合和歌名对上。
function findOlderSong(id) {
  const old = asArray(readKey(LEGACY_PREFIX + 'db')).find(song => song?.id === id);
  const unit = old && getUnit(own(legacyUnits, old.unit));
  return unit?.songs.find(song => song.title === old.title)?.id;
}

const convertSongId = id => own(legacySongs, id) ?? findOlderSong(id);
const convertIds = ids => [...new Set(asArray(ids).map(convertSongId).filter(Boolean))];

const convert = {
  person: value => value,
  ranks: value =>
    Object.fromEntries(
      Object.entries(isObject(value) ? value : {})
        .filter(([name]) => own(legacyUnits, name))
        .map(([name, ids]) => [legacyUnits[name], convertIds(ids)]),
    ),
  reviews: value =>
    Object.fromEntries(
      Object.entries(isObject(value) ? value : {})
        .map(([id, text]) => [convertSongId(id), text])
        .filter(([id]) => id),
    ),
  reviewOrder: convertIds,
};
const legacyKeys = {
  person: 'person',
  ranks: 'ranks',
  reviews: 'songReviews',
  reviewOrder: 'reviewCompletionOrder',
};

// 新键没有数据时才读旧存档；旧存档只读不删。
function load(key) {
  const current = readKey(PREFIX + key);
  if (current !== null) return current;
  const legacy = readKey(LEGACY_PREFIX + legacyKeys[key]);
  if (legacy === null) return null;
  const converted = convert[key](legacy);
  write(key, converted);
  return converted;
}

export const clampName = name => Array.from(name).slice(0, NAME_LIMIT).join('');

const savedPerson = load('person');
let person = typeof savedPerson === 'string' ? clampName(savedPerson) : '';
export const getPerson = () => person;
export function setPerson(name) {
  person = clampName(name);
  write('person', person);
}

const savedRanks = load('ranks');
const ranks = isObject(savedRanks) ? savedRanks : {};

export function getPicks(unit) {
  const available = new Set(getSongs(unit).map(song => song.id));
  return asArray(ranks[unit.id])
    .filter(id => available.has(id))
    .slice(0, pickLimit(unit));
}

export const hasAnyPicks = () => allUnits.some(unit => getPicks(unit).length);

// 已经选满时不做改动，返回 false。
export function togglePick(songId) {
  const { unit } = getSong(songId);
  const picks = getPicks(unit);
  if (picks.includes(songId)) ranks[unit.id] = picks.filter(id => id !== songId);
  else if (picks.length < pickLimit(unit)) ranks[unit.id] = [...picks, songId];
  else return false;
  write('ranks', ranks);
  return true;
}

export function setPicks(unit, ids) {
  ranks[unit.id] = ids;
  write('ranks', ranks);
}

// 返回清掉的内容，可以交给 restorePicks 恢复。
export function clearPicks(units) {
  const cleared = Object.fromEntries(units.map(unit => [unit.id, getPicks(unit)]));
  for (const unit of units) delete ranks[unit.id];
  write('ranks', ranks);
  return cleared;
}

export function restorePicks(cleared) {
  Object.assign(ranks, cleared);
  write('ranks', ranks);
}

const savedReviews = load('reviews');
const reviews = isObject(savedReviews) ? savedReviews : {};

export const getReview = id => (typeof reviews[id] === 'string' ? reviews[id] : '');
export const hasReview = id => getReview(id).trim().length > 0;

const reviewOrder = [
  ...new Set([...asArray(load('reviewOrder')), ...Object.keys(reviews)]),
].filter(hasReview);

export const getReviewOrder = () => [...reviewOrder];

export function setReview(id, text) {
  if (getReview(id) === text) return;
  if (text) reviews[id] = text;
  else delete reviews[id];
  write('reviews', reviews);
}

// 乐评表按写完的先后排序，所以在关闭评语框时才记录。
export function commitReviewOrder(id) {
  const index = reviewOrder.indexOf(id);
  if (hasReview(id) === index >= 0) return;
  if (index >= 0) reviewOrder.splice(index, 1);
  else reviewOrder.push(id);
  write('reviewOrder', reviewOrder);
}
