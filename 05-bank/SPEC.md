# 05-bank: Zoe's Bank

The user's spec, verbatim (2026-12-30), except that the link to an example
sheet is left out, because no sheet's link may be in this repo:

> Okay let's add a new app/game "Zoe's Bank". This one will be backed by a google sheet, which will be entered and remembered on the device by config panel. No spreadsheet link should be pushed to the GitHub repo. This will allow multiple devices to share the same dataset, and also multiple kids to have separate trackers. The game should show the current spending amount available (C3 of money tracker tab), and have a way to enter a new to spend amount and a reason, which will be inserted after the last non-empty lines of B/C/F (date, reason, negative amount); which will auto update to C3.

## Clarifications

Answers to questions asked before building (2026-12-30):

- **Reaching the sheet:** through a small Google script that a grown-up sets
  up. Google doesn't let a web page write to a sheet with only the sheet's
  link, even when anyone with the link can edit. The other choice was signing
  in to Google on each device, about every hour. (See Changes for how the
  script is limited to one sheet.)
- **Spending more than she has:** allowed. The balance goes below zero, as in
  the sheet, which then shows "Spending balance is negative".
- **Kids:** each device remembers one bank. Devices with the same bank link
  share it, and another kid's device gets the link for that kid's sheet.

## Changes

Asked by the user, verbatim (2026-12-30), on hearing that the first version's
script needed permission to edit all their Google Sheets:

> That seems like a security issue? Isn't there another way to enable world writeability of the sheet?

- "Anyone with the link can edit" works only in Google's own editor. From an
  app, Google takes changes only with someone's permission. The closest thing
  to a sheet anyone can write to is a Google Form that feeds one, but its
  answers go to a tab of their own, not into the tracker's table.
- So the script now belongs to the sheet and asks for that one sheet only
  (`@OnlyCurrentDoc`). Each kid's sheet has its own script, and the script's
  link is the bank link, the only one the app needs. Before, one script served
  every sheet, and the app took the sheet's link too.
- Google's guide to scripts that belong to a sheet says the call this one needs
  (`getActiveSpreadsheet`) isn't available in a web app. People do use it there,
  for example changedetection.io's Google Sheets tutorial (November 2026). If it
  ever fails, the app says "The script isn't attached to a sheet". The fallback
  is the first version's script, set up in a Google account that can open only
  the trackers.

## The sheet

It's a Google Sheet (an Excel file in Drive has to be saved as one first, or
it can't have a script) with a "Money tracker" tab:

- B1 is its title, and C3 the spending money: all of column F, plus the
  spending share of the weekly allowance so far.
- Under the "Date" and "Description" headings, each row has three yellow cells
  to type in: the date (B), the description (C), and the amount (D). Columns
  E, F, and G are formulas: the savings share, the spending share, and a
  status.

The spec says to write the negative amount to F. F is one of the formulas, and
shows a negative amount from D as it is, so a purchase is written to B, C, and
D, and F and C3 follow. Writing over F would break that row's formula and leave
its status at "Complete all 3 fields".

## How it works

- **Money:** the sheet's title and the spending money, with a piggy bank. It
  asks the sheet again each time the app is opened or returned to, so
  allowance, gifts, and purchases from other devices show up. Until the sheet
  answers, last time's amount shows, dimmed.
- **Spend money:** "How much?" on a number pad with a "." key, then "What is it
  for?" on the device's keyboard. Both say what will be left: "You'll have
  $19.75 left", or, in orange, "That's more than you have! You'll be $3.00
  below zero."
- **Saving** adds a row after the last one that has anything in it, dated
  today. The new balance shows, a coin jumps out of the pig, and there's a
  "ching".
- **⚙️ Settings,** for a grown-up: the bank link, Connect, how to set up the
  script (with a button that copies it), and "Forget this bank". Connect tries
  the link and keeps it only if the sheet answers. It's saved on the device and
  nowhere else.
- It uses real money, and has nothing to do with the coins from the games.

## Implementation notes

- **Launcher tile:** 🏦 "Zoe's Bank", "See and spend your money!".
- **The script** (`sheet-script.gs`) runs as the grown-up who deploys it.
  Whoever has its link can read B1 and C3 and add a purchase, and nothing else.
  The sheet itself doesn't have to be shared with anyone. A copy of the sheet
  comes with a copy of the script, which has to be deployed to get its own link.
- **Changing the script:** the deployed copy doesn't follow this repo. Paste the
  new one over it, then Deploy → Manage deployments → Edit → New version, which
  keeps the same link. An old copy answers a request it doesn't know with
  "The script is older than the app".
- **Dates** are today in the sheet's time zone, with no time of day. The sheet
  counts a row only if its date isn't later than TODAY(), so a time would hold
  the purchase back until the next day.
- **Reasons** are written as text, so "1/2 pizza" doesn't turn into a date or
  "=)" into a formula. The box takes 60 characters.
- **Checked when written:** the script takes a row back out, and says so, if C3
  doesn't go down by exactly the purchase. It also stops if the next row has no
  formula in F, for example when the sheet's prepared rows run out.
- **Two devices at once:** the script saves one purchase at a time.
- **Lost answers:** if none comes in 30 s, or the network fails, the purchase
  stays on the screen to send again. Each one has an id that the script
  remembers for 6 hours, so sending it twice adds it once. Backing out instead
  checks the sheet, in case it did get the purchase.
- **Requests** go as plain text with no cookies. That way the browser doesn't
  first ask Google for permission, a question Apps Script can't answer.
- **Typing:** the reason is a text box, not an on-screen pad like the other
  games, so she can write anything. The box and its buttons stay at the top,
  clear of the iPad's keyboard and the bar above it; in landscape the top bar
  makes way.
- **Saved data:** under `zoe-games:05-bank`: `link` (the bank link), and
  `title` and `cents`, the last answer.
