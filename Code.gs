/**
 * ============================================================================
 *  SATUKENDALI — Backend API (satu file untuk semua layanan)
 *  Deploy file ini di SETIAP akun Google yang ingin Anda pantau (8–9 akun).
 *  Setiap deployment menghasilkan satu URL /exec yang didaftarkan di aplikasi.
 * ============================================================================
 *
 *  CARA PEMASANGAN (per akun):
 *  1. Login ke akun Google target → buka https://script.google.com → Proyek baru.
 *  2. Hapus isi editor, tempel SELURUH file ini, simpan (nama bebas).
 *  3. Fitur Contacts / Chat / Classroom memakai REST API:
 *     - Buka Project Settings (ikon gir) → centang
 *       "Show appsscript.json manifest file in editor".
 *     - Buka appsscript.json, ganti isinya dengan JSON di bawah ini.
 *     - Di Google Cloud Console proyek terkait, aktifkan:
 *       People API, Google Chat API, Google Classroom API.
 *       (Gmail/Drive/Sheets/Docs/Slides/Forms/Calendar/Maps/Translate
 *        langsung jalan tanpa langkah ini.)
 *  4. Deploy → New deployment → type: Web app
 *     - Description : SatuKendali
 *     - Execute as  : Me (akun pemilik)
 *     - Who has access : Anyone
 *     → Deploy → salin URL yang berakhiran /exec.
 *  5. Di aplikasi SatuKendali: Akun → Tambah Akun → tempel URL tersebut.
 *
 *  Kode login default: 085813981751
 *  (bisa diganti tanpa edit kode: Project Settings → Script Properties →
 *   tambah property LOGIN_CODE = kode baru)
 *
 *  appsscript.json yang disarankan:
 *  {
 *    "timeZone": "Asia/Jakarta",
 *    "runtimeVersion": "V8",
 *    "exceptionLogging": "STACKDRIVER",
 *    "webapp": { "executeAs": "USER_DEPLOYING", "access": "ANYONE_ANONYMOUS" },
 *    "oauthScopes": [
 *      "https://mail.google.com/",
 *      "https://www.googleapis.com/auth/gmail.modify",
 *      "https://www.googleapis.com/auth/gmail.compose",
 *      "https://www.googleapis.com/auth/drive",
 *      "https://www.googleapis.com/auth/spreadsheets",
 *      "https://www.googleapis.com/auth/documents",
 *      "https://www.googleapis.com/auth/presentations",
 *      "https://www.googleapis.com/auth/forms",
 *      "https://www.googleapis.com/auth/calendar",
 *      "https://www.googleapis.com/auth/contacts",
 *      "https://www.googleapis.com/auth/classroom.courses",
 *      "https://www.googleapis.com/auth/classroom.announcements",
 *      "https://www.googleapis.com/auth/classroom.coursework.students",
 *      "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
 *      "https://www.googleapis.com/auth/classroom.rosters.readonly",
 *      "https://www.googleapis.com/auth/chat.spaces",
 *      "https://www.googleapis.com/auth/chat.messages",
 *      "https://www.googleapis.com/auth/script.external_request",
 *      "https://www.googleapis.com/auth/userinfo.email"
 *    ]
 *  }
 * ============================================================================
 */

var SK_VERSION = '1.0.0';
var SK_LOGIN_DEFAULT = '085813981751';
var SK_STORE_FOLDER = 'SatuKendali Data';
var SK_MAX_B64 = 12 * 1024 * 1024; // batas aman payload file

/* ============================== ENTRY POINT ============================== */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action && p.code) {
    if (String(p.code) !== skCode_()) return skJson_({ ok: false, error: 'Kode login salah.' });
    try { return skJson_({ ok: true, data: skRoute_(p.action, p) }); }
    catch (err) { return skJson_({ ok: false, error: skErr_(err) }); }
  }
  return skJson_({ ok: true, data: { service: 'SatuKendali API', version: SK_VERSION, time: new Date().toISOString() } });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); }
  catch (err) { return skJson_({ ok: false, error: 'Payload tidak valid (harus JSON).' }); }
  if (String(req.code || '') !== skCode_()) return skJson_({ ok: false, error: 'Kode login salah.' });
  try { return skJson_({ ok: true, data: skRoute_(String(req.action || ''), req.payload || {}) }); }
  catch (err) { return skJson_({ ok: false, error: skErr_(err) }); }
}

function skJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function skCode_() {
  return PropertiesService.getScriptProperties().getProperty('LOGIN_CODE') || SK_LOGIN_DEFAULT;
}
function skErr_(err) { return String((err && err.message) || err); }

/* ================================ ROUTER ================================= */

function skRoute_(a, p) {
  switch (a) {
    /* identitas & ringkasan */
    case 'ping': return skPing_();
    case 'config_get': return skConfigGet_();
    case 'config_set': return skConfigSet_(p);
    case 'stats': return skStats_();
    /* drive */
    case 'drive_list': return skDriveList_(p);
    case 'drive_mkdir': return skDriveMkdir_(p);
    case 'drive_upload': return skDriveUpload_(p);
    case 'drive_download': return skDriveDownload_(p);
    case 'drive_move': return skDriveMove_(p);
    case 'drive_copy': return skDriveCopy_(p);
    case 'drive_trash': return skDriveTrash_(p, true);
    case 'drive_restore': return skDriveTrash_(p, false);
    case 'drive_delete': return skDriveDelete_(p);
    case 'drive_rename': return skDriveRename_(p);
    case 'drive_star': return skDriveStar_(p);
    /* gmail */
    case 'gmail_list': return skGmailList_(p);
    case 'gmail_read': return skGmailRead_(p);
    case 'gmail_send': return skGmailSend_(p);
    case 'gmail_draft_create': return skDraftCreate_(p);
    case 'gmail_drafts': return skDrafts_();
    case 'gmail_draft_send': return GmailApp.getDraft(p.id).send(), { sent: true };
    case 'gmail_draft_delete': return GmailApp.deleteDraft(p.id), { deleted: true };
    case 'gmail_labels': return GmailApp.getUserLabels().map(function (l) { return { name: l.getName() }; });
    case 'gmail_label_create': return GmailApp.createLabel(p.name), { created: true };
    case 'gmail_label_add': return skThreadLabel_(p, true);
    case 'gmail_label_remove': return skThreadLabel_(p, false);
    case 'gmail_mark': return skGmailMark_(p);
    case 'gmail_star': return skGmailStar_(p);
    case 'gmail_trash': return GmailApp.getThreadById(p.id).moveToTrash(), { trashed: true };
    case 'gmail_untrash': return GmailApp.getThreadById(p.id).moveToInbox(), { restored: true };
    case 'gmail_archive': return GmailApp.getThreadById(p.id).moveToArchive(), { archived: true };
    case 'gmail_aliases': return GmailApp.getAliases();
    case 'gmail_attachment': return skGmailAttachment_(p);
    /* sheets */
    case 'sheets_list': return skNativeList_('application/vnd.google-apps.spreadsheet');
    case 'sheets_create': return skSheetsCreate_(p);
    case 'sheets_info': return skSheetsInfo_(p);
    case 'sheets_read': return skSheetsRead_(p);
    case 'sheets_write': return skSheetsWrite_(p);
    case 'sheets_append': return skSheet_(p).appendRow(p.values), { appended: true };
    case 'sheets_clear': return skSheet_(p).getRange(p.range).clearContent(), { cleared: true };
    case 'sheets_del_row': return skSheet_(p).deleteRows(p.index, p.count || 1), { deleted: true };
    case 'sheets_del_col': return skSheet_(p).deleteColumns(p.index, p.count || 1), { deleted: true };
    case 'sheets_add_row': return skSheet_(p).insertRowsBefore(p.index || skSheet_(p).getLastRow() + 1, p.count || 1), { added: true };
    case 'sheets_add_col': return skSheet_(p).insertColumnsBefore(p.index || skSheet_(p).getLastColumn() + 1, p.count || 1), { added: true };
    case 'sheets_add_sheet': return skSs_(p).insertSheet(p.name), { added: true };
    case 'sheets_del_sheet': return skSs_(p).deleteSheet(skSheet_(p)), { deleted: true };
    case 'sheets_sort': return skSheetsSort_(p);
    case 'sheets_report': return skSheetsReport_(p);
    /* docs */
    case 'docs_list': return skNativeList_('application/vnd.google-apps.document');
    case 'docs_create': return skDocsCreate_(p);
    case 'docs_get': return skDocsGet_(p);
    case 'docs_set': return skDocsSet_(p);
    case 'docs_append': return DocumentApp.openById(p.id).getBody().appendParagraph(p.text), { appended: true };
    case 'docs_replace': return skDocsReplace_(p);
    case 'docs_templates': return skTemplatesMeta_();
    case 'docs_from_template': return skDocsFromTemplate_(p);
    /* slides */
    case 'slides_list': return skNativeList_('application/vnd.google-apps.presentation');
    case 'slides_create': return skSlidesCreate_(p);
    case 'slides_info': return skSlidesInfo_(p);
    case 'slides_append': return skSlidesAppend_(p);
    case 'slides_replace': return SlidesApp.openById(p.id).replaceAllText(p.find, p.replace, true), { replaced: true };
    /* calendar */
    case 'cal_list': return skCalList_();
    case 'cal_events': return skCalEvents_(p);
    case 'cal_create': return skCalCreate_(p);
    case 'cal_update': return skCalUpdate_(p);
    case 'cal_delete': return skCal_(p).getEventById(p.eventId).deleteEvent(), { deleted: true };
    /* forms */
    case 'forms_list': return skNativeList_('application/vnd.google-apps.form');
    case 'forms_create': return skFormsCreate_(p);
    case 'forms_info': return skFormsInfo_(p);
    case 'forms_responses': return skFormsResponses_(p);
    case 'forms_summary': return skFormsSummary_(p);
    case 'forms_to_sheet': return skFormsToSheet_(p);
    /* contacts (People API REST) */
    case 'contacts_list': return skContactsList_(p);
    case 'contacts_create': return skContactsWrite_('POST', 'people:createContact', skPersonBody_(p), null);
    case 'contacts_update': return skContactsUpdate_(p);
    case 'contacts_delete': return skContactsWrite_('DELETE', p.resourceName + ':deleteContact', null, null);
    /* maps */
    case 'maps_geocode': return skGeocode_(p);
    case 'maps_reverse': return skReverse_(p);
    case 'maps_route': return skRouteMaps_(p);
    /* translate */
    case 'translate': return { result: LanguageApp.translate(p.text, p.from || '', p.to || 'en'), to: p.to || 'en' };
    /* chat */
    case 'chat_webhook_send': return skChatWebhook_(p);
    case 'chat_spaces': return skRest_('GET', 'https://chat.googleapis.com/v1/spaces?pageSize=50', null, 'Chat');
    case 'chat_send': return skRest_('POST', 'https://chat.googleapis.com/v1/' + p.space + '/messages', { text: p.text }, 'Chat');
    case 'chat_messages': return skRest_('GET', 'https://chat.googleapis.com/v1/' + p.space + '/messages?pageSize=25', null, 'Chat');
    /* classroom */
    case 'class_courses': return skRest_('GET', 'https://classroom.googleapis.com/v1/courses?pageSize=50', null, 'Classroom');
    case 'class_coursework': return skRest_('GET', 'https://classroom.googleapis.com/v1/courses/' + p.courseId + '/courseWork?pageSize=50', null, 'Classroom');
    case 'class_students': return skRest_('GET', 'https://classroom.googleapis.com/v1/courses/' + p.courseId + '/students?pageSize=100', null, 'Classroom');
    case 'class_announcements': return skRest_('GET', 'https://classroom.googleapis.com/v1/courses/' + p.courseId + '/announcements?pageSize=25', null, 'Classroom');
    case 'class_ann_create': return skRest_('POST', 'https://classroom.googleapis.com/v1/courses/' + p.courseId + '/announcements', { text: p.text, state: 'PUBLISHED' }, 'Classroom');
    case 'class_cw_create': return skClassCwCreate_(p);
    case 'class_course_create': return skRest_('POST', 'https://classroom.googleapis.com/v1/courses', { name: p.name, section: p.section || '', ownerId: 'me' }, 'Classroom');
    /* penyimpanan kustom (Tabel & Dokumen Studio) */
    case 'store_list': return skStoreList_(p);
    case 'store_get': return skStoreGet_(p);
    case 'store_save': return skStoreSave_(p);
    case 'store_delete': return skStoreDelete_(p);
    /* ekspor studio ke layanan asli */
    case 'export_table': return skExportTable_(p);
    case 'export_doc': return skExportDoc_(p);
    default: throw new Error('Aksi tidak dikenal: ' + a);
  }
}

/* ============================ IDENTITAS / STATS =========================== */
/* ====================== SINKRONISASI KONFIGURASI ====================== */
function skConfigGet_() {
  var s = PropertiesService.getScriptProperties().getProperty('SK_CONFIG');
  return s ? JSON.parse(s) : { accounts: [], removed: {} };
}
function skConfigSet_(p) {
  var s = JSON.stringify(p.config || {});
  if (s.length > 8000) throw new Error('Konfigurasi terlalu besar.');
  PropertiesService.getScriptProperties().setProperty('SK_CONFIG', s);
  return { saved: true, rev: Date.now() };
}
function skPing_() {
  return { email: Session.getEffectiveUser().getEmail(), version: SK_VERSION, tz: Session.getScriptTimeZone() };
}
function skStats_() {
  var start = new Date(); start.setHours(0, 0, 0, 0);
  var end = new Date(start.getTime() + 86400000);
  return {
    email: Session.getEffectiveUser().getEmail(),
    unread: GmailApp.getInboxUnreadCount(),
    storageUsed: DriveApp.getStorageUsed(),
    storageLimit: DriveApp.getStorageLimit(),
    eventsToday: CalendarApp.getDefaultCalendar().getEvents(start, end).length,
    tz: Session.getScriptTimeZone()
  };
}

/* ================================= DRIVE ================================== */

function skLink_(id, mime) {
  if (mime === 'application/vnd.google-apps.document') return 'https://docs.google.com/document/d/' + id + '/edit';
  if (mime === 'application/vnd.google-apps.spreadsheet') return 'https://docs.google.com/spreadsheets/d/' + id + '/edit';
  if (mime === 'application/vnd.google-apps.presentation') return 'https://docs.google.com/presentation/d/' + id + '/edit';
  if (mime === 'application/vnd.google-apps.form') return 'https://docs.google.com/forms/d/' + id + '/edit';
  return 'https://drive.google.com/file/d/' + id + '/view';
}
function skFileMeta_(f) {
  var mime = f.getMimeType();
  return { id: f.getId(), name: f.getName(), mime: mime, size: f.getSize(),
    modified: f.getLastUpdated().toISOString(), link: skLink_(f.getId(), mime), starred: f.isStarred() };
}
function skDriveList_(p) {
  var out = { folder: null, folders: [], files: [] }, it, n;
  if (p.query) {
    var q = "title contains '" + String(p.query).replace(/'/g, "\\'") + "' and trashed = false";
    it = DriveApp.searchFiles(q); n = 0;
    while (it.hasNext() && n < 80) { out.files.push(skFileMeta_(it.next())); n++; }
    return out;
  }
  var folder = p.folderId ? DriveApp.getFolderById(p.folderId) : DriveApp.getRootFolder();
  var parentId = null, pit = folder.getParents();
  if (pit.hasNext()) parentId = pit.next().getId();
  out.folder = { id: folder.getId(), name: p.folderId ? folder.getName() : 'Drive Saya', parentId: parentId };
  it = folder.getFolders(); n = 0;
  while (it.hasNext() && n < 100) {
    var fo = it.next();
    out.folders.push({ id: fo.getId(), name: fo.getName(), modified: fo.getLastUpdated().toISOString() }); n++;
  }
  it = folder.getFiles(); n = 0;
  while (it.hasNext() && n < 200) { out.files.push(skFileMeta_(it.next())); n++; }
  return out;
}
function skDriveMkdir_(p) {
  var parent = p.parentId ? DriveApp.getFolderById(p.parentId) : DriveApp.getRootFolder();
  var f = parent.createFolder(p.name);
  return { id: f.getId(), name: f.getName() };
}
function skDriveUpload_(p) {
  var bytes = Utilities.base64Decode(p.base64);
  if (bytes.length > SK_MAX_B64) throw new Error('File terlalu besar (maks 12 MB per unggahan).');
  var blob = Utilities.newBlob(bytes, p.mime || 'application/octet-stream', p.name);
  var parent = p.parentId ? DriveApp.getFolderById(p.parentId) : DriveApp.getRootFolder();
  return skFileMeta_(parent.createFile(blob));
}
function skDriveDownload_(p) {
  var f = DriveApp.getFileById(p.id), blob, name = f.getName(), mime = f.getMimeType();
  if (mime.indexOf('application/vnd.google-apps.') === 0) {
    blob = f.getAs('application/pdf'); name += '.pdf'; mime = 'application/pdf';
  } else blob = f.getBlob();
  var bytes = blob.getBytes();
  if (bytes.length > SK_MAX_B64) throw new Error('File > 12 MB. Gunakan tombol Buka untuk mengunduh lewat Google Drive.');
  return { name: name, mime: mime, base64: Utilities.base64Encode(bytes) };
}
function skDriveMove_(p) {
  var f = DriveApp.getFileById(p.id), dest = DriveApp.getFolderById(p.parentId);
  var it = f.getParents(); while (it.hasNext()) it.next().removeFile(f);
  dest.addFile(f); return { moved: true };
}
function skDriveCopy_(p) {
  var f = DriveApp.getFileById(p.id);
  var dest = p.parentId ? DriveApp.getFolderById(p.parentId) : DriveApp.getRootFolder();
  return skFileMeta_(f.makeCopy(p.name || ('Salinan ' + f.getName()), dest));
}
function skDriveTrash_(p, flag) { DriveApp.getFileById(p.id).setTrashed(flag); return { trashed: flag }; }
function skDriveDelete_(p) {
  var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + p.id, {
    method: 'delete', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
  });
  var code = res.getResponseCode();
  if (code !== 204 && code !== 200) { DriveApp.getFileById(p.id).setTrashed(true); }
  return { deleted: true };
}
function skDriveRename_(p) { DriveApp.getFileById(p.id).setName(p.name); return { renamed: true }; }
function skDriveStar_(p) { DriveApp.getFileById(p.id).setStarred(!!p.starred); return { starred: !!p.starred }; }
function skNativeList_(mime) {
  var it = DriveApp.searchFiles("mimeType = '" + mime + "' and trashed = false"), out = [], n = 0;
  while (it.hasNext() && n < 60) { out.push(skFileMeta_(it.next())); n++; }
  out.sort(function (a, b) { return b.modified.localeCompare(a.modified); });
  return out;
}

/* ================================= GMAIL ================================== */

function skThreadMeta_(t) {
  var msgs = t.getMessages(), last = msgs[msgs.length - 1];
  return {
    id: t.getId(), subject: t.getFirstMessageSubject() || '(tanpa subjek)',
    from: last.getFrom(), date: last.getDate().toISOString(),
    snippet: last.getPlainBody().replace(/\s+/g, ' ').slice(0, 150),
    count: msgs.length, unread: t.isUnread(), starred: last.isStarred(),
    labels: t.getLabels().map(function (l) { return l.getName(); })
  };
}
function skGmailList_(p) {
  var max = Math.min(p.max || 20, 40), start = p.start || 0, threads = [];
  if (p.tab === 'search' && p.query) threads = GmailApp.search(p.query, start, max);
  else if (p.tab === 'starred') threads = GmailApp.getStarredThreads(start, max);
  else if (p.tab === 'sent') threads = GmailApp.search('in:sent', start, max);
  else if (p.tab === 'label' && p.label) {
    var lb = GmailApp.getUserLabelByName(p.label);
    threads = lb ? lb.getThreads(start, max) : [];
  }
  else if (p.tab === 'trash') threads = GmailApp.search('in:trash', start, max);
  else threads = GmailApp.getInboxThreads(start, max);
  return threads.map(skThreadMeta_);
}
function skGmailRead_(p) {
  var t = GmailApp.getThreadById(p.id);
  t.markRead();
  return {
    id: t.getId(), subject: t.getFirstMessageSubject(),
    messages: t.getMessages().map(function (m) {
      return {
        id: m.getId(), from: m.getFrom(), to: m.getTo(), cc: m.getCc(),
        subject: m.getSubject(), date: m.getDate().toISOString(),
        html: m.getBody(), starred: m.isStarred(),
        attachments: m.getAttachments({ includeInlineImages: false }).map(function (a, i) {
          return { index: i, name: a.getName(), size: a.getSize(), mime: a.getContentType() };
        })
      };
    })
  };
}
function skGmailSend_(p) {
  var opts = {};
  if (p.cc) opts.cc = p.cc;
  if (p.bcc) opts.bcc = p.bcc;
  if (p.from) opts.from = p.from;
  if (p.name) opts.name = p.name;
  if (p.html) opts.htmlBody = p.body;
  if (p.attachments && p.attachments.length) {
    opts.attachments = p.attachments.map(function (a) {
      return Utilities.newBlob(Utilities.base64Decode(a.base64), a.mime, a.name);
    });
  }
  GmailApp.sendEmail(p.to, p.subject || '(tanpa subjek)', p.html ? '' : (p.body || ''), opts);
  return { sent: true };
}
function skDraftCreate_(p) {
  var d = GmailApp.createDraft(p.to || '', p.subject || '', p.body || '');
  return { id: d.getId() };
}
function skDrafts_() {
  return GmailApp.getDrafts().map(function (d) {
    var m = d.getMessage();
    return { id: d.getId(), to: m.getTo(), subject: m.getSubject(),
      snippet: m.getPlainBody().replace(/\s+/g, ' ').slice(0, 120), date: m.getDate().toISOString() };
  });
}
function skThreadLabel_(p, add) {
  var t = GmailApp.getThreadById(p.id);
  var lb = GmailApp.getUserLabelByName(p.label) || GmailApp.createLabel(p.label);
  if (add) t.addLabel(lb); else t.removeLabel(lb);
  return { labeled: add };
}
function skGmailMark_(p) {
  var t = GmailApp.getThreadById(p.id);
  if (p.read) t.markRead(); else t.markUnread();
  return { read: !!p.read };
}
function skGmailStar_(p) {
  var m = GmailApp.getThreadById(p.id).getMessages()[0];
  if (p.starred) m.star(); else m.unstar();
  return { starred: !!p.starred };
}
function skGmailAttachment_(p) {
  var a = GmailApp.getMessageById(p.messageId).getAttachments({ includeInlineImages: false })[p.index];
  var bytes = a.getBytes();
  if (bytes.length > SK_MAX_B64) throw new Error('Lampiran > 12 MB. Buka lewat Gmail untuk mengunduh.');
  return { name: a.getName(), mime: a.getContentType(), base64: Utilities.base64Encode(bytes) };
}

/* ================================= SHEETS ================================= */

function skSs_(p) { return SpreadsheetApp.openById(p.id); }
function skSheet_(p) {
  var ss = skSs_(p);
  return p.sheet ? ss.getSheetByName(p.sheet) : ss.getSheets()[0];
}
function skSheetsCreate_(p) {
  var ss = SpreadsheetApp.create(p.title || 'Spreadsheet Baru');
  var sh = ss.getSheets()[0];
  if (p.sheetName) sh.setName(p.sheetName);
  if (p.headers && p.headers.length) sh.appendRow(p.headers);
  return { id: ss.getId(), link: ss.getUrl() };
}
function skSheetsInfo_(p) {
  var ss = skSs_(p);
  return { title: ss.getName(), link: ss.getUrl(), sheets: ss.getSheets().map(function (s) {
    return { name: s.getName(), rows: Math.max(s.getLastRow(), 1), cols: Math.max(s.getLastColumn(), 1) };
  }) };
}
function skSheetsRead_(p) {
  var sh = skSheet_(p);
  var rows = Math.min(Math.max(sh.getLastRow(), 1), 400), cols = Math.min(Math.max(sh.getLastColumn(), 1), 40);
  var range = p.range ? sh.getRange(p.range) : sh.getRange(1, 1, rows, cols);
  return { sheet: sh.getName(), values: range.getValues(), rows: rows, cols: cols };
}
function skSheetsWrite_(p) {
  var sh = skSheet_(p);
  if (p.range) sh.getRange(p.range).setValues(p.values);
  else sh.getRange(p.row, p.col, 1, 1).setValue(p.value);
  return { written: true };
}
function skSheetsSort_(p) {
  var sh = skSheet_(p), last = sh.getLastRow(), cols = Math.max(sh.getLastColumn(), 1);
  var first = p.hasHeader ? 2 : 1;
  if (last - first + 1 < 2) return { sorted: true };
  sh.getRange(first, 1, last - first + 1, cols).sort({ column: p.col, ascending: !!p.asc });
  return { sorted: true };
}
function skSheetsReport_(p) {
  var sh = skSheet_(p);
  var rows = Math.min(sh.getLastRow(), 60), cols = Math.min(Math.max(sh.getLastColumn(), 1), 12);
  var values = sh.getRange(1, 1, Math.max(rows, 1), cols).getValues();
  var ss = skSs_(p);
  var doc = DocumentApp.create('Laporan — ' + ss.getName());
  var body = doc.getBody();
  body.appendParagraph('LAPORAN DATA: ' + ss.getName()).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph('Sumber sheet: ' + sh.getName() + '  •  Dibuat otomatis: ' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM yyyy HH:mm'));
  body.appendParagraph('');
  var tableData = values.slice(0, 51).map(function (r) { return r.map(function (c) { return String(c); }); });
  if (tableData.length) body.appendTable(tableData);
  body.appendParagraph('');
  body.appendParagraph('RINGKASAN STATISTIK').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  var header = values[0] || [];
  for (var c = 0; c < cols; c++) {
    var nums = [];
    for (var r = 1; r < values.length; r++) {
      var v = values[r][c];
      if (typeof v === 'number' && isFinite(v)) nums.push(v);
    }
    if (nums.length >= 2) {
      var sum = nums.reduce(function (a, b) { return a + b; }, 0);
      body.appendParagraph('• ' + (header[c] || ('Kolom ' + (c + 1))) + ' — jumlah: ' + skFmtNum_(sum) +
        ' | rata-rata: ' + skFmtNum_(sum / nums.length) +
        ' | min: ' + skFmtNum_(Math.min.apply(null, nums)) +
        ' | maks: ' + skFmtNum_(Math.max.apply(null, nums)) + ' (' + nums.length + ' baris numerik)');
    }
  }
  doc.saveAndClose();
  return { id: doc.getId(), link: doc.getUrl() };
}
function skFmtNum_(n) { return Math.round(n * 100) / 100; }

/* ================================== DOCS ================================== */

function skDocsCreate_(p) {
  var doc = DocumentApp.create(p.title || 'Dokumen Baru');
  if (p.body) skSetBody_(doc, p.body);
  doc.saveAndClose();
  return { id: doc.getId(), link: doc.getUrl() };
}
function skSetBody_(doc, text) {
  var body = doc.getBody();
  body.setText('');
  String(text).split('\n').forEach(function (line) { body.appendParagraph(line); });
}
function skDocsGet_(p) {
  var doc = DocumentApp.openById(p.id);
  return { title: doc.getName(), body: doc.getBody().getText(), link: doc.getUrl() };
}
function skDocsSet_(p) {
  var doc = DocumentApp.openById(p.id);
  skSetBody_(doc, p.body || '');
  doc.saveAndClose();
  return { saved: true };
}
function skDocsReplace_(p) {
  var doc = DocumentApp.openById(p.id);
  var esc = String(p.find).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  doc.getBody().replaceText(esc, p.replace || '');
  doc.saveAndClose();
  return { replaced: true };
}
function skTemplatesMeta_() {
  return [
    { id: 'surat-resmi', name: 'Surat Resmi', desc: 'Surat dinas / bisnis dengan kop dan perihal',
      fields: [ { k: 'kota', l: 'Kota', t: 'text' }, { k: 'nomor', l: 'Nomor surat', t: 'text' },
        { k: 'perihal', l: 'Perihal', t: 'text' }, { k: 'kepada', l: 'Kepada (nama & alamat)', t: 'area' },
        { k: 'isi', l: 'Isi surat', t: 'area' }, { k: 'nama', l: 'Nama pengirim', t: 'text' },
        { k: 'jabatan', l: 'Jabatan', t: 'text' } ] },
    { id: 'undangan', name: 'Surat Undangan', desc: 'Undangan acara formal maupun santai',
      fields: [ { k: 'acara', l: 'Nama acara', t: 'text' }, { k: 'hari', l: 'Hari', t: 'text' },
        { k: 'tanggal', l: 'Tanggal', t: 'text' }, { k: 'waktu', l: 'Waktu', t: 'text' },
        { k: 'tempat', l: 'Tempat', t: 'text' }, { k: 'pengundang', l: 'Pengundang', t: 'text' } ] },
    { id: 'laporan', name: 'Laporan Kegiatan', desc: 'Struktur laporan lengkap dengan hasil & kendala',
      fields: [ { k: 'judul', l: 'Judul kegiatan', t: 'text' }, { k: 'periode', l: 'Periode', t: 'text' },
        { k: 'ringkasan', l: 'Ringkasan kegiatan', t: 'area' }, { k: 'hasil', l: 'Hasil yang dicapai', t: 'area' },
        { k: 'kendala', l: 'Kendala & solusi', t: 'area' }, { k: 'penyusun', l: 'Penyusun', t: 'text' } ] },
    { id: 'notulen', name: 'Notulen Rapat', desc: 'Catatan rapat: peserta, pembahasan, keputusan',
      fields: [ { k: 'rapat', l: 'Nama rapat', t: 'text' }, { k: 'tanggal', l: 'Tanggal & waktu', t: 'text' },
        { k: 'tempat', l: 'Tempat', t: 'text' }, { k: 'pemimpin', l: 'Pemimpin rapat', t: 'text' },
        { k: 'peserta', l: 'Peserta (pisahkan koma)', t: 'area' }, { k: 'pembahasan', l: 'Pembahasan', t: 'area' },
        { k: 'keputusan', l: 'Keputusan / tindak lanjut', t: 'area' } ] }
  ];
}
function skDocsFromTemplate_(p) {
  var d = p.data || {}, lines = [];
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMMM yyyy');
  if (p.template === 'surat-resmi') {
    lines = [ (d.kota || 'Jakarta') + ', ' + today, 'Nomor    : ' + (d.nomor || '-'),
      'Perihal  : ' + (d.perihal || '-'), '', 'Kepada Yth.', d.kepada || '-', '', 'Dengan hormat,', '',
      d.isi || '-', '', 'Demikian surat ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.',
      '', 'Hormat kami,', '', '', (d.nama || '-'), (d.jabatan || '') ];
  } else if (p.template === 'undangan') {
    lines = [ 'UNDANGAN ' + (d.acara || 'ACARA').toUpperCase(), '', 'Kepada Yth. Bapak/Ibu/Saudara/i,', '',
      'Dengan hormat, kami mengundang Anda untuk hadir pada:', '',
      'Acara   : ' + (d.acara || '-'), 'Hari    : ' + (d.hari || '-'), 'Tanggal : ' + (d.tanggal || '-'),
      'Waktu   : ' + (d.waktu || '-'), 'Tempat  : ' + (d.tempat || '-'), '',
      'Kehadiran Anda sangat kami harapkan. Terima kasih.', '', 'Hormat kami,', (d.pengundang || '-') ];
  } else if (p.template === 'laporan') {
    lines = [ 'LAPORAN KEGIATAN', (d.judul || '-').toUpperCase(), 'Periode: ' + (d.periode || '-'), '',
      'A. RINGKASAN', d.ringkasan || '-', '', 'B. HASIL YANG DICAPAI', d.hasil || '-', '',
      'C. KENDALA DAN SOLUSI', d.kendala || '-', '', 'D. PENUTUP',
      'Laporan ini disusun sebagai bentuk pertanggungjawaban kegiatan. Terima kasih atas dukungan semua pihak.',
      '', 'Disusun oleh: ' + (d.penyusun || '-'), 'Tanggal: ' + today ];
  } else {
    lines = [ 'NOTULEN RAPAT', (d.rapat || '-').toUpperCase(), '',
      'Tanggal / Waktu : ' + (d.tanggal || '-'), 'Tempat          : ' + (d.tempat || '-'),
      'Pemimpin rapat  : ' + (d.pemimpin || '-'), 'Peserta         : ' + (d.peserta || '-'), '',
      'PEMBAHASAN', d.pembahasan || '-', '', 'KEPUTUSAN / TINDAK LANJUT', d.keputusan || '-', '',
      'Notulis,', '', '', '(____________________)' ];
  }
  var doc = DocumentApp.create(p.title || ('Dokumen — ' + today));
  skSetBody_(doc, lines.join('\n'));
  doc.saveAndClose();
  return { id: doc.getId(), link: doc.getUrl() };
}

/* ================================= SLIDES ================================= */

function skSetSlide_(slide, title, body) {
  try {
    var t = slide.getPlaceholder(SlidesApp.PlaceholderType.TITLE);
    if (t) t.asShape().getText().setText(title || '');
    var b = slide.getPlaceholder(SlidesApp.PlaceholderType.BODY) ||
            slide.getPlaceholder(SlidesApp.PlaceholderType.CENTERED_BODY);
    if (b) b.asShape().getText().setText(body || '');
    else if (body) slide.insertTextBox(body);
  } catch (e) { slide.insertTextBox((title || '') + '\n' + (body || '')); }
}
function skSlidesCreate_(p) {
  var deck = SlidesApp.create(p.title || 'Presentasi Baru');
  var slides = p.slides && p.slides.length ? p.slides : [{ title: p.title || 'Judul', body: '' }];
  var first = deck.getSlides()[0];
  skSetSlide_(first, slides[0].title, slides[0].body);
  for (var i = 1; i < slides.length; i++) {
    skSetSlide_(deck.appendSlide(SlidesApp.PredefinedLayout.TITLE_AND_BODY), slides[i].title, slides[i].body);
  }
  return { id: deck.getId(), link: deck.getUrl(), count: slides.length };
}
function skSlidesInfo_(p) {
  var deck = SlidesApp.openById(p.id);
  return { title: deck.getName(), link: deck.getUrl(), slides: deck.getSlides().map(function (s, i) {
    var texts = s.getShapes().map(function (sh) {
      try { return sh.getText().asString().trim(); } catch (e) { return ''; }
    }).filter(Boolean);
    return { index: i + 1, title: texts[0] || ('Slide ' + (i + 1)), body: texts.slice(1).join('\n').slice(0, 300) };
  }) };
}
function skSlidesAppend_(p) {
  var deck = SlidesApp.openById(p.id);
  skSetSlide_(deck.appendSlide(SlidesApp.PredefinedLayout.TITLE_AND_BODY), p.title || '', p.body || '');
  return { appended: true };
}

/* ================================ CALENDAR ================================ */

function skCal_(p) { return p.calId ? CalendarApp.getCalendarById(p.calId) : CalendarApp.getDefaultCalendar(); }
function skCalList_() {
  return CalendarApp.getAllCalendars().map(function (c) {
    return { id: c.getId(), name: c.getName(), color: c.getColor(), primary: c.isMyPrimaryCalendar() };
  });
}
function skCalEvents_(p) {
  var cals = p.calId ? [skCal_(p)] : [CalendarApp.getDefaultCalendar()];
  var start = new Date(p.start), end = new Date(p.end), out = [];
  cals.forEach(function (c) {
    c.getEvents(start, end).slice(0, 100).forEach(function (ev) {
      out.push({ id: ev.getId(), title: ev.getTitle(), start: ev.getStartTime().toISOString(),
        end: ev.getEndTime().toISOString(), allDay: ev.isAllDay(), location: ev.getLocation(),
        desc: (ev.getDescription() || '').slice(0, 500), calId: c.getId(), calName: c.getName(), color: c.getColor() });
    });
  });
  out.sort(function (a, b) { return a.start.localeCompare(b.start); });
  return out;
}
function skCalCreate_(p) {
  var c = skCal_(p), ev;
  if (p.allDay) ev = c.createAllDayEvent(p.title, new Date(p.start));
  else ev = c.createEvent(p.title, new Date(p.start), new Date(p.end),
    { description: p.desc || '', location: p.location || '', guests: p.guests || '', sendInvites: !!p.guests });
  return { id: ev.getId() };
}
function skCalUpdate_(p) {
  var ev = skCal_(p).getEventById(p.eventId);
  if (!ev) throw new Error('Acara tidak ditemukan.');
  if (p.title != null) ev.setTitle(p.title);
  if (p.start && p.end && !p.allDay) ev.setTime(new Date(p.start), new Date(p.end));
  if (p.desc != null) ev.setDescription(p.desc);
  if (p.location != null) ev.setLocation(p.location);
  return { updated: true };
}

/* ================================= FORMS ================================== */

function skFormsCreate_(p) {
  var f = FormApp.create(p.title || 'Formulir Baru');
  if (p.desc) f.setDescription(p.desc);
  (p.items || []).forEach(function (it) { skFormAddItem_(f, it); });
  return { id: f.getId(), editUrl: f.getEditUrl(), publishedUrl: f.getPublishedUrl() };
}
function skFormAddItem_(f, it) {
  var item;
  switch (it.type) {
    case 'PARAGRAPH': item = f.addParagraphTextItem(); break;
    case 'MULTIPLE_CHOICE': item = f.addMultipleChoiceItem().setChoiceValues(it.options || ['Opsi 1']); break;
    case 'CHECKBOX': item = f.addCheckboxItem().setChoiceValues(it.options || ['Opsi 1']); break;
    case 'LIST': item = f.addListItem().setChoiceValues(it.options || ['Opsi 1']); break;
    case 'SCALE': item = f.addScaleItem().setBounds(1, it.max || 5); break;
    case 'DATE': item = f.addDateItem(); break;
    case 'TIME': item = f.addTimeItem(); break;
    default: item = f.addTextItem();
  }
  item.setTitle(it.title || 'Pertanyaan').setRequired(!!it.required);
}
function skFormsInfo_(p) {
  var f = FormApp.openById(p.id);
  return { title: f.getTitle(), desc: f.getDescription(), editUrl: f.getEditUrl(), publishedUrl: f.getPublishedUrl(),
    items: f.getItems().map(function (it) {
      var o = { id: it.getId(), title: it.getTitle(), type: String(it.getType()) };
      try {
        if (o.type === 'MULTIPLE_CHOICE') o.choices = it.asMultipleChoiceItem().getChoices().map(function (c) { return c.getValue(); });
        if (o.type === 'CHECKBOX') o.choices = it.asCheckboxItem().getChoices().map(function (c) { return c.getValue(); });
        if (o.type === 'LIST') o.choices = it.asListItem().getChoices().map(function (c) { return c.getValue(); });
      } catch (e) {}
      return o;
    }) };
}
function skFormsResponses_(p) {
  var f = FormApp.openById(p.id);
  return f.getResponses().map(function (r) {
    return { id: r.getId(), email: r.getRespondentEmail() || 'Anonim', timestamp: r.getTimestamp().toISOString(),
      answers: r.getItemResponses().map(function (ir) {
        var v = ir.getResponse();
        return { title: ir.getItem().getTitle(), response: Array.isArray(v) ? v.join(', ') : String(v) };
      }) };
  });
}
function skFormsSummary_(p) {
  var info = skFormsInfo_(p), res = skFormsResponses_(p), out = [];
  info.items.forEach(function (it) {
    if (it.choices) {
      var counts = {};
      it.choices.forEach(function (c) { counts[c] = 0; });
      res.forEach(function (r) {
        r.answers.forEach(function (a) {
          if (a.title === it.title) String(a.response).split(', ').forEach(function (v) { if (counts[v] != null) counts[v]++; });
        });
      });
      out.push({ title: it.title, counts: counts, total: res.length });
    }
  });
  return { total: res.length, questions: out };
}
function skFormsToSheet_(p) {
  var info = skFormsInfo_(p), res = skFormsResponses_(p);
  var ss = SpreadsheetApp.create('Respons — ' + info.title);
  var sh = ss.getSheets()[0];
  var titles = info.items.map(function (i) { return i.title; });
  sh.appendRow(['Waktu', 'Email'].concat(titles));
  res.forEach(function (r) {
    var row = [r.timestamp, r.email];
    titles.forEach(function (t) {
      var a = r.answers.filter(function (x) { return x.title === t; })[0];
      row.push(a ? a.response : '');
    });
    sh.appendRow(row);
  });
  return { id: ss.getId(), link: ss.getUrl(), rows: res.length };
}

/* ============================ CONTACTS (REST) ============================= */

function skRest_(method, url, body, label) {
  var opts = { method: method, muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (body) { opts.contentType = 'application/json'; opts.payload = JSON.stringify(body); }
  var res = UrlFetchApp.fetch(url, opts), code = res.getResponseCode(), txt = res.getContentText();
  var data = null; try { data = JSON.parse(txt); } catch (e) {}
  if (code >= 400) {
    var msg = (data && data.error && data.error.message) || txt.slice(0, 200) || ('HTTP ' + code);
    if (code === 403 || code === 401) msg += ' — pastikan ' + (label || 'API') + ' sudah diaktifkan di Google Cloud Console dan scope terkait ada di appsscript.json.';
    throw new Error(msg);
  }
  return data || {};
}
function skPersonBody_(p) {
  var parts = String(p.name || '').split(' ');
  var b = { names: [{ givenName: parts[0] || '', familyName: parts.slice(1).join(' ') }] };
  if (p.email) b.emailAddresses = [{ value: p.email }];
  if (p.phone) b.phoneNumbers = [{ value: p.phone }];
  if (p.org) b.organizations = [{ name: p.org }];
  return b;
}
function skContactsList_(p) {
  var data = skRest_('GET', 'https://people.googleapis.com/v1/people/me/connections?pageSize=200&personFields=names,emailAddresses,phoneNumbers,organizations', null, 'People API');
  var out = (data.connections || []).map(function (c) {
    return { resourceName: c.resourceName,
      name: (c.names && c.names[0] && c.names[0].displayName) || '(tanpa nama)',
      email: (c.emailAddresses && c.emailAddresses[0] && c.emailAddresses[0].value) || '',
      phone: (c.phoneNumbers && c.phoneNumbers[0] && c.phoneNumbers[0].value) || '',
      org: (c.organizations && c.organizations[0] && c.organizations[0].name) || '' };
  });
  if (p.query) {
    var q = String(p.query).toLowerCase();
    out = out.filter(function (c) { return (c.name + c.email + c.phone + c.org).toLowerCase().indexOf(q) >= 0; });
  }
  out.sort(function (a, b) { return a.name.localeCompare(b.name); });
  return out;
}
function skContactsWrite_(method, path, body, _) {
  return skRest_(method, 'https://people.googleapis.com/v1/' + path, body, 'People API');
}
function skContactsUpdate_(p) {
  var cur = skRest_('GET', 'https://people.googleapis.com/v1/' + p.resourceName + '?personFields=names,emailAddresses,phoneNumbers,organizations', null, 'People API');
  var body = skPersonBody_(p); body.etag = cur.etag;
  return skRest_('PATCH', 'https://people.googleapis.com/v1/' + p.resourceName + ':updateContact?updatePersonFields=names,emailAddresses,phoneNumbers,organizations', body, 'People API');
}

/* ============================== MAPS & BAHASA ============================= */

function skLL_(loc) {
  return { lat: typeof loc.lat === 'function' ? loc.lat() : loc.lat,
           lng: typeof loc.lng === 'function' ? loc.lng() : loc.lng };
}
function skGeocode_(p) {
  var r = Maps.newGeocoder().setLanguage('id').geocode(p.address);
  if (!r.results || !r.results.length) throw new Error('Alamat tidak ditemukan.');
  var g = r.results[0];
  return { address: g.formatted_address, location: skLL_(g.geometry.location),
    types: g.types || [], partial: !!g.partial_match };
}
function skReverse_(p) {
  var r = Maps.newGeocoder().setLanguage('id').reverseGeocode(p.lat, p.lng);
  if (!r.results || !r.results.length) throw new Error('Tidak ada alamat untuk koordinat ini.');
  return { address: r.results[0].formatted_address, location: { lat: p.lat, lng: p.lng } };
}
function skRouteMaps_(p) {
  var modes = { driving: Maps.DirectionFinder.Mode.DRIVING, walking: Maps.DirectionFinder.Mode.WALKING,
    bicycling: Maps.DirectionFinder.Mode.BICYCLING, transit: Maps.DirectionFinder.Mode.TRANSIT };
  var df = Maps.newDirectionFinder().setLanguage('id').setOrigin(p.origin).setDestination(p.destination)
    .setMode(modes[p.mode] || modes.driving);
  var r = df.getDirections();
  if (!r.routes || !r.routes.length) throw new Error('Rute tidak ditemukan.');
  var leg = r.routes[0].legs[0];
  return { summary: r.routes[0].summary || '', distance: leg.distance.text, duration: leg.duration.text,
    distanceM: leg.distance.value, durationS: leg.duration.value,
    start: { address: leg.start_address, location: skLL_(leg.start_location) },
    end: { address: leg.end_address, location: skLL_(leg.end_location) },
    steps: leg.steps.map(function (s) {
      return { instruction: String(s.html_instructions).replace(/<[^>]+>/g, ''), distance: s.distance.text, duration: s.duration.text };
    }) };
}

/* ================================== CHAT ================================== */

function skChatWebhook_(p) {
  if (!/^https:\/\//.test(p.url || '')) throw new Error('URL webhook harus https://');
  var res = UrlFetchApp.fetch(p.url, { method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ text: p.text }), muteHttpExceptions: true });
  var code = res.getResponseCode();
  if (code >= 400) throw new Error('Webhook menolak pesan (HTTP ' + code + '): ' + res.getContentText().slice(0, 160));
  return { sent: true };
}

/* ================================ CLASSROOM =============================== */

function skClassCwCreate_(p) {
  var body = { title: p.title, workType: 'ASSIGNMENT', state: 'PUBLISHED', description: p.desc || '' };
  if (p.due) {
    var d = new Date(p.due);
    body.dueDate = { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
    body.dueTime = { hours: 17, minutes: 0 };
  }
  return skRest_('POST', 'https://classroom.googleapis.com/v1/courses/' + p.courseId + '/courseWork', body, 'Classroom');
}

/* ======================= STUDIO STORE (Tabel & Dokumen) =================== */

function skStoreFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SK_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var it = DriveApp.getFoldersByName(SK_STORE_FOLDER), folder;
  if (it.hasNext()) folder = it.next(); else folder = DriveApp.createFolder(SK_STORE_FOLDER);
  props.setProperty('SK_FOLDER_ID', folder.getId());
  return folder;
}
function skStoreList_(p) {
  var it = skStoreFolder_().getFilesByType('application/json'), out = [];
  while (it.hasNext()) {
    try {
      var obj = JSON.parse(it.next().getBlob().getDataAsString());
      if (!p.type || obj.type === p.type) out.push({ id: obj.id, type: obj.type, name: obj.name, updated: obj.updated });
    } catch (e) {}
  }
  out.sort(function (a, b) { return String(b.updated).localeCompare(String(a.updated)); });
  return out;
}
function skStoreFind_(id) {
  var it = skStoreFolder_().getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName() === id + '.json') return f; }
  return null;
}
function skStoreGet_(p) {
  var f = skStoreFind_(p.id);
  if (!f) throw new Error('Item tidak ditemukan.');
  return JSON.parse(f.getBlob().getDataAsString());
}
function skStoreSave_(p) {
  var id = p.id || Utilities.getUuid();
  var obj = { id: id, type: p.type, name: p.name || 'Tanpa nama', updated: new Date().toISOString(), data: p.data };
  var f = skStoreFind_(id);
  if (f) f.setContent(JSON.stringify(obj));
  else skStoreFolder_().createFile(id + '.json', JSON.stringify(obj), 'application/json');
  return { id: id, updated: obj.updated };
}
function skStoreDelete_(p) {
  var f = skStoreFind_(p.id);
  if (f) f.setTrashed(true);
  return { deleted: true };
}
function skExportTable_(p) {
  var ss = SpreadsheetApp.create(p.name || 'Tabel SatuKendali');
  var sh = ss.getSheets()[0];
  var vals = p.values || [['']];
  sh.getRange(1, 1, vals.length, Math.max(vals[0].length, 1)).setValues(vals);
  return { id: ss.getId(), link: ss.getUrl() };
}
function skExportDoc_(p) {
  var doc = DocumentApp.create(p.name || 'Dokumen SatuKendali');
  skSetBody_(doc, p.text || '');
  doc.saveAndClose();
  return { id: doc.getId(), link: doc.getUrl() };
}
