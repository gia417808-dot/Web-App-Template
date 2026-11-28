/**
 * GS-011 v4.3 COMMERCIAL PRO - DỊCH VỤ KỸ THUẬT, LẮP ĐẶT & BẢO TRÌ HIỆN TRƯỜNG
 * File: Code.gs (9 Sheets + doPost API + Kanban Sự cố + Nhắc hạn Bảo trì + Auto-Email + Import Excel/Drive + RBAC)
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
  try { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify(getFsInitialData(tenantId)); }
  catch (err) { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify({ success: false, error: err.message, tenantId: tenantId }); }
  return tpl.evaluate()
    .setTitle('GS-011 v4.3 Pro • Dịch Vụ Kỹ Thuật & Bảo Trì Hiện Trường')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = String(req.action || '').trim(), p = req.payload || {};
    var handlers = {
      'getFsInitialData': function() { return getFsInitialData(p.tenantId || ''); },
      'verifyFsLogin': function() { return verifyFsLogin(p); },
      'saveFsCustomer': function() { return saveFsCustomer(p); },
      'saveFsEquipment': function() { return saveFsEquipment(p); },
      'saveFsTicket': function() { return saveFsTicket(p); },
      'updateFsTicketKanban': function() { return updateFsTicketKanban(p); },
      'saveFsPart': function() { return saveFsPart(p); },
      'saveFsInvoice': function() { return saveFsInvoice(p); },
      'bulkUpdateFsList': function() { return bulkUpdateFsList(p); },
      'syncFsEntityBatch': function() { return syncFsEntityBatch(p); },
      'syncFsEntityDrive': function() { return syncFsEntityDrive(p); },
      'uploadFsDocument': function() { return uploadFsDocument(p); },
      'saveFsSettings': function() { return saveFsSettings(p); },
      'saveFsUserAccount': function() { return saveFsUserAccount(p); },
      'deleteFsRecord': function() { return deleteFsRecord(p); },
      'sendFsNotificationNow': function() { return sendFsNotificationNow(p); },
      'installFsDailyEmailTrigger': function() { return installFsDailyEmailTrigger(p); },
      'sendDailyFsDigestNow': function() { return sendDailyFsDigestNow(p); }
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

function ensureFsReady_(ss) {
  var sh = ss.getSheetByName('PHIEU_YEU_CAU_SU_CO');
  if (!sh || sh.getLastRow() < 1) setupFieldServiceDatabase(ss);
}

function appendFsLog_(ss, u, r, act, tgt, det) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (sh) sh.appendRow([Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), String(u||'SYS'), String(r||''), act, tgt, det]);
}

function readFsCfg_(ss) {
  var cfg = { AUTO_NOTIFY_EMAIL_ZALO: 'ON' };
  var sh = ss.getSheetByName('CAU_HINH');
  if (!sh || sh.getLastRow() < 2) return cfg;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function(r) { if (r[0]) cfg[String(r[0]).trim()] = String(r[1] || '').trim(); });
  return cfg;
}

function readFsUsers_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().map(function(r) {
    return { username: r[0].trim(), password: r[1].trim(), fullName: r[2].trim(), role: r[3].trim(), specialty: r[4].trim(), email: r[5].trim(), phone: r[6].trim(), permissions: r[7].trim(), status: r[8].trim() };
  }).filter(function(u) { return !!u.username; });
}

function assertFsPerm_(ss, p, allowed, label) {
  var users = readFsUsers_(ss), uname = String((p && p.actorUser) || '').trim();
  var m = users.filter(function(u) { return u.username === uname && u.status === 'HOAT_DONG'; })[0];
  if (!m) throw new Error('Phiên đăng nhập không hợp lệ!');
  if (allowed.indexOf(m.role) === -1) throw new Error('🔒 Tài khoản [' + m.fullName + '] không có quyền: ' + label);
  return m.role;
}

function verifyFsLogin(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); ensureFsReady_(ss);
  var found = readFsUsers_(ss).filter(function(x) { return x.username === String(p.username||'').trim() && x.password === String(p.password||'').trim() && x.status === 'HOAT_DONG'; })[0];
  if (!found) return { success: false, error: 'Sai tên đăng nhập hoặc mật khẩu!' };
  appendFsLog_(ss, found.username, found.role, 'LOGIN', 'WEB_APP', 'Đăng nhập hệ thống Bảo trì');
  return { success: true, user: found };
}

function dispatchFsNotify_(ss, docType, title, lines, toEmail, actorUser) {
  var cfg = readFsCfg_(ss), recips = [];
  if (toEmail && toEmail.indexOf('@') !== -1) recips.push(toEmail.trim());
  if (cfg.ALERT_EMAIL && cfg.ALERT_EMAIL.indexOf('@') !== -1 && recips.indexOf(cfg.ALERT_EMAIL) === -1) recips.push(cfg.ALERT_EMAIL);
  if (!recips.length) return { sent: false, reason: 'Chưa cấu hình ALERT_EMAIL' };
  var html = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">'
    + '<div style="background:#0369A1;color:#fff;padding:14px 18px;"><h3 style="margin:0;">🔧 ' + (cfg.COMPANY_NAME || 'GS-011 AN TAM TECH') + '</h3><div>' + title + '</div></div>'
    + '<div style="padding:16px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + lines.map(function(l){ return '<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;font-weight:bold;width:40%;">' + l.label + '</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">' + l.value + '</td></tr>'; }).join('')
    + '</table><div style="margin-top:10px;font-size:12px;color:#64748b;">Người thực hiện: ' + (actorUser||'SYSTEM') + '</div></div></div>';
  try { MailApp.sendEmail({ to: recips.join(','), subject: '[' + docType + '] ' + title, htmlBody: html }); return { sent: true, recipients: recips }; }
  catch (e) { return { sent: false, reason: e.message }; }
}

function sendFsNotificationNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER', 'FS_TECH', 'FS_ACCOUNTANT'], 'Gửi Email');
  return dispatchFsNotify_(ss, p.docType || 'FS_DOC', p.subjectTitle || 'Chứng từ Bảo Trì', p.summaryLines || [], p.recipientEmail || '', p.actorUser);
}

function getFsInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId); ensureFsReady_(ss);
  function readR(name, cols) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(cols, Math.max(1, sh.getLastColumn()))).getValues();
  }
  var guides = [];
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shG && shG.getLastRow() >= 3) shG.getRange(3, 1, shG.getLastRow() - 2, 5).getDisplayValues().forEach(function(r){ if(r[0]) guides.push({group:r[0],term:r[1],plainMeaning:r[2],formulaBenchmark:r[3],example:r[4]}); });

  return {
    success: true, tenantId: tenantId || '', config: readFsCfg_(ss), users: readFsUsers_(ss), guides: guides,
    customers: readR('KHACH_HANG_HOP_DONG', 10).filter(function(r){return r[0];}).map(function(r){ return {custCode:String(r[0]),custName:String(r[1]),phone:String(r[2]),email:String(r[3]),address:String(r[4]),contractType:String(r[5]),contractValue:toNum_(r[6]),expireDate:fmtIso_(r[7]),status:String(r[8]),docsJson:String(r[9]||'[]')}; }),
    equipments: readR('THIET_BI_TAI_SAN', 9).filter(function(r){return r[0];}).map(function(r){ return {eqCode:String(r[0]),eqName:String(r[1]),serialNo:String(r[2]),custCode:String(r[3]),custName:String(r[4]),location:String(r[5]),nextMaintDate:fmtIso_(r[6]),status:String(r[7]),docsJson:String(r[8]||'[]')}; }),
    tickets: readR('PHIEU_YEU_CAU_SU_CO', 11).filter(function(r){return r[0];}).map(function(r){ return {ticketCode:String(r[0]),reportDate:fmtIso_(r[1]),custCode:String(r[2]),custName:String(r[3]),eqName:String(r[4]),priority:String(r[5]),issueDesc:String(r[6]),techName:String(r[7]),kanbanStage:String(r[8]||'TIEP_NHAN'),estCost:toNum_(r[9]),docsJson:String(r[10]||'[]')}; }),
    parts: readR('KHO_VAT_TU_LINH_KIEN', 8).filter(function(r){return r[0];}).map(function(r){ return {partCode:String(r[0]),partName:String(r[1]),unit:String(r[2]),stockQty:toNum_(r[3]),minQty:toNum_(r[4]),costPrice:toNum_(r[5]),sellPrice:toNum_(r[6]),supplier:String(r[7])}; }),
    invoices: readR('BAO_GIA_NGHIEM_THU', 10).filter(function(r){return r[0];}).map(function(r){ return {invCode:String(r[0]),invDate:fmtIso_(r[1]),ticketCode:String(r[2]),custName:String(r[3]),workDesc:String(r[4]),partCost:toNum_(r[5]),laborCost:toNum_(r[6]),totalCost:toNum_(r[7]),payStatus:String(r[8]),techName:String(r[9])}; })
  };
}

function upsertFsRow_(sh, code, rv) {
  var c = String(code || '').trim().toUpperCase();
  if (sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || '').trim().toUpperCase() === c) { sh.getRange(i + 2, 1, 1, rv.length).setValues([rv]); return i + 2; }
    }
  }
  sh.appendRow(rv); return 0;
}

function saveFsCustomer(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER'], 'Lưu Khách hàng & Hợp đồng');
  var sh = ss.getSheetByName('KHACH_HANG_HOP_DONG'), code = String(p.custCode || ('KH-BT-' + sh.getLastRow())).toUpperCase();
  upsertFsRow_(sh, code, [code, String(p.custName||''), String(p.phone||''), String(p.email||''), String(p.address||''), String(p.contractType||'BAO_TRI_DINH_KY'), toNum_(p.contractValue), String(p.expireDate||''), String(p.status||'DANG_BAO_TRI'), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function saveFsEquipment(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER', 'FS_TECH'], 'Lưu Thiết bị');
  var sh = ss.getSheetByName('THIET_BI_TAI_SAN'), code = String(p.eqCode || ('TB-00' + sh.getLastRow())).toUpperCase();
  upsertFsRow_(sh, code, [code, String(p.eqName||''), String(p.serialNo||''), String(p.custCode||''), String(p.custName||''), String(p.location||''), String(p.nextMaintDate||''), String(p.status||'HOAT_DONG_TOT'), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function saveFsTicket(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER', 'FS_TECH'], 'Lưu Phiếu Sự Cố');
  var sh = ss.getSheetByName('PHIEU_YEU_CAU_SU_CO'), code = String(p.ticketCode || ('SC-00' + sh.getLastRow())).toUpperCase();
  var st = String(p.kanbanStage || 'TIEP_NHAN').toUpperCase(), prio = String(p.priority || 'BINH_THUONG').toUpperCase();
  var rv = [code, String(p.reportDate||fmtIso_(new Date())), String(p.custCode||''), String(p.custName||''), String(p.eqName||''), prio, String(p.issueDesc||''), String(p.techName||''), st, toNum_(p.estCost), String(p.docsJson||'[]')];
  upsertFsRow_(sh, code, rv);
  var cfg = readFsCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (prio === 'KHAN_CAP' || st === 'NGHIEM_THU_XONG')) {
    dispatchFsNotify_(ss, 'FIELD_TICKET', 'Phiếu Sự Cố [' + prio + '] ' + code + ' (' + st + ')', [{label:'Khách Hàng',value:rv[3]},{label:'Thiết Bị',value:rv[4]},{label:'Mô Tả',value:rv[6]},{label:'KTV Phụ Trách',value:rv[7]}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function updateFsTicketKanban(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER', 'FS_TECH'], 'Chuyển cột Kanban');
  var sh = ss.getSheetByName('PHIEU_YEU_CAU_SU_CO'), code = String(p.ticketCode||'').toUpperCase(), st = String(p.newStage||'').toUpperCase();
  var rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues() : [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === code) {
      sh.getRange(i + 2, 9).setValue(st);
      var cfg = readFsCfg_(ss);
      if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'DIEU_PHO_THO' || st === 'NGHIEM_THU_XONG')) {
        dispatchFsNotify_(ss, 'TICKET_KANBAN', 'Phiếu ' + code + ' chuyển sang ' + st, [{label:'Khách Hàng',value:rows[i][3]},{label:'Thiết Bị',value:rows[i][4]},{label:'KTV',value:rows[i][7]}], '', p.actorUser);
      }
      break;
    }
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function saveFsPart(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_ACCOUNTANT'], 'Lưu Kho Vật Tư');
  var sh = ss.getSheetByName('KHO_VAT_TU_LINH_KIEN'), code = String(p.partCode || ('VT-00' + sh.getLastRow())).toUpperCase();
  var stk = toNum_(p.stockQty), minQ = toNum_(p.minQty);
  upsertFsRow_(sh, code, [code, String(p.partName||''), String(p.unit||'Cái'), stk, minQ, toNum_(p.costPrice), toNum_(p.sellPrice), String(p.supplier||'')]);
  var cfg = readFsCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && stk <= minQ) {
    dispatchFsNotify_(ss, 'LOW_PART_ALERT', 'Vật Tư Dưới Tồn Tối Thiểu: ' + p.partName, [{label:'Mã VT',value:code},{label:'Tồn Hiện Tại',value:stk},{label:'Tối Thiểu',value:minQ}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function saveFsInvoice(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_ACCOUNTANT', 'FS_DISPATCHER'], 'Lập Biên Bản Nghiệm Thu');
  var sh = ss.getSheetByName('BAO_GIA_NGHIEM_THU'), code = String(p.invCode || ('NT-00' + sh.getLastRow())).toUpperCase();
  var pc = toNum_(p.partCost), lc = toNum_(p.laborCost), tot = pc + lc;
  var rv = [code, String(p.invDate||fmtIso_(new Date())), String(p.ticketCode||''), String(p.custName||''), String(p.workDesc||''), pc, lc, tot, String(p.payStatus||'CHUA_THANH_TOAN'), String(p.techName||'')];
  upsertFsRow_(sh, code, rv);
  var cfg = readFsCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
    dispatchFsNotify_(ss, 'SERVICE_INVOICE', 'Nghiệm Thu & Thanh Toán ' + code + ': ' + fmtVndS_(tot), [{label:'Khách Hàng',value:rv[3]},{label:'Công Việc',value:rv[4]},{label:'Tổng Tiền',value:fmtVndS_(tot)},{label:'Trạng Thái',value:rv[8]}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function bulkUpdateFsList(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  if (p.listType === 'PART') {
    assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_ACCOUNTANT'], 'Sửa nhanh Kho Vật Tư');
    var sh = ss.getSheetByName('KHO_VAT_TU_LINH_KIEN'), vals = sh.getRange(2,1,sh.getLastRow()-1,8).getValues();
    (p.items||[]).forEach(function(it){
      for(var i=0;i<vals.length;i++){ if(String(vals[i][0]).toUpperCase()===String(it.partCode).toUpperCase()){ sh.getRange(i+2,4).setValue(toNum_(it.stockQty)); sh.getRange(i+2,7).setValue(toNum_(it.sellPrice)); break; } }
    });
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function syncFsEntityBatch(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), ent = String(p.entityType||'CUSTOMER').toUpperCase(), rows = p.rows || [];
  if (ent === 'CUSTOMER') {
    assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER'], 'Import Khách hàng');
    var sh = ss.getSheetByName('KHACH_HANG_HOP_DONG');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('KH-BT-'+sh.getLastRow())).toUpperCase(); upsertFsRow_(sh,c,[c,String(r[1]||''),String(r[2]||''),String(r[3]||''),String(r[4]||''),String(r[5]||'BAO_TRI_DINH_KY'),toNum_(r[6]),String(r[7]||''),String(r[8]||'DANG_BAO_TRI'),'[]']); });
  } else if (ent === 'EQUIPMENT') {
    assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER', 'FS_TECH'], 'Import Thiết bị');
    var shE = ss.getSheetByName('THIET_BI_TAI_SAN');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('TB-'+shE.getLastRow())).toUpperCase(); upsertFsRow_(shE,c,[c,String(r[1]||''),String(r[2]||''),String(r[3]||''),String(r[4]||''),String(r[5]||''),String(r[6]||''),String(r[7]||'HOAT_DONG_TOT'),'[]']); });
  } else if (ent === 'PART') {
    assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_ACCOUNTANT'], 'Import Vật tư');
    var shP = ss.getSheetByName('KHO_VAT_TU_LINH_KIEN');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('VT-'+shP.getLastRow())).toUpperCase(); upsertFsRow_(shP,c,[c,String(r[1]||''),String(r[2]||'Cái'),toNum_(r[3]),toNum_(r[4]),toNum_(r[5]),toNum_(r[6]),String(r[7]||'')]); });
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function syncFsEntityDrive(p) {
  var m = String(p.driveUrl || '').match(/[-\w]{25,}/); if (!m) throw new Error('Link Drive không hợp lệ!');
  var raw = [];
  try { var sh = SpreadsheetApp.openById(m[0]).getSheets()[0]; raw = sh.getRange(1,1,sh.getLastRow(),Math.min(10,sh.getLastColumn())).getDisplayValues(); }
  catch (e) { var f = DriveApp.getFileById(m[0]); if(f.getMimeType().indexOf('csv')!==-1) raw = Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8')); else throw new Error('Dùng Link Google Sheet hoặc chọn trực tiếp file Excel!'); }
  p.rows = raw.slice(1); return syncFsEntityBatch(p);
}

function uploadFsDocument(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN', 'FS_DISPATCHER', 'FS_TECH'], 'Upload Ảnh/Biên bản');
  var folders = DriveApp.getFoldersByName('GS-011 HO SO BAO TRI HIEN TRUONG');
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('GS-011 HO SO BAO TRI HIEN TRUONG');
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(p.base64Data), p.mimeType || 'application/octet-stream', p.fileName));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return { success: true, fileName: p.fileName, fileUrl: file.getUrl(), fileType: String(p.fileName||'').split('.').pop().toUpperCase() };
}

function saveFsSettings(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN'], 'Lưu Cấu Hình');
  var sh = ss.getSheetByName('CAU_HINH'), map = p.config || {}, ex = {};
  if (sh.getLastRow() >= 2) {
    var keys = sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();
    for(var i=0;i<keys.length;i++){ var k=String(keys[i][0]).trim(); ex[k]=true; if(map.hasOwnProperty(k)) sh.getRange(i+2,2).setValue(map[k]); }
  }
  Object.keys(map).forEach(function(k){ if(!ex[k]) sh.appendRow([k, map[k], 'Cấu hình GS-011']); });
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function saveFsUserAccount(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN'], 'Lưu Tài Khoản');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  upsertFsRow_(sh, p.username, [p.username, p.password||'123456', p.fullName||'', p.role||'FS_TECH', '', p.email||'', p.phone||'', p.role==='FS_ADMIN'?'FULL_ACCESS':'ROLE_RESTRICTED', p.status||'HOAT_DONG']);
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function deleteFsRecord(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN'], 'Xóa dữ liệu');
  var map = { CUSTOMER:'KHACH_HANG_HOP_DONG', EQUIPMENT:'THIET_BI_TAI_SAN', TICKET:'PHIEU_YEU_CAU_SU_CO', PART:'KHO_VAT_TU_LINH_KIEN', INVOICE:'BAO_GIA_NGHIEM_THU' };
  var sh = ss.getSheetByName(map[p.recordType]);
  if (sh && sh.getLastRow() >= 2) {
    var codes = sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();
    for(var i=codes.length-1;i>=0;i--){ if(String(codes[i][0]).toUpperCase()===String(p.recordId).toUpperCase()){ sh.deleteRow(i+2); break; } }
  }
  SpreadsheetApp.flush(); return getFsInitialData(p && p.tenantId);
}

function sendDailyFsDigestEmail() { return sendDailyFsDigestNow({ tenantId: '', actorUser: 'DAILY_TRIGGER' }); }
function sendDailyFsDigestNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), d = getFsInitialData(p && p.tenantId);
  var dueEq = (d.equipments || []).filter(function(e) { return e.status !== 'HOAT_DONG_TOT'; }).length;
  var openTk = (d.tickets || []).filter(function(t) { return t.kanbanStage !== 'NGHIEM_THU_XONG'; }).length;
  var lowPt = (d.parts || []).filter(function(x) { return x.stockQty <= x.minQty; }).length;
  return dispatchFsNotify_(ss, 'DAILY_FS_DIGEST', 'Báo Cáo Bảo Trì & Sự Cố Hàng Ngày', [
    { label: 'Phiếu Sự Cố Đang Xử Lý', value: openTk + ' phiếu' },
    { label: 'Thiết Bị Cần / Quá Hạn Bảo Trì', value: dueEq + ' thiết bị' },
    { label: 'Vật Tư Dưới Tồn Tối Thiểu', value: lowPt + ' mã' }
  ], '', p.actorUser || 'DAILY_TRIGGER');
}

function installFsDailyEmailTrigger(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertFsPerm_(ss, p, ['FS_ADMIN'], 'Bật lịch Email');
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'sendDailyFsDigestEmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyFsDigestEmail').timeBased().everyDays(1).atHour(8).create();
  return { success: true, message: 'Đã bật lịch gửi Email Báo Cáo Bảo Trì tự động lúc 08:00 sáng hàng ngày!' };
}
