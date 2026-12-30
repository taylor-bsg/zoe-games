/** @OnlyCurrentDoc */
// The line above limits this script to the one sheet it's attached to. Google
// asks you to allow just that sheet, and the script can't open any other.
//
// Zoe's Bank, the Google side: a small Apps Script web app that reads the
// spending money from a money tracker sheet and writes purchases into it.
//
// A grown-up pastes this into the sheet (Extensions, then Apps Script) and
// deploys it; each kid's sheet has its own. The steps are in the app, under
// ⚙️. The deployed copy doesn't follow this file: after a change here, paste
// it in again and deploy a new version.
//
// It answers anyone who has its link, so it does very little. In the sheet's
// "Money tracker" tab it only
//   - reads the title (B1) and the spending money (C3), and
//   - adds a purchase in the first free row under the "Date" and
//     "Description" headings: today in B, the reason in C, and the amount, as
//     a negative number, in D. The sheet's formulas carry it on to F and C3.
//
// The app POSTs JSON as plain text and gets JSON back:
//   { action: 'look' }
//   { action: 'spend', id: 'unique', cents: 525, reason: 'a book' }
//   -> { ok: true, title: "Zoe's money tracker", cents: 1975 }
//   -> { ok: false, error: 'What went wrong' }

const TAB = 'Money tracker';
const TITLE = 'B1';
const SPENDING = 'C3';
const MOST_CENTS = 999999;
const REMEMBER = 6 * 60 * 60; // seconds a purchase's id is kept; the longest Google allows

// Opening the script's link in a browser shows that it's working.
function doGet() {
  return HtmlService.createHtmlOutput('<p>The script for Zoe\'s Bank is working. ' +
    'Its link, for the app\'s settings, is this page\'s address.</p>');
}

function doPost(e) {
  let answer;
  try {
    answer = handle(JSON.parse(e.postData.contents));
  } catch (error) {
    answer = { ok: false, error: error.message };
  }
  return ContentService.createTextOutput(JSON.stringify(answer))
    .setMimeType(ContentService.MimeType.JSON);
}

function handle(request) {
  if (request.action === 'look') return look(tracker());
  if (request.action === 'spend') return spend(request);
  throw new Error('The script is older than the app. Paste in the new one and deploy it again.');
}

function tracker() {
  const book = SpreadsheetApp.getActiveSpreadsheet(); // the one this is attached to
  if (!book) {
    throw new Error('The script isn\'t attached to a sheet. In the sheet, choose Extensions, ' +
      'then Apps Script, and set it up there.');
  }
  const tab = book.getSheetByName(TAB);
  if (!tab) throw new Error('The sheet has no "' + TAB + '" tab.');
  return tab;
}

function look(tab) {
  return { ok: true, title: tab.getRange(TITLE).getDisplayValue(), cents: spendingMoney(tab) };
}

// In cents, so amounts add up exactly.
function spendingMoney(tab) {
  const value = tab.getRange(SPENDING).getValue();
  if (typeof value !== 'number') {
    throw new Error('Cell ' + SPENDING + ' of the "' + TAB + '" tab isn\'t an amount.');
  }
  return Math.round(value * 100);
}

function spend(request) {
  const cents = request.cents;
  const reason = String(request.reason || '').trim().slice(0, 200);
  if (!Number.isInteger(cents) || cents < 1 || cents > MOST_CENTS) {
    throw new Error('That isn\'t an amount to spend.');
  }
  if (!reason) throw new Error('Say what it\'s for.');
  if (!request.id) throw new Error('The purchase has no id.');
  const lock = LockService.getScriptLock(); // one purchase at a time, from any device
  if (!lock.tryLock(20000)) throw new Error('The bank is busy. Try again.');
  try {
    const tab = tracker();
    // When an answer gets lost on the way back, the app sends the purchase
    // again with the same id. It's already in the sheet, so don't add it twice.
    const cache = CacheService.getScriptCache();
    const key = 'spent ' + String(request.id).slice(0, 100);
    if (!cache.get(key)) {
      addPurchase(tab, cents, reason);
      cache.put(key, 'yes', REMEMBER);
    }
    return look(tab);
  } finally {
    lock.releaseLock();
  }
}

// Writes the purchase after the last row that has anything in it, and checks
// that the spending money went down by that amount. If not, it takes the row
// back out.
function addPurchase(tab, cents, reason) {
  const rows = tab.getRange(1, 2, tab.getLastRow(), 5).getDisplayValues(); // columns B to F
  const headings = rows.findIndex(function (row) {
    return row[0] === 'Date' && row[1] === 'Description';
  });
  if (headings < 0) {
    throw new Error('The "' + TAB + '" tab has no "Date" and "Description" headings in B and C.');
  }
  let last = headings;
  rows.forEach(function (row, i) {
    if (i > headings && row.join('').trim()) last = i;
  });
  const row = last + 2; // the one after it, and sheets count rows from 1
  if (row > tab.getMaxRows() || !tab.getRange(row, 6).getFormula()) {
    throw new Error('The next row of the "' + TAB + '" tab (row ' + row + ') has no formula in ' +
      'column F. Copy the formulas in E to G down to more rows.');
  }

  const before = spendingMoney(tab);
  const cells = tab.getRange(row, 2, 1, 3);
  try {
    // The ' keeps the reason as text; Sheets would turn "1/2 pizza" into a
    // date and "=)" into a formula.
    cells.setValues([[today(tab.getParent()), '\'' + reason, -cents / 100]]);
    SpreadsheetApp.flush();
    if (before - spendingMoney(tab) !== cents) {
      throw new Error('Cell ' + SPENDING + ' didn\'t go down by the purchase, so it wasn\'t saved.');
    }
  } catch (error) {
    cells.clearContent();
    throw error;
  }
}

// Today in the sheet's time zone, at midnight. The sheet counts a row only if
// its date isn't later than TODAY(), so a time of day would hold it back until
// tomorrow.
function today(book) {
  const zone = book.getSpreadsheetTimeZone();
  const day = Utilities.formatDate(new Date(), zone, 'yyyy-MM-dd');
  return Utilities.parseDate(day, zone, 'yyyy-MM-dd');
}
