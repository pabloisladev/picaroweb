// ============================================================
// Google Apps Script API (Backend) para Picaroweb
// Hojas: "Usuarios", "Solicitudes" y "Pachangas"
// ============================================================
// Configuración en GAS: Configuración del proyecto -> Propiedades del script
//   1. SPREADSHEET_ID  -> el ID de tu Google Sheets
// ============================================================

const SHEET_NAME = 'Usuarios';
const HEADERS = ['id', 'name', 'role', 'passwordHash'];

const REQUESTS_SHEET_NAME = 'Solicitudes';
const REQUESTS_HEADERS = ['id', 'name', 'passwordHash', 'date'];

const PACHANGAS_SHEET_NAME = 'Pachangas';
const PACHANGAS_HEADERS = ['id', 'date', 'teamA', 'teamB', 'goalsA', 'goalsB', 'playersA', 'playersB', 'scorers'];

const ALLOWED_ROLES = [
  'administrador',
  'gestor_cuadrilla',
  'gestor_externo',
  'usuario_cuadrilla',
  'usuario_externo',
  'invitado'
];

const DEFAULT_USERS = [
  { id: 'u-admin', name: 'Administrador', role: 'administrador', passwordHash: '' }
];

function getProp_(key) {
  return PropertiesService.getScriptProperties().getProperty(key) || '';
}

function getSpreadsheet_() {
  const spreadsheetId = getProp_('SPREADSHEET_ID');
  if (!spreadsheetId) {
    throw new Error('Falta configurar SPREADSHEET_ID en las Propiedades del script.');
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function hashPassword_(plain) {
  var raw = String(plain || '');
  if (!raw) return '';
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  var out = '';
  for (var i = 0; i < digest.length; i++) {
    var b = (digest[i] + 256) % 256;
    out += (b < 16 ? '0' : '') + b.toString(16);
  }
  return out;
}

function getSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    DEFAULT_USERS.forEach(function (u) {
      sheet.appendRow([u.id, u.name, u.role, u.passwordHash]);
    });
  } else if (sheet.getLastColumn() < 4) {
    sheet.getRange(1, 4).setValue('passwordHash');
  }
  return sheet;
}

function getRequestsSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(REQUESTS_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(REQUESTS_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(REQUESTS_HEADERS);
  }
  return sheet;
}

function getPachangasSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(PACHANGAS_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(PACHANGAS_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(PACHANGAS_HEADERS);
  }
  return sheet;
}

function sanitizeCell_(value, maxLen) {
  var s = String(value == null ? '' : value).trim();
  if (maxLen && s.length > maxLen) s = s.substring(0, maxLen);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  return s;
}

function normalizeRole_(role) {
  var r = String(role || '').trim();
  return ALLOWED_ROLES.indexOf(r) !== -1 ? r : 'usuario_externo';
}

function readUsers_(sheet, includeHash) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const users = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!row[0] && !row[1]) continue;
    var u = {
      id: String(row[0]),
      name: String(row[1]),
      role: normalizeRole_(row[2])
    };
    if (includeHash) u.passwordHash = String(row[3] || '');
    users.push(u);
  }
  return users;
}

function writeAllUsers_(sheet, users) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 4).clearContent();
  }
  if (users.length === 0) return;
  const rows = users.map(function (u) {
    return [
      sanitizeCell_(u.id || ('u-' + Date.now()), 64),
      sanitizeCell_(u.name || '', 30),
      normalizeRole_(u.role),
      String(u.passwordHash || '')
    ];
  });
  sheet.getRange(2, 1, rows.length, 4).setValues(rows);
}

function readRequests_(sheet, includeHash) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!row[0] && !row[1]) continue;
    var item = {
      id: String(row[0]),
      name: String(row[1]),
      date: String(row[3] || '')
    };
    if (includeHash) item.passwordHash = String(row[2] || '');
    list.push(item);
  }
  return list;
}

function writeAllRequests_(sheet, list) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 4).clearContent();
  }
  if (list.length === 0) return;
  const rows = list.map(function (r) {
    return [r.id, r.name, r.passwordHash || '', r.date || ''];
  });
  sheet.getRange(2, 1, rows.length, 4).setValues(rows);
}

function readPachangas_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, PACHANGAS_HEADERS.length).getValues();
  const list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!row[0]) continue;
    var playersA = [];
    var playersB = [];
    var scorers = [];
    try { playersA = row[6] ? String(row[6]).split(',').map(function (s) { return s.trim(); }).filter(Boolean) : []; } catch (e) {}
    try { playersB = row[7] ? String(row[7]).split(',').map(function (s) { return s.trim(); }).filter(Boolean) : []; } catch (e) {}
    try {
      scorers = row[8] ? JSON.parse(String(row[8])) : [];
      if (!Array.isArray(scorers)) scorers = [];
    } catch (e) {}
    list.push({
      id: String(row[0]),
      date: String(row[1] || ''),
      teamA: String(row[2] || 'TEAM 2000'),
      teamB: String(row[3] || 'TEAM 2002'),
      goalsA: Number(row[4]) || 0,
      goalsB: Number(row[5]) || 0,
      playersA: playersA,
      playersB: playersB,
      scorers: scorers
    });
  }
  return list;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------- GET ----------
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'list';
    if (action === 'pachangas_list') {
      return jsonResponse_({ ok: true, pachangas: readPachangas_(getPachangasSheet_()) });
    }
    if (action === 'requests_list') {
      return jsonResponse_({ ok: true, requests: readRequests_(getRequestsSheet_(), false) });
    }
    return jsonResponse_({ ok: true, users: readUsers_(getSheet_(), false) });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  }
}

// ---------- POST ----------
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    const action = data.action || 'list';

    if (action === 'list') {
      return jsonResponse_({ ok: true, users: readUsers_(getSheet_(), false) });
    }
    if (action === 'pachangas_list') {
      return jsonResponse_({ ok: true, pachangas: readPachangas_(getPachangasSheet_()) });
    }
    if (action === 'requests_list') {
      return jsonResponse_({ ok: true, requests: readRequests_(getRequestsSheet_(), false) });
    }

    // --- Registro: guarda la solicitud pendiente para el administrador ---
    if (action === 'register') {
      const sheet = getSheet_();
      const reqSheet = getRequestsSheet_();
      const name = sanitizeCell_(data.name || '', 30);
      const password = String(data.password || '');
      if (!name || password.length < 4) {
        return jsonResponse_({ ok: false, error: 'Nombre obligatorio y contraseña de al menos 4 caracteres.' });
      }
      const existingUsers = readUsers_(sheet, true);
      if (existingUsers.some(function (u) { return u.name.toLowerCase() === name.toLowerCase(); })) {
        return jsonResponse_({ ok: false, error: 'Ese nombre de usuario ya está registrado.' });
      }
      const existingReqs = readRequests_(reqSheet, true);
      if (existingReqs.some(function (r) { return r.name.toLowerCase() === name.toLowerCase(); })) {
        return jsonResponse_({ ok: false, error: 'Ya hay una solicitud pendiente con ese nombre.' });
      }
      const id = 'req-' + Date.now();
      const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Europe/Madrid', 'yyyy-MM-dd HH:mm');
      reqSheet.appendRow([id, name, hashPassword_(password), dateStr]);
      return jsonResponse_({
        ok: true,
        pending: true,
        message: 'Solicitud enviada al administrador. Podrás iniciar sesión cuando la acepte.'
      });
    }

    // --- Login ---
    if (action === 'login') {
      const sheet = getSheet_();
      const name = String(data.name || '').trim();
      const password = String(data.password || '');
      if (!name || !password) {
        return jsonResponse_({ ok: false, error: 'Introduce usuario y contraseña.' });
      }
      const users = readUsers_(sheet, true);
      const match = users.filter(function (u) {
        return u.name.toLowerCase() === name.toLowerCase();
      })[0];
      if (!match || !match.passwordHash || match.passwordHash !== hashPassword_(password)) {
        return jsonResponse_({ ok: false, error: 'Usuario o contraseña incorrectos.' });
      }
      return jsonResponse_({ ok: true, user: { id: match.id, name: match.name, role: match.role } });
    }

    // --- Aceptar solicitud pendiente ---
    if (action === 'request_approve') {
      const reqSheet = getRequestsSheet_();
      const uSheet = getSheet_();
      const targetId = String(data.id || '');
      const role = normalizeRole_(data.role || 'usuario_externo');
      const reqs = readRequests_(reqSheet, true);
      const target = reqs.filter(function (r) { return r.id === targetId; })[0];
      if (!target) {
        return jsonResponse_({ ok: false, error: 'Solicitud no encontrada.' });
      }
      const newUserId = 'u-' + Date.now();
      uSheet.appendRow([newUserId, target.name, role, target.passwordHash || '']);
      const nextReqs = reqs.filter(function (r) { return r.id !== targetId; });
      writeAllRequests_(reqSheet, nextReqs);
      return jsonResponse_({
        ok: true,
        requests: readRequests_(reqSheet, false),
        users: readUsers_(uSheet, false)
      });
    }

    // --- Rechazar solicitud pendiente ---
    if (action === 'request_reject') {
      const reqSheet = getRequestsSheet_();
      const targetId = String(data.id || '');
      const reqs = readRequests_(reqSheet, true).filter(function (r) { return r.id !== targetId; });
      writeAllRequests_(reqSheet, reqs);
      return jsonResponse_({ ok: true, requests: readRequests_(reqSheet, false) });
    }

    // --- Acciones de Pachangas ---
    if (action === 'pachanga_add') {
      const p = data.pachanga || {};
      const pSheet = getPachangasSheet_();
      const id = sanitizeCell_(p.id || ('p-' + Date.now()), 64);
      const date = sanitizeCell_(p.date || '', 20);
      const teamA = sanitizeCell_(p.teamA || 'TEAM 2000', 30);
      const teamB = sanitizeCell_(p.teamB || 'TEAM 2002', 30);
      const goalsA = Number(p.goalsA) || 0;
      const goalsB = Number(p.goalsB) || 0;
      const playersA = Array.isArray(p.playersA) ? p.playersA.map(function (n) { return sanitizeCell_(n, 30); }).join(', ') : '';
      const playersB = Array.isArray(p.playersB) ? p.playersB.map(function (n) { return sanitizeCell_(n, 30); }).join(', ') : '';
      const scorers = Array.isArray(p.scorers) ? JSON.stringify(p.scorers.map(function (s) {
        return {
          name: sanitizeCell_(s.name || '', 30),
          team: sanitizeCell_(s.team || 'TEAM 2000', 30),
          goals: Number(s.goals) || 0
        };
      })) : '[]';
      pSheet.appendRow([id, date, teamA, teamB, goalsA, goalsB, playersA, playersB, scorers]);
      return jsonResponse_({ ok: true, pachangas: readPachangas_(pSheet) });
    }

    if (action === 'pachanga_delete') {
      const pSheet = getPachangasSheet_();
      const targetId = String(data.id || '');
      const list = readPachangas_(pSheet).filter(function (p) { return p.id !== targetId; });
      const lastRow = pSheet.getLastRow();
      if (lastRow > 1) {
        pSheet.getRange(2, 1, lastRow - 1, PACHANGAS_HEADERS.length).clearContent();
      }
      if (list.length > 0) {
        const rows = list.map(function (p) {
          return [p.id, p.date, p.teamA, p.teamB, p.goalsA, p.goalsB, (p.playersA || []).join(', '), (p.playersB || []).join(', '), JSON.stringify(p.scorers || [])];
        });
        pSheet.getRange(2, 1, rows.length, PACHANGAS_HEADERS.length).setValues(rows);
      }
      return jsonResponse_({ ok: true, pachangas: list });
    }

    // --- Acciones de Administración de Usuarios ---
    const sheet = getSheet_();

    if (action === 'add') {
      const u = data.user || {};
      const id = sanitizeCell_(u.id || ('u-' + Date.now()), 64);
      const name = sanitizeCell_(u.name || '', 30);
      const role = normalizeRole_(u.role);
      const pwHash = u.password ? hashPassword_(u.password) : '';
      if (!name) {
        return jsonResponse_({ ok: false, error: 'Nombre obligatorio' });
      }
      sheet.appendRow([id, name, role, pwHash]);
      return jsonResponse_({ ok: true, users: readUsers_(sheet, false) });
    }

    if (action === 'update') {
      const targetId = String(data.id || '');
      const users = readUsers_(sheet, true);
      var targetIndex = -1;
      for (var i = 0; i < users.length; i++) {
        if (users[i].id === targetId) { targetIndex = i; break; }
      }
      if (targetIndex === -1) {
        return jsonResponse_({ ok: false, error: 'Usuario no encontrado' });
      }
      if (data.role !== undefined) {
        var nextRole = normalizeRole_(data.role);
        if (users[targetIndex].role === 'administrador' && nextRole !== 'administrador') {
          var adminCount = users.filter(function (u) { return u.role === 'administrador'; }).length;
          if (adminCount <= 1) {
            return jsonResponse_({ ok: false, error: 'No se puede quitar el último administrador.' });
          }
        }
        users[targetIndex].role = nextRole;
      }
      if (data.name !== undefined) {
        var nextName = sanitizeCell_(data.name, 30);
        if (nextName) users[targetIndex].name = nextName;
      }
      writeAllUsers_(sheet, users);
      return jsonResponse_({ ok: true, users: readUsers_(sheet, false) });
    }

    if (action === 'delete') {
      const targetId = String(data.id || '');
      const users = readUsers_(sheet, true);
      const target = users.filter(function (u) { return u.id === targetId; })[0];
      if (!target) {
        return jsonResponse_({ ok: false, error: 'Usuario no encontrado' });
      }
      if (target.role === 'administrador') {
        var remainingAdmins = users.filter(function (u) { return u.role === 'administrador' && u.id !== targetId; }).length;
        if (remainingAdmins < 1) {
          return jsonResponse_({ ok: false, error: 'No se puede eliminar el último administrador.' });
        }
      }
      const next = users.filter(function (u) { return u.id !== targetId; });
      writeAllUsers_(sheet, next);
      return jsonResponse_({ ok: true, users: readUsers_(sheet, false) });
    }

    return jsonResponse_({ ok: false, error: 'Acción no válida' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function inicializarHojas() {
  const uSheet = getSheet_();
  const rSheet = getRequestsSheet_();
  const pSheet = getPachangasSheet_();
  Logger.log('Hojas listas. Usuarios: ' + readUsers_(uSheet, false).length + ' | Solicitudes: ' + readRequests_(rSheet, false).length + ' | Pachangas: ' + readPachangas_(pSheet).length);
}
