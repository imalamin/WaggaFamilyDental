/**
 * Wagga Family Dentist — appointment request backend (Google Sheets).
 *
 * SETUP (about 5 minutes, done in the PRACTICE's own Google account):
 * 1. Create a Google Sheet called "Appointment Requests".
 * 2. Extensions → Apps Script → paste this file → Save.
 * 3. Project Settings → Script properties → add:
 *      TOKEN            = a long random string (same value as SHEET_TOKEN on Vercel)
 *      RECEPTION_EMAIL  = reception@waggafamilydentist.com.au
 * 4. Run `setup` once (authorise when asked). It creates the "Requests" tab.
 * 5. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 *    Copy the /exec URL into SHEET_WEBHOOK_URL on Vercel, set DEMO_MODE=false.
 *
 * Reception works the "Requests" tab: change Status to Confirmed / Declined /
 * Cancelled. A Declined or Cancelled row frees the time slot again.
 */

const SHEET_NAME = 'Requests';
const HEADERS = ['Ref', 'Received', 'Status', 'Location', 'Date', 'Time', 'Visit type',
                 'Name', 'Phone', 'Email', 'New/Existing', 'Note', 'Location id'];

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  sh.setFrozenRows(1);
  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Requested', 'Confirmed', 'Declined', 'Cancelled'], true).build();
  sh.getRange('C2:C').setDataValidation(statusRule);
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function sheet_() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME); }

// Slots already held (Requested or Confirmed), as "YYYY-MM-DD HH:MM".
function heldSlots_(locationId) {
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rows = sh.getRange(2, 1, last - 1, HEADERS.length).getDisplayValues();
  return rows
    .filter(r => r[12] === locationId && (r[2] === 'Requested' || r[2] === 'Confirmed'))
    .map(r => r[4] + ' ' + r[5]);
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.token !== prop_('TOKEN')) return json_({ ok: false, error: 'unauthorised' });
  if (p.action === 'booked') return json_({ ok: true, booked: heldSlots_(p.location) });
  return json_({ ok: false, error: 'unknown_action' });
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  if (d.token !== prop_('TOKEN')) return json_({ ok: false, error: 'unauthorised' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const key = d.date + ' ' + d.time;
    if (heldSlots_(d.location).indexOf(key) !== -1) return json_({ ok: false, error: 'slot_taken' });

    const ref = 'WFD-' + Utilities.formatDate(new Date(), 'Australia/Sydney', 'yyMMdd') + '-' +
                Math.random().toString(36).slice(2, 6).toUpperCase();
    // Leading apostrophe keeps Sheets from reformatting dates/times/phones.
    sheet_().appendRow([ref, new Date(), 'Requested', d.locationLabel, "'" + d.date, "'" + d.time,
      d.visitLabel, d.name, "'" + d.phone, d.email || '', d.patientStatus, d.note || '', d.location]);

    const to = prop_('RECEPTION_EMAIL');
    if (to) {
      MailApp.sendEmail({
        to: to,
        subject: 'New appointment request ' + ref + ' — ' + d.locationLabel + ' ' + d.date + ' ' + d.time,
        body: [
          'A new appointment request came in from the website.',
          '', 'Ref: ' + ref, 'Location: ' + d.locationLabel, 'Requested time: ' + d.date + ' ' + d.time,
          'Visit type: ' + d.visitLabel, 'Name: ' + d.name, 'Phone: ' + d.phone,
          'Email: ' + (d.email || '-'), 'Patient: ' + d.patientStatus, 'Note: ' + (d.note || '-'),
          '', 'Please call the patient to confirm, then update the Status column in the sheet.'
        ].join('\n'),
      });
    }
    return json_({ ok: true, ref: ref });
  } finally {
    lock.releaseLock();
  }
}
