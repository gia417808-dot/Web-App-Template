/**
 * GS-012 v4.3 COMMERCIAL PRO - CHO THUÊ THIẾT BỊ, MÁY CÔNG TRÌNH & XE TỰ LÁI
 * File: Code.gs (9 Sheets + doPost API + Conflict Check + Kanban + Hoàn Cọc + Auto-Email + Import Excel/Drive + RBAC)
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
  try { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify(getRnInitialData(tenantId)); }
  catch (err) { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify({ success: false, error: err.message, tenantId: tenantId }); }
  return tpl.evaluate()
    .setTitle('GS-012 v4.3 Pro • Cho Thuê Thiết Bị & Xe Tự Lái')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = String(req.action || '').trim(), p = req.payload || {};
    var handlers = {
      'getRnInitialData': function() { return getRnInitialData(p.tenantId || ''); },
      'verifyRnLogin': function() { return verifyRnLogin(p); },
      'saveRnEquipment': function() { return saveRnEquipment(p); },
      'saveRnCustomer': function() { return saveRnCustomer(p); },
      'saveRnContract': function() { return saveRnContract(p); },
      'updateRnContractKanban': function() { return updateRnContractKanban(p); },
      'saveRnSettlement': function() { return saveRnSettlement(p); },
      'bulkUpdateRnList': function() { return bulkUpdateRnList(p); },
      'syncRnEntityBatch': function() { return syncRnEntityBatch(p); },
      'syncRnEntityDrive': function() { return syncRnEntityDrive(p); },
      'uploadRnDocument': function() { return uploadRnDocument(p); },
      'saveRnSettings': function() { return saveRnSettings(p); },
      'saveRnUserAccount': function() { return saveRnUserAccount(p); },
      'deleteRnRecord': function() { return deleteRnRecord(p); },
      'sendRnNotificationNow': function() { return sendRnNotificationNow(p); },
      'installRnDailyEmailTrigger': function() { return installRnDailyEmailTrigger(p); },
      'sendDailyRnDigestNow': function() { return sendDailyRnDigestNow(p); }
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

function ensureRnReady_(ss) {
  var sh = ss.getSheetByName('KHO_THIET_BI_XE');
  if (!sh || sh.getLastRow() < 1) setupRentalDatabase(ss);
}

function appendRnLog_(ss, u, r, act, tgt, det) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (sh) sh.appendRow([Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), String(u||'SYS'), String(r||''), act, tgt, det]);
}

function readRnCfg_(ss) {
  var cfg = { AUTO_NOTIFY_EMAIL_ZALO: 'ON', LATE_FEE_PCT_PER_DAY: '150' };
  var sh = ss.getSheetByName('CAU_HINH');
  if (!sh || sh.getLastRow() < 2) return cfg;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function(r) { if (r[0]) cfg[String(r[0]).trim()] = String(r[1] || '').trim(); });
  return cfg;
}

function readRnUsers_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().map(function(r) {
    return { username: r[0].trim(), password: r[1].trim(), fullName: r[2].trim(), role: r[3].trim(), specialty: r[4].trim(), email: r[5].trim(), phone: r[6].trim(), permissions: r[7].trim(), status: r[8].trim() };
  }).filter(function(u) { return !!u.username; });
}

function assertRnPerm_(ss, p, allowed, label) {
  var users = readRnUsers_(ss), uname = String((p && p.actorUser) || '').trim();
  var m = users.filter(function(u) { return u.username === uname && u.status === 'HOAT_DONG'; })[0];
  if (!m) throw new Error('Phiên đăng nhập không hợp lệ!');
  if (allowed.indexOf(m.role) === -1) throw new Error('🔒 Tài khoản [' + m.fullName + '] không có quyền: ' + label);
  return m.role;
}

function verifyRnLogin(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); ensureRnReady_(ss);
  var found = readRnUsers_(ss).filter(function(x) { return x.username === String(p.username||'').trim() && x.password === String(p.password||'').trim() && x.status === 'HOAT_DONG'; })[0];
  if (!found) return { success: false, error: 'Sai tên đăng nhập hoặc mật khẩu!' };
  appendRnLog_(ss, found.username, found.role, 'LOGIN', 'WEB_APP', 'Đăng nhập hệ thống Cho thuê');
  return { success: true, user: found };
}

function dispatchRnNotify_(ss, docType, title, lines, toEmail, actorUser) {
  var cfg = readRnCfg_(ss), recips = [];
  if (toEmail && toEmail.indexOf('@') !== -1) recips.push(toEmail.trim());
  if (cfg.ALERT_EMAIL && cfg.ALERT_EMAIL.indexOf('@') !== -1 && recips.indexOf(cfg.ALERT_EMAIL) === -1) recips.push(cfg.ALERT_EMAIL);
  if (!recips.length) return { sent: false, reason: 'Chưa cấu hình ALERT_EMAIL' };
  var html = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">'
    + '<div style="background:#047857;color:#fff;padding:14px 18px;"><h3 style="margin:0;">🚜 ' + (cfg.COMPANY_NAME || 'GS-012 RENTAL') + '</h3><div>' + title + '</div></div>'
    + '<div style="padding:16px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + lines.map(function(l){ return '<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;font-weight:bold;width:40%;">' + l.label + '</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">' + l.value + '</td></tr>'; }).join('')
    + '</table><div style="margin-top:10px;font-size:12px;color:#64748b;">Người thực hiện: ' + (actorUser||'SYSTEM') + '</div></div></div>';
  try { MailApp.sendEmail({ to: recips.join(','), subject: '[' + docType + '] ' + title, htmlBody: html }); return { sent: true, recipients: recips }; }
  catch (e) { return { sent: false, reason: e.message }; }
}

function sendRnNotificationNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING', 'RN_INSPECTOR', 'RN_ACCOUNTANT'], 'Gửi Email');
  return dispatchRnNotify_(ss, p.docType || 'RN_DOC', p.subjectTitle || 'Chứng từ Cho Thuê', p.summaryLines || [], p.recipientEmail || '', p.actorUser);
}

function getRnInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId); ensureRnReady_(ss);
  function readR(name, cols) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(cols, Math.max(1, sh.getLastColumn()))).getValues();
  }
  var guides = [];
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shG && shG.getLastRow() >= 3) shG.getRange(3, 1, shG.getLastRow() - 2, 5).getDisplayValues().forEach(function(r){ if(r[0]) guides.push({group:r[0],term:r[1],plainMeaning:r[2],formulaBenchmark:r[3],example:r[4]}); });

  return {
    success: true, tenantId: tenantId || '', config: readRnCfg_(ss), users: readRnUsers_(ss), guides: guides,
    equipments: readR('KHO_THIET_BI_XE', 9).filter(function(r){return r[0];}).map(function(r){ return {eqCode:String(r[0]),eqName:String(r[1]),category:String(r[2]),plateSerial:String(r[3]),dailyRate:toNum_(r[4]),depositStd:toNum_(r[5]),status:String(r[6]),inspectDue:fmtIso_(r[7]),docsJson:String(r[8]||'[]')}; }),
    customers: readR('KHACH_HANG_THUE', 8).filter(function(r){return r[0];}).map(function(r){ return {custCode:String(r[0]),custName:String(r[1]),phone:String(r[2]),idNumber:String(r[3]),email:String(r[4]),address:String(r[5]),note:String(r[6]),docsJson:String(r[7]||'[]')}; }),
    contracts: readR('HOP_DONG_THUE_KANBAN', 12).filter(function(r){return r[0];}).map(function(r){ return {contractCode:String(r[0]),eqCode:String(r[1]),eqName:String(r[2]),custCode:String(r[3]),custName:String(r[4]),startDate:fmtIso_(r[5]),endDate:fmtIso_(r[6]),dailyRate:toNum_(r[7]),depositHeld:toNum_(r[8]),lateFee:toNum_(r[9]),kanbanStage:String(r[10]||'DAT_LICH_GIU_CHO'),docsJson:String(r[11]||'[]')}; }),
    maintenances: readR('BAO_DUONG_SUA_CHUA', 7).filter(function(r){return r[0];}).map(function(r){ return {maintCode:String(r[0]),maintDate:fmtIso_(r[1]),eqCode:String(r[2]),eqName:String(r[3]),desc:String(r[4]),cost:toNum_(r[5]),status:String(r[6])}; }),
    settlements: readR('THANH_TOAN_HOAN_COC', 9).filter(function(r){return r[0];}).map(function(r){ return {setCode:String(r[0]),setDate:fmtIso_(r[1]),contractCode:String(r[2]),custName:String(r[3]),rentTotal:toNum_(r[4]),depositHeld:toNum_(r[5]),penaltyFee:toNum_(r[6]),refundAmount:toNum_(r[7]),status:String(r[8])}; })
  };
}

function upsertRnRow_(sh, code, rv) {
  var c = String(code || '').trim().toUpperCase();
  if (sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || '').trim().toUpperCase() === c) { sh.getRange(i + 2, 1, 1, rv.length).setValues([rv]); return i + 2; }
    }
  }
  sh.appendRow(rv); return 0;
}

function saveRnEquipment(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING', 'RN_INSPECTOR'], 'Lưu Thiết bị / Xe');
  var sh = ss.getSheetByName('KHO_THIET_BI_XE'), code = String(p.eqCode || ('TB-0' + sh.getLastRow())).toUpperCase();
  upsertRnRow_(sh, code, [code, String(p.eqName||''), String(p.category||'XE_TU_LAI'), String(p.plateSerial||''), toNum_(p.dailyRate), toNum_(p.depositStd), String(p.status||'SAN_SANG'), String(p.inspectDue||''), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function saveRnCustomer(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING'], 'Lưu Khách thuê');
  var sh = ss.getSheetByName('KHACH_HANG_THUE'), code = String(p.custCode || ('KH-RN-' + sh.getLastRow())).toUpperCase();
  upsertRnRow_(sh, code, [code, String(p.custName||''), String(p.phone||''), String(p.idNumber||''), String(p.email||''), String(p.address||''), String(p.note||''), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function saveRnContract(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING', 'RN_INSPECTOR'], 'Lưu Hợp đồng thuê');
  var sh = ss.getSheetByName('HOP_DONG_THUE_KANBAN'), code = String(p.contractCode || ('HD-RN-' + sh.getLastRow())).toUpperCase();
  var eqCode = String(p.eqCode || '').trim().toUpperCase(), sD = String(p.startDate || '').trim(), eD = String(p.endDate || '').trim();
  var st = String(p.kanbanStage || 'DAT_LICH_GIU_CHO').toUpperCase();

  // Kiểm tra chống trùng lịch thuê (Conflict Check)
  if (sh.getLastRow() >= 2 && eqCode && sD && eD && st !== 'DA_THANH_LY_COC') {
    sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues().forEach(function(r) {
      var rCode = String(r[0] || '').toUpperCase(), rEq = String(r[1] || '').toUpperCase(), rSt = String(r[10] || '').toUpperCase();
      var rS = fmtIso_(r[5]), rE = fmtIso_(r[6]);
      if (rCode !== code && rEq === eqCode && rSt !== 'DA_THANH_LY_COC' && rS && rE) {
        if (sD <= rE && eD >= rS) throw new Error('⚠️ Trùng lịch thuê! Thiết bị ' + eqCode + ' đã có hợp đồng ' + rCode + ' từ ' + rS + ' đến ' + rE);
      }
    });
  }

  var rv = [code, eqCode, String(p.eqName||''), String(p.custCode||''), String(p.custName||''), sD, eD, toNum_(p.dailyRate), toNum_(p.depositHeld), toNum_(p.lateFee), st, String(p.docsJson||'[]')];
  upsertRnRow_(sh, code, rv);

  // Tự động đồng bộ trạng thái Xe/Thiết bị
  var shEq = ss.getSheetByName('KHO_THIET_BI_XE');
  if (shEq && shEq.getLastRow() >= 2 && eqCode) {
    var eqCodes = shEq.getRange(2, 1, shEq.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < eqCodes.length; i++) {
      if (String(eqCodes[i][0]).toUpperCase() === eqCode) {
        var newEqSt = (st === 'DA_GIAO_THIET_BI' || st === 'QUA_HAN_CHUA_TRA') ? 'DANG_THUE' : (st === 'DA_THANH_LY_COC' ? 'SAN_SANG' : 'DAT_TRUOC');
        shEq.getRange(i + 2, 7).setValue(newEqSt);
        break;
      }
    }
  }
  var cfg = readRnCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'QUA_HAN_CHUA_TRA' || st === 'DA_GIAO_THIET_BI')) {
    dispatchRnNotify_(ss, 'RENTAL_CONTRACT', 'Hợp Đồng Thuê ' + code + ' (' + st + ')', [{label:'Thiết Bị/Xe',value:rv[2]},{label:'Khách Thuê',value:rv[4]},{label:'Từ - Đến',value:sD + ' → ' + eD},{label:'Tiền Cọc',value:fmtVndS_(rv[8])}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function updateRnContractKanban(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING', 'RN_INSPECTOR'], 'Chuyển cột Kanban');
  var sh = ss.getSheetByName('HOP_DONG_THUE_KANBAN'), code = String(p.contractCode||'').toUpperCase(), st = String(p.newStage||'').toUpperCase();
  var rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues() : [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === code) {
      sh.getRange(i + 2, 11).setValue(st);
      var cfg = readRnCfg_(ss);
      if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'QUA_HAN_CHUA_TRA' || st === 'DA_THANH_LY_COC')) {
        dispatchRnNotify_(ss, 'RENTAL_KANBAN', 'Hợp đồng ' + code + ' -> ' + st, [{label:'Thiết bị',value:rows[i][2]},{label:'Khách thuê',value:rows[i][4]}], '', p.actorUser);
      }
      break;
    }
  }
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function saveRnSettlement(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_ACCOUNTANT'], 'Quyết toán Hoàn cọc');
  var sh = ss.getSheetByName('THANH_TOAN_HOAN_COC'), code = String(p.setCode || ('QT-00' + sh.getLastRow())).toUpperCase();
  var rent = toNum_(p.rentTotal), dep = toNum_(p.depositHeld), pen = toNum_(p.penaltyFee);
  var refund = dep - rent - pen;
  var rv = [code, String(p.setDate||fmtIso_(new Date())), String(p.contractCode||''), String(p.custName||''), rent, dep, pen, refund, String(p.status||'DA_HOAN_COC')];
  upsertRnRow_(sh, code, rv);
  var cfg = readRnCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
    dispatchRnNotify_(ss, 'DEPOSIT_SETTLE', 'Quyết Toán Hoàn Cọc ' + code, [{label:'Khách Thuê',value:rv[3]},{label:'Tiền Thuê + Phạt',value:fmtVndS_(rent+pen)},{label:'Hoàn Trả Khách',value:fmtVndS_(refund)}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function bulkUpdateRnList(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  if (p.listType === 'EQUIPMENT') {
    assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING'], 'Sửa nhanh Kho Thiết Bị');
    var sh = ss.getSheetByName('KHO_THIET_BI_XE'), vals = sh.getRange(2,1,sh.getLastRow()-1,9).getValues();
    (p.items||[]).forEach(function(it){
      for(var i=0;i<vals.length;i++){ if(String(vals[i][0]).toUpperCase()===String(it.eqCode).toUpperCase()){ sh.getRange(i+2,5).setValue(toNum_(it.dailyRate)); sh.getRange(i+2,7).setValue(String(it.status||vals[i][6])); break; } }
    });
  }
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function syncRnEntityBatch(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), ent = String(p.entityType||'EQUIPMENT').toUpperCase(), rows = p.rows || [];
  if (ent === 'EQUIPMENT') {
    assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING'], 'Import Thiết bị');
    var sh = ss.getSheetByName('KHO_THIET_BI_XE');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('TB-'+sh.getLastRow())).toUpperCase(); upsertRnRow_(sh,c,[c,String(r[1]||''),String(r[2]||'XE_TU_LAI'),String(r[3]||''),toNum_(r[4]),toNum_(r[5]),String(r[6]||'SAN_SANG'),String(r[7]||''),'[]']); });
  } else if (ent === 'CUSTOMER') {
    assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING'], 'Import Khách thuê');
    var shC = ss.getSheetByName('KHACH_HANG_THUE');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('KH-RN-'+shC.getLastRow())).toUpperCase(); upsertRnRow_(shC,c,[c,String(r[1]||''),String(r[2]||''),String(r[3]||''),String(r[4]||''),String(r[5]||''),String(r[6]||''),'[]']); });
  }
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function syncRnEntityDrive(p) {
  var m = String(p.driveUrl || '').match(/[-\w]{25,}/); if (!m) throw new Error('Link Drive không hợp lệ!');
  var raw = [];
  try { var sh = SpreadsheetApp.openById(m[0]).getSheets()[0]; raw = sh.getRange(1,1,sh.getLastRow(),Math.min(9,sh.getLastColumn())).getDisplayValues(); }
  catch (e) { var f = DriveApp.getFileById(m[0]); if(f.getMimeType().indexOf('csv')!==-1) raw = Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8')); else throw new Error('Dùng Link Google Sheet hoặc Upload file Excel!'); }
  p.rows = raw.slice(1); return syncRnEntityBatch(p);
}

function uploadRnDocument(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN', 'RN_BOOKING', 'RN_INSPECTOR'], 'Upload Ảnh/Hợp đồng');
  var folders = DriveApp.getFoldersByName('GS-012 HO SO CHO THUE XE THIET BI');
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('GS-012 HO SO CHO THUE XE THIET BI');
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(p.base64Data), p.mimeType || 'application/octet-stream', p.fileName));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return { success: true, fileName: p.fileName, fileUrl: file.getUrl(), fileType: String(p.fileName||'').split('.').pop().toUpperCase() };
}

function saveRnSettings(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN'], 'Lưu Cấu Hình');
  var sh = ss.getSheetByName('CAU_HINH'), map = p.config || {}, ex = {};
  if (sh.getLastRow() >= 2) {
    var keys = sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();
    for(var i=0;i<keys.length;i++){ var k=String(keys[i][0]).trim(); ex[k]=true; if(map.hasOwnProperty(k)) sh.getRange(i+2,2).setValue(map[k]); }
  }
  Object.keys(map).forEach(function(k){ if(!ex[k]) sh.appendRow([k, map[k], 'Cấu hình GS-012']); });
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function saveRnUserAccount(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN'], 'Lưu Tài Khoản');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  upsertRnRow_(sh, p.username, [p.username, p.password||'123456', p.fullName||'', p.role||'RN_INSPECTOR', '', p.email||'', p.phone||'', p.role==='RN_ADMIN'?'FULL_ACCESS':'ROLE_RESTRICTED', p.status||'HOAT_DONG']);
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function deleteRnRecord(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN'], 'Xóa dữ liệu');
  var map = { EQUIPMENT:'KHO_THIET_BI_XE', CUSTOMER:'KHACH_HANG_THUE', CONTRACT:'HOP_DONG_THUE_KANBAN', SETTLEMENT:'THANH_TOAN_HOAN_COC' };
  var sh = ss.getSheetByName(map[p.recordType]);
  if (sh && sh.getLastRow() >= 2) {
    var codes = sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();
    for(var i=codes.length-1;i>=0;i--){ if(String(codes[i][0]).toUpperCase()===String(p.recordId).toUpperCase()){ sh.deleteRow(i+2); break; } }
  }
  SpreadsheetApp.flush(); return getRnInitialData(p && p.tenantId);
}

function sendDailyRnDigestEmail() { return sendDailyRnDigestNow({ tenantId: '', actorUser: 'DAILY_TRIGGER' }); }
function sendDailyRnDigestNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), d = getRnInitialData(p && p.tenantId);
  var overdue = (d.contracts || []).filter(function(c) { return c.kanbanStage === 'QUA_HAN_CHUA_TRA'; }).length;
  var activeRent = (d.contracts || []).filter(function(c) { return c.kanbanStage === 'DA_GIAO_THIET_BI'; }).length;
  var readyEq = (d.equipments || []).filter(function(e) { return e.status === 'SAN_SANG'; }).length;
  return dispatchRnNotify_(ss, 'DAILY_RN_DIGEST', 'Báo Cáo Cho Thuê & Quá Hạn Hàng Ngày', [
    { label: 'Đơn Đang Thuê', value: activeRent + ' hợp đồng' },
    { label: 'Đơn Quá Hạn Chưa Trả', value: overdue + ' hợp đồng' },
    { label: 'Thiết Bị / Xe Sẵn Sàng', value: readyEq + ' chiếc' }
  ], '', p.actorUser || 'DAILY_TRIGGER');
}

function installRnDailyEmailTrigger(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertRnPerm_(ss, p, ['RN_ADMIN'], 'Bật lịch Email');
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'sendDailyRnDigestEmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyRnDigestEmail').timeBased().everyDays(1).atHour(8).create();
  return { success: true, message: 'Đã bật lịch gửi Email Báo Cáo Cho Thuê tự động lúc 08:00 sáng hàng ngày!' };
}
