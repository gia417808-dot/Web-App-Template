/**
 * GS-014 v4.3 COMMERCIAL PRO - STUDIO ẢNH CƯỚI, SỰ KIỆN & CREATIVE AGENCY
 * File: Code.gs (10 Sheets + doPost API + Kanban + Chart Analytics + Excel/Drive Sync + Auto-Email + RBAC)
 */

var MASTER_REGISTRY_FILE_NAME = 'MASTER_TENANT_REGISTRY';

function getTargetSpreadsheet() { return getTargetSpreadsheet_(''); }

function getTargetSpreadsheet_(tenantId) {
  var tid = String(tenantId || '').trim();
  if (tid) {
    var files = DriveApp.getFilesByName(MASTER_REGISTRY_FILE_NAME);
    if (files.hasNext()) {
      var regSs = SpreadsheetApp.openById(files.next().getId());
      var regSh = regSs.getSheetByName('TENANTS') || regSs.getSheets()[0];
      if (regSh && regSh.getLastRow() >= 2) {
        var rows = regSh.getRange(2, 1, regSh.getLastRow() - 1, Math.max(7, regSh.getLastColumn())).getValues();
        for (var i = 0; i < rows.length; i++) {
          if (String(rows[i][0] || '').trim() === tid) {
            if (String(rows[i][6] || '').trim() === 'LOCKED') throw new Error('Tài khoản đang tạm khóa!');
            var sid = String(rows[i][4] || '').trim();
            if (sid) return SpreadsheetApp.openById(sid);
          }
        }
      }
    }
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function doGet(e) {
  var tenantId = (e && e.parameter && e.parameter.tenant) ? String(e.parameter.tenant).trim() : '';
  var tpl = HtmlService.createTemplateFromFile('Index');
  tpl.TENANT_ID = tenantId;
  try { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify(getStInitialData(tenantId)); }
  catch (err) { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify({ success: false, error: err.message, tenantId: tenantId }); }
  return tpl.evaluate()
    .setTitle('GS-014 v4.3 Pro • Studio Ảnh Cưới, Sự Kiện & Agency')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = String(req.action || '').trim(), p = req.payload || {};
    var handlers = {
      'getStInitialData': function() { return getStInitialData(p.tenantId || ''); },
      'verifyStLogin': function() { return verifyStLogin(p); },
      'saveStContract': function() { return saveStContract(p); },
      'updateStKanban': function() { return updateStKanban(p); },
      'saveStSchedule': function() { return saveStSchedule(p); },
      'saveStWardrobe': function() { return saveStWardrobe(p); },
      'saveStPostProd': function() { return saveStPostProd(p); },
      'saveStPayment': function() { return saveStPayment(p); },
      'saveStPackage': function() { return saveStPackage(p); },
      'bulkUpdateStList': function() { return bulkUpdateStList(p); },
      'syncStEntityBatch': function() { return syncStEntityBatch(p); },
      'syncStEntityDrive': function() { return syncStEntityDrive(p); },
      'uploadStDocument': function() { return uploadStDocument(p); },
      'saveStSettings': function() { return saveStSettings(p); },
      'saveStUserAccount': function() { return saveStUserAccount(p); },
      'sendStNotificationNow': function() { return sendStNotificationNow(p); },
      'installStDailyEmailTrigger': function() { return installStDailyEmailTrigger(p); },
      'sendDailyStDigestNow': function() { return sendDailyStDigestNow(p); }
    };
    if (!handlers[action]) return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unknown action: ' + action })).setMimeType(ContentService.MimeType.JSON);
    return ContentService.createTextOutput(JSON.stringify(handlers[action]())).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.message })).setMimeType(ContentService.MimeType.JSON);
  }
}

function toNum_(v) { if (typeof v === 'number') return isNaN(v) ? 0 : v; var n = Number(String(v || '').replace(/[^0-9.-]/g, '')); return isNaN(n) ? 0 : n; }
function fmtIso_(v) { if (!v) return ''; if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); return String(v).trim().slice(0, 10); }
function fmtVndS_(n) { return Math.round(toNum_(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ'; }

function ensureStReady_(ss) {
  var sh = ss.getSheetByName('HOP_DONG_KHACH_HANG');
  if (!sh || sh.getLastRow() < 1) setupStudioEventDatabase(ss);
}

function appendStLog_(ss, u, r, act, tgt, det) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (sh) sh.appendRow([Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), String(u||'SYS'), String(r||''), act, tgt, det]);
}

function readStCfg_(ss) {
  var cfg = { AUTO_NOTIFY_EMAIL_ZALO: 'ON' };
  var sh = ss.getSheetByName('CAU_HINH');
  if (!sh || sh.getLastRow() < 2) return cfg;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function(r) { if (r[0]) cfg[String(r[0]).trim()] = String(r[1] || '').trim(); });
  return cfg;
}

function readStUsers_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().map(function(r) {
    return { username: r[0].trim(), password: r[1].trim(), fullName: r[2].trim(), role: r[3].trim(), specialty: r[4].trim(), email: r[5].trim(), phone: r[6].trim(), permissions: r[7].trim(), status: r[8].trim() };
  }).filter(function(u) { return !!u.username; });
}

function assertStPerm_(ss, p, allowed, label) {
  var users = readStUsers_(ss), uname = String((p && p.actorUser) || '').trim();
  var m = users.filter(function(u) { return u.username === uname && u.status === 'HOAT_DONG'; })[0];
  if (!m) throw new Error('Phiên đăng nhập không hợp lệ!');
  if (allowed.indexOf(m.role) === -1) throw new Error('🔒 Tài khoản [' + m.fullName + '] không có quyền: ' + label);
  return m.role;
}

function verifyStLogin(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); ensureStReady_(ss);
  var found = readStUsers_(ss).filter(function(x) { return x.username === String(p.username||'').trim() && x.password === String(p.password||'').trim() && x.status === 'HOAT_DONG'; })[0];
  if (!found) return { success: false, error: 'Sai tên đăng nhập hoặc mật khẩu!' };
  appendStLog_(ss, found.username, found.role, 'LOGIN', 'WEB_APP', 'Đăng nhập Studio & Event');
  return { success: true, user: found };
}

function dispatchStNotify_(ss, docType, title, lines, toEmail, actorUser) {
  var cfg = readStCfg_(ss), recips = [];
  if (toEmail && toEmail.indexOf('@') !== -1) recips.push(toEmail.trim());
  if (cfg.ALERT_EMAIL && cfg.ALERT_EMAIL.indexOf('@') !== -1 && recips.indexOf(cfg.ALERT_EMAIL) === -1) recips.push(cfg.ALERT_EMAIL);
  if (!recips.length) return { sent: false, reason: 'Chưa cấu hình ALERT_EMAIL' };
  var html = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">'
    + '<div style="background:#9D174D;color:#fff;padding:14px 18px;"><h3 style="margin:0;">📸 ' + (cfg.STUDIO_NAME || 'LUMIÈRE STUDIO') + '</h3><div>' + title + '</div></div>'
    + '<div style="padding:16px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + lines.map(function(l){ return '<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;font-weight:bold;width:40%;">' + l.label + '</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">' + l.value + '</td></tr>'; }).join('')
    + '</table></div></div>';
  try { MailApp.sendEmail({ to: recips.join(','), subject: '[' + docType + '] ' + title, htmlBody: html }); return { sent: true, recipients: recips }; }
  catch (e) { return { sent: false, reason: e.message }; }
}

function sendStNotificationNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_CREATIVE', 'ST_ACCOUNTANT'], 'Gửi Email');
  return dispatchStNotify_(ss, p.docType || 'STUDIO_DOC', p.subjectTitle || 'Chứng từ Studio', p.summaryLines || [], p.recipientEmail || '', p.actorUser);
}

function getStInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId); ensureStReady_(ss);
  function readR(name, cols) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(cols, Math.max(1, sh.getLastColumn()))).getValues();
  }
  var guides = [];
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shG && shG.getLastRow() >= 3) shG.getRange(3, 1, shG.getLastRow() - 2, 5).getDisplayValues().forEach(function(r){ if(r[0]) guides.push({group:r[0],term:r[1],plainMeaning:r[2],formulaBenchmark:r[3],example:r[4]}); });

  return {
    success: true, tenantId: tenantId || '', config: readStCfg_(ss), users: readStUsers_(ss), guides: guides,
    packages: readR('GOI_DICH_VU_BANG_GIA', 7).filter(function(r){return r[0];}).map(function(r){ return {pkgCode:String(r[0]),pkgName:String(r[1]),category:String(r[2]),price:toNum_(r[3]),teamDesc:String(r[4]),perks:String(r[5]),docsJson:String(r[6]||'[]')}; }),
    contracts: readR('HOP_DONG_KHACH_HANG', 10).filter(function(r){return r[0];}).map(function(r){ return {contractCode:String(r[0]),custName:String(r[1]),phone:String(r[2]),email:String(r[3]),pkgName:String(r[4]),totalValue:toNum_(r[5]),paidAmount:toNum_(r[6]),eventDate:fmtIso_(r[7]),kanbanStage:String(r[8]||'TU_VAN_BAO_GIA'),docsJson:String(r[9]||'[]')}; }),
    schedules: readR('LICH_CHUP_EKIP_SU_KIEN', 8).filter(function(r){return r[0];}).map(function(r){ return {schCode:String(r[0]),shootDate:fmtIso_(r[1]),callTime:String(r[2]),contractCode:String(r[3]),custName:String(r[4]),location:String(r[5]),crew:String(r[6]),status:String(r[7])}; }),
    wardrobe: readR('KHO_VAY_TRANG_PHUC_DAO_CU', 8).filter(function(r){return r[0];}).map(function(r){ return {itemCode:String(r[0]),itemName:String(r[1]),category:String(r[2]),size:String(r[3]),rentPrice:toNum_(r[4]),deposit:toNum_(r[5]),status:String(r[6]),holder:String(r[7])}; }),
    postProd: readR('TIEN_DO_HAU_KY_FILE', 8).filter(function(r){return r[0];}).map(function(r){ return {jobCode:String(r[0]),contractCode:String(r[1]),custName:String(r[2]),editor:String(r[3]),deadline:fmtIso_(r[4]),driveLink:String(r[5]),status:String(r[6]),note:String(r[7])}; }),
    payments: readR('THANH_TOAN_THEO_DOT', 8).filter(function(r){return r[0];}).map(function(r){ return {payCode:String(r[0]),payDate:fmtIso_(r[1]),contractCode:String(r[2]),custName:String(r[3]),phase:String(r[4]),amount:toNum_(r[5]),method:String(r[6]),collector:String(r[7])}; })
  };
}

function upsertStRow_(sh, code, rv) {
  var c = String(code || '').trim().toUpperCase();
  if (sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || '').trim().toUpperCase() === c) { sh.getRange(i + 2, 1, 1, rv.length).setValues([rv]); return i + 2; }
    }
  }
  sh.appendRow(rv); return 0;
}

function saveStPackage(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES'], 'Lưu Gói Dịch Vụ');
  var sh = ss.getSheetByName('GOI_DICH_VU_BANG_GIA'), code = String(p.pkgCode||('PKG-'+sh.getLastRow())).toUpperCase();
  upsertStRow_(sh, code, [code, String(p.pkgName||''), String(p.category||'PRE_WEDDING'), toNum_(p.price), String(p.teamDesc||''), String(p.perks||''), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function saveStContract(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES'], 'Lưu Hợp Đồng');
  var sh = ss.getSheetByName('HOP_DONG_KHACH_HANG'), code = String(p.contractCode||('HD-'+sh.getLastRow())).toUpperCase();
  var st = String(p.kanbanStage||'TU_VAN_BAO_GIA').toUpperCase();
  var rv = [code, String(p.custName||''), String(p.phone||''), String(p.email||''), String(p.pkgName||''), toNum_(p.totalValue), toNum_(p.paidAmount), String(p.eventDate||''), st, String(p.docsJson||'[]')];
  upsertStRow_(sh, code, rv);
  var cfg = readStCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'DA_COC_CHOT_LICH' || st === 'BAN_GIAO_HOAN_TAT')) {
    dispatchStNotify_(ss, 'STUDIO_CONTRACT', 'Hợp Đồng ' + code + ' (' + st + '): ' + rv[1], [{label:'Gói Dịch Vụ',value:rv[4]},{label:'Tổng Giá Trị',value:fmtVndS_(rv[5])},{label:'Ngày Sự Kiện',value:rv[7]}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function updateStKanban(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_CREATIVE'], 'Chuyển cột Kanban');
  var sh = ss.getSheetByName('HOP_DONG_KHACH_HANG'), code = String(p.contractCode||'').toUpperCase(), st = String(p.newStage||'').toUpperCase();
  var rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues() : [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === code) {
      sh.getRange(i + 2, 9).setValue(st);
      var cfg = readStCfg_(ss);
      if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'DA_COC_CHOT_LICH' || st === 'BAN_GIAO_HOAN_TAT')) {
        dispatchStNotify_(ss, 'STUDIO_KANBAN', 'Hợp Đồng ' + code + ' -> ' + st, [{label:'Khách Hàng',value:rows[i][1]},{label:'Gói',value:rows[i][4]}], '', p.actorUser);
      }
      break;
    }
  }
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function saveStSchedule(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_CREATIVE'], 'Lưu Lịch Ekip');
  var sh = ss.getSheetByName('LICH_CHUP_EKIP_SU_KIEN'), code = String(p.schCode||('SCH-00'+sh.getLastRow())).toUpperCase();
  upsertStRow_(sh, code, [code, String(p.shootDate||''), String(p.callTime||'07:00'), String(p.contractCode||''), String(p.custName||''), String(p.location||''), String(p.crew||''), String(p.status||'DA_XEP_LICH')]);
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function saveStWardrobe(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_ACCOUNTANT'], 'Lưu Kho Váy & Đạo Cụ');
  var sh = ss.getSheetByName('KHO_VAY_TRANG_PHUC_DAO_CU'), code = String(p.itemCode||('VC-00'+sh.getLastRow())).toUpperCase();
  upsertStRow_(sh, code, [code, String(p.itemName||''), String(p.category||'VAY_CUOI'), String(p.size||'M'), toNum_(p.rentPrice), toNum_(p.deposit), String(p.status||'SAN_SANG'), String(p.holder||'')]);
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function saveStPostProd(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_CREATIVE'], 'Lưu Tiến Độ Hậu Kỳ');
  var sh = ss.getSheetByName('TIEN_DO_HAU_KY_FILE'), code = String(p.jobCode||('HK-00'+sh.getLastRow())).toUpperCase();
  upsertStRow_(sh, code, [code, String(p.contractCode||''), String(p.custName||''), String(p.editor||''), String(p.deadline||''), String(p.driveLink||''), String(p.status||'DANG_RETOUCH'), String(p.note||'')]);
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function saveStPayment(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_ACCOUNTANT', 'ST_SALES'], 'Thu Tiền Theo Đợt');
  var sh = ss.getSheetByName('THANH_TOAN_THEO_DOT'), code = String(p.payCode||('PT-00'+sh.getLastRow())).toUpperCase();
  var amt = toNum_(p.amount), cCode = String(p.contractCode||'').toUpperCase();
  upsertStRow_(sh, code, [code, String(p.payDate||fmtIso_(new Date())), cCode, String(p.custName||''), String(p.phase||'Đợt 1'), amt, String(p.method||'Chuyển khoản QR'), String(p.actorUser||'')]);
  // Cộng dồn đã thanh toán vào HOP_DONG_KHACH_HANG
  var shC = ss.getSheetByName('HOP_DONG_KHACH_HANG'), shP = ss.getSheetByName('THANH_TOAN_THEO_DOT');
  if (cCode && shC.getLastRow() >= 2 && shP.getLastRow() >= 2) {
    var sum = 0;
    shP.getRange(2, 1, shP.getLastRow() - 1, 6).getValues().forEach(function(r){ if(String(r[2]).toUpperCase()===cCode) sum += toNum_(r[5]); });
    var cCodes = shC.getRange(2, 1, shC.getLastRow() - 1, 1).getDisplayValues();
    for(var i=0;i<cCodes.length;i++){ if(String(cCodes[i][0]).toUpperCase()===cCode){ shC.getRange(i+2,7).setValue(sum); break; } }
  }
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function bulkUpdateStList(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  if (p.listType === 'WARDROBE') {
    assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_ACCOUNTANT'], 'Sửa nhanh Kho Váy');
    var sh = ss.getSheetByName('KHO_VAY_TRANG_PHUC_DAO_CU'), vals = sh.getRange(2,1,sh.getLastRow()-1,8).getValues();
    (p.items||[]).forEach(function(it){
      for(var i=0;i<vals.length;i++){ if(String(vals[i][0]).toUpperCase()===String(it.itemCode).toUpperCase()){ sh.getRange(i+2,5).setValue(toNum_(it.rentPrice)); sh.getRange(i+2,7).setValue(String(it.status)); break; } }
    });
  }
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function syncStEntityBatch(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), ent = String(p.entityType||'CONTRACT').toUpperCase(), rows = p.rows || [];
  if (ent === 'CONTRACT') {
    assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES'], 'Import Hợp Đồng');
    var sh = ss.getSheetByName('HOP_DONG_KHACH_HANG');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('HD-'+sh.getLastRow())).toUpperCase(); upsertStRow_(sh,c,[c,String(r[1]||''),String(r[2]||''),String(r[3]||''),String(r[4]||''),toNum_(r[5]),toNum_(r[6]),String(r[7]||''),String(r[8]||'TU_VAN_BAO_GIA'),'[]']); });
  } else if (ent === 'WARDROBE') {
    assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_ACCOUNTANT'], 'Import Kho Váy');
    var shW = ss.getSheetByName('KHO_VAY_TRANG_PHUC_DAO_CU');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('VC-'+shW.getLastRow())).toUpperCase(); upsertStRow_(shW,c,[c,String(r[1]||''),String(r[2]||'VAY_CUOI'),String(r[3]||'M'),toNum_(r[4]),toNum_(r[5]),String(r[6]||'SAN_SANG'),String(r[7]||'')]); });
  } else if (ent === 'PACKAGE') {
    assertStPerm_(ss, p, ['ST_ADMIN'], 'Import Gói Dịch Vụ');
    var shP = ss.getSheetByName('GOI_DICH_VU_BANG_GIA');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('PKG-'+shP.getLastRow())).toUpperCase(); upsertStRow_(shP,c,[c,String(r[1]||''),String(r[2]||'PRE_WEDDING'),toNum_(r[3]),String(r[4]||''),String(r[5]||''),'[]']); });
  }
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function syncStEntityDrive(p) {
  var m = String(p.driveUrl || '').match(/[-\w]{25,}/); if (!m) throw new Error('Link Drive không hợp lệ!');
  var raw = [];
  try { var sh = SpreadsheetApp.openById(m[0]).getSheets()[0]; raw = sh.getRange(1,1,sh.getLastRow(),Math.min(10,sh.getLastColumn())).getDisplayValues(); }
  catch (e) { var f = DriveApp.getFileById(m[0]); if(f.getMimeType().indexOf('csv')!==-1) raw = Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8')); else throw new Error('Dùng Link Google Sheet hoặc chọn trực tiếp file Excel!'); }
  p.rows = raw.slice(1); return syncStEntityBatch(p);
}

function uploadStDocument(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN', 'ST_SALES', 'ST_CREATIVE'], 'Upload File Studio');
  var folders = DriveApp.getFoldersByName('GS-014 TAI LIEU STUDIO EVENT');
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('GS-014 TAI LIEU STUDIO EVENT');
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(p.base64Data), p.mimeType || 'application/octet-stream', p.fileName));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return { success: true, fileName: p.fileName, fileUrl: file.getUrl(), fileType: String(p.fileName||'').split('.').pop().toUpperCase() };
}

function saveStSettings(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN'], 'Lưu Cấu Hình');
  var sh = ss.getSheetByName('CAU_HINH'), map = p.config || {}, ex = {};
  if (sh.getLastRow() >= 2) {
    var keys = sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();
    for(var i=0;i<keys.length;i++){ var k=String(keys[i][0]).trim(); ex[k]=true; if(map.hasOwnProperty(k)) sh.getRange(i+2,2).setValue(map[k]); }
  }
  Object.keys(map).forEach(function(k){ if(!ex[k]) sh.appendRow([k, map[k], 'Cấu hình GS-014']); });
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function saveStUserAccount(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN'], 'Lưu Tài Khoản');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  upsertStRow_(sh, p.username, [p.username, p.password||'123456', p.fullName||'', p.role||'ST_CREATIVE', '', p.email||'', p.phone||'', p.role==='ST_ADMIN'?'FULL_ACCESS':'ROLE_RESTRICTED', p.status||'HOAT_DONG']);
  SpreadsheetApp.flush(); return getStInitialData(p && p.tenantId);
}

function sendDailyStDigestEmail() { return sendDailyStDigestNow({ tenantId: '', actorUser: 'DAILY_TRIGGER' }); }
function sendDailyStDigestNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), d = getStInitialData(p && p.tenantId);
  var debt = (d.contracts||[]).reduce(function(s,c){ return s + Math.max(0, (c.totalValue||0) - (c.paidAmount||0)); }, 0);
  var activeJobs = (d.postProd||[]).filter(function(j){ return j.status !== 'DA_GIAO_KHACH'; }).length;
  return dispatchStNotify_(ss, 'DAILY_STUDIO_DIGEST', 'Báo Cáo Điều Hành Studio & Sự Kiện Hàng Ngày', [
    { label: 'Tổng Hợp Đồng Đang Theo', value: (d.contracts||[]).length + ' hợp đồng' },
    { label: 'Job Hậu Kỳ Chưa Giao', value: activeJobs + ' job' },
    { label: 'Tổng Công Nợ Còn Thu', value: fmtVndS_(debt) }
  ], '', p.actorUser || 'DAILY_TRIGGER');
}

function installStDailyEmailTrigger(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertStPerm_(ss, p, ['ST_ADMIN'], 'Bật lịch Email');
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'sendDailyStDigestEmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyStDigestEmail').timeBased().everyDays(1).atHour(8).create();
  return { success: true, message: 'Đã bật lịch gửi Email Báo Cáo Studio tự động lúc 08:00 sáng hàng ngày!' };
}
