// Zoe's Bank: shows the spending money in a Google Sheet and adds purchases
// to it. See SPEC.md. The sheet holds everything. This page reaches it through
// a small script a grown-up sets up in their Google account (sheet-script.gs),
// because a sheet's link alone doesn't let a page write to the sheet. The
// links to the sheet and the script are entered in the settings panel and
// saved only on the device. Never put one in the repo.

import { createKeypad } from '../shared/keypad.js?v=0.10.0';
import * as sound from '../shared/sound.js?v=0.10.0';
import * as storage from '../shared/storage.js?v=0.10.0';

const GAME_ID = '05-bank'; // the folder name; also the save key
const PATIENCE = 30000; // ms to wait for an answer; Google's scripts can be slow to wake up
const SCREENS = ['money', 'how-much', 'what-for', 'settings'];
const NO_ANSWER = 'Can’t reach the bank. Check the Wi-Fi, then try again.';
const FORGET = 'Forget this bank';

// sheet: the id in the sheet's link. script: the script's link. title and
// cents: the sheet's last answer, shown next time until a new one comes.
const saved = storage.load(GAME_ID, { sheet: '', script: '', title: '', cents: 0 });

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function $(id) {
  return document.getElementById(id);
}

const pad = createKeypad($('keypad'), {
  display: $('price'),
  maxLength: 4,
  decimal: true,
  onChange: drawPrice,
});

let price = 0; // cents typed on the "How much?" screen
let purchase = null; // the last one sent, until it's in the sheet
let saving = false;
let stuck = false; // the sheet didn't answer the last look
let latest = 0; // counts requests, so an answer that comes late is ignored
let forgetTimer = 0;

function money(cents) {
  return dollars.format(cents / 100);
}

function connected() {
  return Boolean(saved.sheet && saved.script);
}

function show(name) {
  SCREENS.forEach(function (id) {
    $(id).hidden = id !== name;
  });
  document.body.classList.toggle('is-typing', name === 'what-for');
}

function say(id, text, kind) {
  $(id).textContent = text;
  $(id).className = kind ? 'message ' + kind : 'message';
}

// Plays an element's animation again from the start.
function replay(element, kind) {
  element.classList.remove(kind);
  void element.getBoundingClientRect(); // forces a reflow so the animation restarts
  element.classList.add(kind);
}

// Sends a request to the script and gets its answer, or { ok: false } with no
// error when there isn't one.
function ask(script, request) {
  const control = new AbortController();
  const timer = setTimeout(function () {
    control.abort();
  }, PATIENCE);
  return fetch(script, {
    method: 'POST',
    // Sent as a string, this counts as plain text, which a browser may send to
    // another site without checking first. Apps Script can't answer a check.
    body: JSON.stringify(request),
    credentials: 'omit',
    signal: control.signal,
  }).then(function (response) {
    return response.json();
  }).catch(function () {
    return null;
  }).then(function (answer) {
    clearTimeout(timer);
    return answer || { ok: false };
  });
}

function drawMoney() {
  const on = connected();
  const balance = $('balance');
  const text = money(saved.cents);
  $('title').textContent = on ? saved.title : 'This bank isn’t connected yet.';
  balance.hidden = !on;
  balance.textContent = text;
  balance.style.setProperty('--chars', text.length);
  balance.classList.toggle('is-negative', saved.cents < 0);
  $('label').textContent = !on ? 'Ask a grown-up to connect it to a Google Sheet.' :
    saved.cents < 0 ? 'You’ve spent more than you had.' : 'to spend';
  $('money-button').textContent = !on ? 'Connect' : stuck ? 'Try again' : 'Spend money';
}

// Keeps an answer from the sheet and shows it.
function remember(answer) {
  saved.title = answer.title;
  saved.cents = answer.cents;
  storage.save(GAME_ID, saved);
  stuck = false;
  $('balance').classList.remove('is-old');
  drawMoney();
}

// Asks the sheet for the spending money now, so allowance, gifts, and
// purchases from other devices show up.
function refresh() {
  if (!connected() || saving) return;
  latest += 1;
  const mine = latest;
  stuck = false;
  drawMoney();
  $('balance').classList.add('is-old');
  say('news', 'Checking…');
  ask(saved.script, { action: 'look', sheet: saved.sheet }).then(function (answer) {
    if (mine !== latest) return;
    if (answer.ok) {
      remember(answer);
      say('news', '');
    } else {
      stuck = true;
      drawMoney();
      say('news', answer.error || NO_ANSWER, 'oops');
    }
  });
}

function startPurchase() {
  sound.unlock(); // this tap is what lets iOS play sound
  purchase = null;
  pad.clear();
  $('reason').value = '';
  drawPrice();
  show('how-much');
}

// What the typed price leaves her with, on both screens for a purchase.
function drawPrice() {
  price = Math.round(Number(pad.value) * 100);
  const left = saved.cents - price;
  let text = '';
  if (price && left >= 0) text = 'You’ll have ' + money(left) + ' left.';
  else if (price) text = 'That’s more than you have! You’ll be ' + money(-left) + ' below zero.';
  ['price-note', 'reason-note'].forEach(function (id) {
    say(id, text, left < 0 ? 'oops' : '');
  });
  $('save-button').textContent = 'Spend ' + money(price);
}

function askReason() {
  if (!price) {
    say('price-note', 'Type how much first.', 'oops');
    replay(pad.display, 'is-nudged');
    return;
  }
  show('what-for');
  $('reason').focus(); // within the tap, so the iPad opens its keyboard
}

function savePurchase(event) {
  event.preventDefault();
  if (saving) return;
  const reason = $('reason').value.trim();
  if (!reason) {
    say('reason-note', 'Type what it’s for first.', 'oops');
    replay($('reason'), 'is-nudged');
    $('reason').focus();
    return;
  }
  // When no answer comes, the purchase may still have reached the sheet. The
  // same purchase keeps its id, so sending it again can't add it twice.
  if (!purchase || purchase.cents !== price || purchase.reason !== reason) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
    purchase = { action: 'spend', sheet: saved.sheet, id: id, cents: price, reason: reason };
  }
  latest += 1;
  $('reason').blur(); // puts the iPad's keyboard away
  setSaving(true);
  ask(saved.script, purchase).then(function (answer) {
    setSaving(false);
    if (!answer.ok) {
      say('reason-note', answer.error || NO_ANSWER, 'oops');
      sound.wrong();
      return;
    }
    purchase = null;
    remember(answer);
    say('news', 'Saved! You spent ' + money(price) + '.', 'good');
    showMoney();
    replay($('balance'), 'is-new');
    replay($('pig'), 'is-spending');
    sound.coin();
  });
}

function setSaving(on) {
  saving = on;
  $('reason').disabled = on;
  $('back-button').disabled = on;
  $('save-button').disabled = on;
  $('save-button').textContent = on ? 'Saving…' : 'Spend ' + money(price);
}

function showMoney() {
  show('money');
  window.scrollTo(0, 0); // the iPad's keyboard can leave the page scrolled
}

// Back to the money without saving. A purchase that was sent but not answered
// may be in the sheet all the same, so look, or she might enter it again.
function giveUp() {
  showMoney();
  if (purchase) refresh();
}

// The id in a Google Sheet's link, or '' if it isn't one.
function sheetId(link) {
  const match = /^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/.exec(link.trim());
  return match ? match[1] : '';
}

// A script's Web app link, or '' if it isn't one. Drops the account number
// (/u/1) that Google adds for people signed in to more than one account.
function scriptLink(link) {
  const match = /^https:\/\/script\.google\.com\/[\w.\/-]*s\/[\w-]+\/exec/.exec(link.trim());
  return match ? match[0].replace(/\/u\/\d+\//, '/') : '';
}

function openSettings() {
  if (saving) return;
  $('sheet-link').value = saved.sheet ? 'https://docs.google.com/spreadsheets/d/' + saved.sheet + '/edit' : '';
  $('script-link').value = saved.script;
  $('forget-button').hidden = !connected();
  $('forget-button').textContent = FORGET;
  say('settings-note', '');
  show('settings');
  if ($('script-text').value) return;
  fetch('sheet-script.gs?v=0.10.0').then(function (response) {
    return response.text();
  }).then(function (text) {
    $('script-text').value = text;
    $('copy-button').disabled = false;
  }).catch(function () {
    // Offline: the box stays empty until the panel is opened again.
  });
}

function refuse(field, text) {
  say('settings-note', text, 'oops');
  replay($(field), 'is-nudged');
  $(field).focus();
}

// Tries the links, and keeps them only if the sheet answers.
function connect(event) {
  event.preventDefault();
  const sheet = sheetId($('sheet-link').value);
  const script = scriptLink($('script-link').value);
  if (!sheet && /^\s*https:\/\/drive\.google\.com\//.test($('sheet-link').value)) {
    refuse('sheet-link', 'That’s a link to a file in Google Drive. If it’s an Excel file, open it, ' +
      'choose File → Save as Google Sheets, and use the new sheet’s link.');
    return;
  }
  if (!sheet) {
    refuse('sheet-link', 'Paste the sheet’s link. It starts with https://docs.google.com/spreadsheets/');
    return;
  }
  if (!script) {
    refuse('script-link', 'Paste the script’s Web app link. It starts with https://script.google.com/ ' +
      'and ends in /exec.');
    return;
  }
  setConnecting(true);
  say('settings-note', '');
  ask(script, { action: 'look', sheet: sheet }).then(function (answer) {
    setConnecting(false);
    if (!answer.ok) {
      say('settings-note', answer.error || 'No answer from the script. Check the Wi-Fi, the script ' +
        'link, and that its “Who has access” is set to Anyone.', 'oops');
      return;
    }
    latest += 1;
    purchase = null;
    saved.sheet = sheet;
    saved.script = script;
    remember(answer);
    say('news', 'Connected!', 'good');
    showMoney();
  });
}

function setConnecting(on) {
  $('connect-button').disabled = on;
  $('connect-button').textContent = on ? 'Connecting…' : 'Connect';
}

function copyScript() {
  const box = $('script-text');
  function byHand() {
    box.focus();
    box.select();
    $('copy-button').textContent = 'It’s selected: now copy it';
  }
  if (!navigator.clipboard) { // only pages served over https have it
    byHand();
    return;
  }
  navigator.clipboard.writeText(box.value).then(function () {
    $('copy-button').textContent = 'Copied!';
  }, byHand);
}

// Takes two taps, so a stray one can't disconnect the bank. The sheet itself
// isn't touched.
function forget() {
  const button = $('forget-button');
  clearTimeout(forgetTimer);
  if (button.textContent === FORGET) {
    button.textContent = 'Tap again to forget it';
    forgetTimer = setTimeout(function () {
      button.textContent = FORGET;
    }, 3000);
    return;
  }
  latest += 1;
  purchase = null;
  storage.clear(GAME_ID);
  saved.sheet = '';
  saved.script = '';
  saved.title = '';
  saved.cents = 0;
  say('news', '');
  drawMoney();
  showMoney();
}

$('money-button').addEventListener('click', function () {
  if (!connected()) openSettings();
  else if (stuck) refresh();
  else startPurchase();
});
$('cancel-button').addEventListener('click', giveUp);
$('next-button').addEventListener('click', askReason);
$('back-button').addEventListener('click', function () {
  drawPrice();
  show('how-much');
});
$('what-for').addEventListener('submit', savePurchase);
$('settings-button').addEventListener('click', openSettings);
$('settings-back').addEventListener('click', giveUp);
$('settings-form').addEventListener('submit', connect);
$('copy-button').addEventListener('click', copyScript);
$('forget-button').addEventListener('click', forget);

// Enter on a real keyboard, after typing the price.
document.addEventListener('keydown', function (event) {
  if (event.key !== 'Enter' || $('how-much').hidden || event.target.tagName === 'BUTTON') return;
  event.preventDefault(); // or it would also press Enter in the reason box
  askReason();
});

// Coming back to the app may be a while later, so check again.
document.addEventListener('visibilitychange', function () {
  if (!document.hidden) refresh();
});
window.addEventListener('pageshow', function (event) {
  if (event.persisted) refresh();
});

drawMoney();
refresh();
