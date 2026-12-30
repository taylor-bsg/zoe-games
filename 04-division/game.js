// Zoe Divides: the times tables backwards (56 ÷ 7 = 8) against the clock, on
// a 10×10 or 15×15 grid that shows how fast each fact is. Made from Zoe
// Multiplies (../01-times-table/), with the same rules; see SPEC.md. Play
// never ends; the Home button is the way out.

import { createKeypad } from '../shared/keypad.js?v=0.10.0';
import * as sound from '../shared/sound.js?v=0.10.0';
import * as storage from '../shared/storage.js?v=0.10.0';
import * as coins from '../shared/coins.js?v=0.10.0';
import { stars, zip, coins as floatCoins } from '../shared/celebrate.js?v=0.10.0';

const GAME_ID = '04-division'; // the folder name; also the save key
const SIZES = [10, 15]; // normal and advanced grids
const KEEP = 3; // attempts remembered per problem
const SLOW = 5; // seconds: a wrong, missing, or slower attempt scores this
const GREEN = 3; // seconds: a cell whose average is under this is mastered
const GREEN_COLOR = 'rgb(64, 192, 87)';
const FLAME = [[255, 255, 255], [255, 224, 77], [255, 138, 0], [240, 62, 62]]; // white to red
// A new record must beat the last cheer by about ten good answers' worth: a
// 2 s answer takes a fresh cell from SLOW to (2 + SLOW * (KEEP - 1)) / KEEP.
const RECORD_STEP = 10 * Math.log((SLOW * KEEP) / (2 + SLOW * (KEEP - 1)));
const PRAISE = ['Yes!', 'Great!', 'Super!', 'Nice!', 'You got it!'];
// Coins: STEP_PAY for every step the speed score, as shown (to the
// hundredth), gets below the coin mark. Steps are bigger where it's easier
// to get faster (see coinStep).
const STEP_PAY = 5;
const ANSWERS_PER_COIN = 25; // and a coin for every 25 right answers
const HOLD_TO_CLEAR = 1500; // ms; matches the fill animation in index.html
const CLEAR_LABEL = 'Hold to clear scores';

// times: '56/7' -> the last KEEP attempt scores in seconds, oldest first.
// best: grid size -> the speed at the last cheer (lower is better).
// paid: grid size -> the coin mark. The next coins come a step below it,
// and it moves down a step for each payment. Clearing scores keeps it, so
// getting fast again doesn't pay twice.
// rights: right answers ever, on either grid; every ANSWERS_PER_COIN pays a
// coin. Clearing scores keeps it.
const saved = storage.load(GAME_ID, { size: SIZES[0], times: {}, best: {}, paid: {}, rights: 0 });
if (SIZES.indexOf(saved.size) < 0) saved.size = SIZES[0];
if (!isObject(saved.times)) saved.times = {};
if (!isObject(saved.best)) saved.best = {};
if (!isObject(saved.paid)) saved.paid = {};
if (!(saved.rights >= 0 && saved.rights % 1 === 0)) saved.rights = 0;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function $(id) {
  return document.getElementById(id);
}

const grid = $('grid');
const message = $('message');
const sizeButtons = Array.prototype.slice.call(document.querySelectorAll('.size-button'));
const pad = createKeypad($('keypad'), {
  display: $('answer'),
  maxLength: 2, // answers go up to 15
  digitsOnly: true,
  onChange: check,
});

let cells = {}; // '56/7' -> grid cell
let a = 0; // the current problem is (a × b) ÷ a, and b is the answer
let b = 0;
let shownAt = 0; // performance.now() when it appeared, or was resumed
let elapsed = 0; // ms it was on screen before a pause
let answering = false; // waiting for an answer to the current problem
let playing = false;
let paused = false;
let pendingNext = false; // the next problem is due once play resumes
let clearTimer = 0;
let labelTimer = 0;
let holding = false;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// The problem that divides by x and has the answer y, as saved: '56/7' for
// x = 7, y = 8.
function keyOf(x, y) {
  return x * y + '/' + x;
}

function attempts(x, y) {
  const list = saved.times[keyOf(x, y)];
  if (!Array.isArray(list)) return [];
  return list.filter(function (t) {
    return t > 0;
  }).map(function (t) {
    return Math.min(Number(t), SLOW);
  }).slice(-KEEP);
}

// A problem's score: the average of its last KEEP attempts, counting missing
// ones as SLOW.
function score(x, y) {
  const list = attempts(x, y);
  let total = SLOW * (KEEP - list.length);
  list.forEach(function (seconds) {
    total += seconds;
  });
  return total / KEEP;
}

// The speed: the geometric mean of the scores of every problem on the grid.
function speed() {
  const n = saved.size;
  let logs = 0;
  for (let x = 1; x <= n; x++) {
    for (let y = 1; y <= n; y++) logs += Math.log(score(x, y));
  }
  return Math.exp(logs / (n * n));
}

// Green under GREEN seconds. From there up to SLOW: white, yellow, orange,
// red.
function cellColor(seconds) {
  if (seconds < GREEN) return GREEN_COLOR;
  const last = FLAME.length - 1;
  const t = last * Math.min(1, (seconds - GREEN) / (SLOW - GREEN));
  const i = Math.min(last - 1, Math.floor(t));
  const from = FLAME[i];
  const to = FLAME[i + 1];
  return 'rgb(' + from.map(function (c, k) {
    return Math.round(c + (to[k] - c) * (t - i));
  }).join(',') + ')';
}

function addLabel(text) {
  const label = document.createElement('div');
  label.className = 'label';
  label.textContent = text;
  grid.appendChild(label);
}

// Rows are the number to divide by, columns the answer.
function buildGrid() {
  const n = saved.size;
  grid.innerHTML = '';
  cells = {};
  // minmax(0, ...) lets the columns get narrower than their labels.
  grid.style.gridTemplateColumns = 'repeat(' + (n + 1) + ', minmax(0, 1fr))';
  grid.style.gridTemplateRows = 'repeat(' + (n + 1) + ', minmax(0, 1fr))';
  grid.style.gap = n > 10 ? '2px' : '3px';
  addLabel('÷');
  for (let y = 1; y <= n; y++) addLabel(y);
  for (let x = 1; x <= n; x++) {
    addLabel(x);
    for (let y = 1; y <= n; y++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.style.backgroundColor = cellColor(score(x, y));
      cells[keyOf(x, y)] = cell;
      grid.appendChild(cell);
    }
  }
  fitGrid();
}

// Makes the grid the biggest square that fits its box, leaving room for the
// current cell's outline. On phones the cells are too small for labels.
function fitGrid() {
  const box = $('grid-box');
  const side = Math.floor(Math.min(box.clientWidth, box.clientHeight)) - 8;
  grid.style.width = side + 'px';
  grid.style.height = side + 'px';
  const cell = side / (saved.size + 1);
  grid.classList.toggle('is-tiny', cell < 14);
  grid.style.fontSize = Math.max(10, Math.round(cell * 0.45)) + 'px';
}

function hundredths(seconds) {
  return Math.round(seconds * 100);
}

// The step to the next coins below a coin mark, in hundredths of a second:
// 0.03 s over 4 s, 0.02 s over 3 s, and 0.01 s from 3 s down.
function coinStep(mark) {
  return mark > 400 ? 3 : mark > 300 ? 2 : 1;
}

// The coin mark, in hundredths. Before the first start, it's the speed now.
function coinMark() {
  const n = saved.size;
  return hundredths(typeof saved.paid[n] === 'number' ? saved.paid[n] : speed());
}

// The speed score that wins the next coins: a step below the coin mark.
function coinGoal() {
  const mark = coinMark();
  return (mark - coinStep(mark)) / 100;
}

function showSpeed() {
  $('speed').textContent = '⏱ ' + speed().toFixed(2) + ' s';
  $('goal').textContent = '⏱ ' + coinGoal().toFixed(2) + ' s';
  $('record-pay').innerHTML = 'Every ' + (coinStep(coinMark()) / 100).toFixed(2) + ' s faster wins ' +
    STEP_PAY + ' ' + coins.ICON;
}

function showSize() {
  sizeButtons.forEach(function (button) {
    const size = Number(button.getAttribute('data-size'));
    button.setAttribute('aria-pressed', String(size === saved.size));
  });
}

function say(text, kind) {
  message.textContent = text;
  message.className = kind ? 'message ' + kind : 'message';
}

// Marks the answer box (or clears it), replaying the animation.
function mark(kind) {
  const box = pad.display;
  box.classList.remove('is-correct', 'is-wrong', 'is-reveal');
  if (!kind) return;
  void box.offsetWidth; // forces a reflow so the animation restarts
  box.classList.add(kind);
}

function pop(element, kind) {
  element.classList.remove(kind);
  void element.offsetWidth;
  element.classList.add(kind);
}

function start() {
  sound.unlock(); // this tap is what lets iOS play sound
  if (typeof saved.best[saved.size] !== 'number') saved.best[saved.size] = speed();
  // Coins for earlier progress were paid as it happened: the mark starts at
  // her record, or at the speed now.
  if (typeof saved.paid[saved.size] !== 'number') saved.paid[saved.size] = saved.best[saved.size];
  storage.save(GAME_ID, saved);
  $('intro').hidden = true;
  $('setup').hidden = true;
  $('playing').hidden = false;
  $('keypad').hidden = false;
  $('pause-button').style.visibility = 'visible';
  playing = true;
  fitGrid();
  next();
}

// Stops the clock and hides the problem, so a pause isn't thinking time.
function pause() {
  if (!playing || paused) return;
  paused = true;
  if (answering) elapsed += performance.now() - shownAt;
  pad.setEnabled(false);
  showPaused(true);
}

function resume() {
  if (!paused) return;
  paused = false;
  showPaused(false);
  if (pendingNext) {
    pendingNext = false;
    next();
  } else if (answering) {
    shownAt = performance.now();
    pad.setEnabled(true);
  }
}

function showPaused(on) {
  const button = $('pause-button');
  $('playing').hidden = on;
  $('keypad').hidden = on;
  $('paused').hidden = !on;
  $('resume-button').hidden = !on;
  button.textContent = on ? '▶️' : '⏸️';
  button.setAttribute('aria-label', on ? 'Resume' : 'Pause');
}

// A random problem, weighted by the square of its score so slow ones come up
// much more often (a 5 s problem 25 times as often as a 1 s one), but
// never the same one twice in a row.
function choose() {
  const n = saved.size;
  const options = [];
  let total = 0;
  for (let x = 1; x <= n; x++) {
    for (let y = 1; y <= n; y++) {
      if (x === a && y === b) continue;
      const seconds = score(x, y);
      const weight = seconds * seconds;
      options.push({ x: x, y: y, weight: weight });
      total += weight;
    }
  }
  let r = Math.random() * total;
  for (let i = 0; i < options.length; i++) {
    r -= options[i].weight;
    if (r < 0) return options[i];
  }
  return options[options.length - 1];
}

function next() {
  if (paused) {
    pendingNext = true;
    return;
  }
  const problem = choose();
  if (cells[keyOf(a, b)]) cells[keyOf(a, b)].classList.remove('is-current');
  a = problem.x;
  b = problem.y;
  $('question').textContent = a * b + ' ÷ ' + a + ' =';
  say('');
  mark(null);
  pad.clear();
  pad.setEnabled(true);
  answering = true;
  elapsed = 0;
  shownAt = performance.now();
}

// Runs as each digit is typed: right as soon as the answer is complete,
// wrong as soon as a digit can't lead to it. No Enter key needed.
function check(value) {
  const answer = String(b);
  if (value === answer) right();
  else if (answer.indexOf(value) !== 0) wrong();
}

// Saves an attempt at the current problem, repaints its cell and the speed,
// and returns whether the cell just turned green. The cell is outlined only
// now, not while she's thinking, since its column is the answer.
function remember(seconds) {
  const key = keyOf(a, b);
  const before = score(a, b);
  saved.times[key] = attempts(a, b).concat(Math.round(seconds * 100) / 100).slice(-KEEP);
  storage.save(GAME_ID, saved);
  const after = score(a, b);
  const crowned = before >= GREEN && after < GREEN;
  cells[key].style.backgroundColor = cellColor(after);
  cells[key].classList.add('is-current');
  cells[key].classList.remove('is-updated', 'is-crowned');
  pop(cells[key], crowned ? 'is-crowned' : 'is-updated');
  showSpeed();
  return crowned;
}

// True when the speed beats the last cheer by RECORD_STEP, shared across the
// grid's cells.
function newRecord() {
  const n = saved.size;
  const now = speed();
  if (now > saved.best[n] * Math.exp(-RECORD_STEP / (n * n))) return false;
  saved.best[n] = now;
  storage.save(GAME_ID, saved);
  return true;
}

// STEP_PAY coins for each step the speed score, as shown, has passed below
// the coin mark, which moves down by the steps paid. Returns the coins won.
function payCoins() {
  const n = saved.size;
  const now = hundredths(speed());
  let mark = hundredths(saved.paid[n]);
  let steps = 0;
  while (now <= mark - coinStep(mark)) {
    mark -= coinStep(mark);
    steps += 1;
  }
  if (!steps) return 0;
  saved.paid[n] = mark / 100;
  storage.save(GAME_ID, saved);
  coins.earn(GAME_ID, steps * STEP_PAY);
  return steps * STEP_PAY;
}

function right() {
  const seconds = Math.max(0.1, (elapsed + performance.now() - shownAt) / 1000);
  answering = false;
  const time = seconds.toFixed(1) + ' s';
  pad.setEnabled(false);
  const crowned = remember(Math.min(seconds, SLOW));
  const record = newRecord();
  const won = payCoins();
  if (won) showSpeed(); // the goal moves on
  saved.rights += 1;
  storage.save(GAME_ID, saved);
  const milestone = saved.rights % ANSWERS_PER_COIN === 0;
  if (milestone) { // a coin out of the answer box
    coins.earn(GAME_ID, 1);
    setTimeout(function () {
      sound.coin();
      const box = pad.display.getBoundingClientRect();
      floatCoins({ x: box.right, y: box.top }, 1);
    }, won ? 600 : 250);
  }
  mark('is-correct');
  sound.correct();
  stars(pad.display);
  if (record) say('New record! ' + time, 'record');
  else if (crowned) say('👑 Mastered! ' + time, 'good');
  else say(pick(PRAISE) + ' ' + time, 'good');
  let cheerAt = 250;
  if (crowned) {
    stars(cells[keyOf(a, b)]);
    setTimeout(sound.trumpet, 250);
    cheerAt += 1300; // after the trumpet
  }
  if (won) { // the coins come out of the goal, which shows the next one
    setTimeout(function () {
      sound.coin();
      floatCoins($('goal-box'), won);
      pop($('goal-box'), 'is-record');
    }, cheerAt);
    setTimeout(function () {
      $('goal-box').classList.remove('is-record');
    }, cheerAt + 1750);
  }
  if (record) {
    pop($('speed-box'), 'is-record');
    setTimeout(function () {
      sound.cheer();
      zip();
    }, cheerAt);
    setTimeout(function () {
      $('speed-box').classList.remove('is-record');
    }, 2000);
  }
  setTimeout(next, 700);
}

function wrong() {
  answering = false;
  pad.setEnabled(false);
  remember(SLOW);
  mark('is-wrong');
  say('Almost! Remember this one.', 'oops');
  sound.wrong();
  setTimeout(function () {
    pad.display.textContent = String(b);
    mark('is-reveal');
  }, 500);
  setTimeout(next, 2300);
}

// Shows text on the clear button, going back to the usual label after ms.
function clearLabel(text, ms) {
  clearTimeout(labelTimer);
  $('clear-label').textContent = text;
  if (ms) {
    labelTimer = setTimeout(function () {
      $('clear-label').textContent = CLEAR_LABEL;
    }, ms);
  }
}

function startHolding(event) {
  event.preventDefault();
  if (holding) return;
  holding = true;
  $('clear-button').classList.add('is-holding');
  clearLabel('Keep holding…');
  clearTimer = setTimeout(clearScores, HOLD_TO_CLEAR);
}

// Let go before the bar filled: nothing is cleared.
function stopHolding() {
  if (!holding) return;
  holding = false;
  clearTimeout(clearTimer);
  $('clear-button').classList.remove('is-holding');
  clearLabel('Hold until the bar fills', 1500);
}

// Forgets every score, for both grid sizes, and the record marks. The coin
// marks stay, so coins come again only past them.
function clearScores() {
  holding = false;
  $('clear-button').classList.remove('is-holding');
  saved.times = {};
  saved.best = {};
  storage.save(GAME_ID, saved);
  buildGrid();
  showSpeed();
  clearLabel('Scores cleared', 2000);
}

$('clear-button').addEventListener('pointerdown', startHolding);
['pointerup', 'pointercancel', 'pointerleave'].forEach(function (type) {
  $('clear-button').addEventListener(type, stopHolding);
});
// On iPad, keep a long touch from becoming a system long-press (text
// selection, menus, drag and drop), which would cut the hold short.
$('clear-button').addEventListener('touchstart', function (event) {
  event.preventDefault();
}, { passive: false });

sizeButtons.forEach(function (button) {
  button.addEventListener('click', function () {
    saved.size = Number(button.getAttribute('data-size'));
    storage.save(GAME_ID, saved);
    showSize();
    buildGrid();
    showSpeed();
  });
});
$('start-button').addEventListener('click', start);
$('pause-button').addEventListener('click', function () {
  if (paused) resume();
  else pause();
});
$('resume-button').addEventListener('click', resume);
window.addEventListener('resize', fitGrid);

// Leaving the app (switching apps, the iPad sleeping) pauses the game.
document.addEventListener('visibilitychange', function () {
  if (document.hidden) pause();
});
window.addEventListener('pageshow', function (event) {
  if (event.persisted) pause();
});

$('goal-label').innerHTML = 'Win ' + STEP_PAY + ' ' + coins.ICON + ' at';
showSize();
buildGrid();
showSpeed();
