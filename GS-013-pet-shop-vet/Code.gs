/**
 * GS-013 v4.3 COMMERCIAL PRO - PET SHOP, SPA THÚ CƯNG & PHÒNG KHÁM THÚ Y
 * File: Code.gs (10 Sheets + doPost API + Kanban + Bác sĩ + Kho hàng + Công nợ + Auto-Email + Import Excel/Drive)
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
  try { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify(getPetInitialData(tenantId)); }
  catch (err) { tpl.INITIAL_PAYLOAD_JSON = JSON.stringify({ success: false, error: err.message, tenantId: tenantId }); }
  return tpl.evaluate()
    .setTitle('GS-013 v4.3 Pro • Pet Shop & Phòng Khám Thú Y')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = String(req.action || '').trim(), p = req.payload || {};
    var handlers = {
      'getPetInitialData': function() { return getPetInitialData(p.tenantId || ''); },
      'verifyPetLogin': function() { return verifyPetLogin(p); },
      'savePetOwner': function() { return savePetOwner(p); },
      'savePetProfile': function() { return savePetProfile(p); },
      'savePetBooking': function() { return savePetBooking(p); },
      'updatePetKanban': function() { return updatePetKanban(p); },
      'savePetMedical': function() { return savePetMedical(p); },
      'savePetProduct': function() { return savePetProduct(p); },
      'savePetBill': function() { return savePetBill(p); },
      'bulkUpdatePetList': function() { return bulkUpdatePetList(p); },
      'syncPetEntityBatch': function() { return syncPetEntityBatch(p); },
      'syncPetEntityDrive': function() { return syncPetEntityDrive(p); },
      'uploadPetDocument': function() { return uploadPetDocument(p); },
      'savePetSettings': function() { return savePetSettings(p); },
      'savePetUserAccount': function() { return savePetUserAccount(p); },
      'deletePetRecord': function() { return deletePetRecord(p); },
      'sendPetNotificationNow': function() { return sendPetNotificationNow(p); },
      'installPetDailyEmailTrigger': function() { return installPetDailyEmailTrigger(p); },
      'sendDailyPetDigestNow': function() { return sendDailyPetDigestNow(p); }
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

function ensurePetReady_(ss) {
  var sh = ss.getSheetByName('HO_SO_THU_CUNG');
  if (!sh || sh.getLastRow() < 1) setupPetVetDatabase(ss);
}

function appendPetLog_(ss, u, r, act, tgt, det) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (sh) sh.appendRow([Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), String(u||'SYS'), String(r||''), act, tgt, det]);
}

function readPetCfg_(ss) {
  var cfg = { AUTO_NOTIFY_EMAIL_ZALO: 'ON' };
  var sh = ss.getSheetByName('CAU_HINH');
  if (!sh || sh.getLastRow() < 2) return cfg;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function(r) { if (r[0]) cfg[String(r[0]).trim()] = String(r[1] || '').trim(); });
  return cfg;
}

function readPetUsers_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().map(function(r) {
    return { username: r[0].trim(), password: r[1].trim(), fullName: r[2].trim(), role: r[3].trim(), specialty: r[4].trim(), email: r[5].trim(), phone: r[6].trim(), permissions: r[7].trim(), status: r[8].trim() };
  }).filter(function(u) { return !!u.username; });
}

function assertPetPerm_(ss, p, allowed, label) {
  var users = readPetUsers_(ss), uname = String((p && p.actorUser) || '').trim();
  var m = users.filter(function(u) { return u.username === uname && u.status === 'HOAT_DONG'; })[0];
  if (!m) throw new Error('Phiên đăng nhập không hợp lệ!');
  if (allowed.indexOf(m.role) === -1) throw new Error('🔒 Tài khoản [' + m.fullName + '] không có quyền: ' + label);
  return m.role;
}

function verifyPetLogin(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); ensurePetReady_(ss);
  var found = readPetUsers_(ss).filter(function(x) { return x.username === String(p.username||'').trim() && x.password === String(p.password||'').trim() && x.status === 'HOAT_DONG'; })[0];
  if (!found) return { success: false, error: 'Sai tên đăng nhập hoặc mật khẩu!' };
  appendPetLog_(ss, found.username, found.role, 'LOGIN', 'WEB_APP', 'Đăng nhập Pet Shop & Thú Y');
  return { success: true, user: found };
}

function dispatchPetNotify_(ss, docType, title, lines, toEmail, actorUser) {
  var cfg = readPetCfg_(ss), recips = [];
  if (toEmail && toEmail.indexOf('@') !== -1) recips.push(toEmail.trim());
  if (cfg.ALERT_EMAIL && cfg.ALERT_EMAIL.indexOf('@') !== -1 && recips.indexOf(cfg.ALERT_EMAIL) === -1) recips.push(cfg.ALERT_EMAIL);
  if (!recips.length) return { sent: false, reason: 'Chưa cấu hình ALERT_EMAIL' };
  var html = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">'
    + '<div style="background:#0F766E;color:#fff;padding:14px 18px;"><h3 style="margin:0;">🐾 ' + (cfg.CLINIC_NAME || 'GS-013 PAW CARE') + '</h3><div>' + title + '</div></div>'
    + '<div style="padding:16px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + lines.map(function(l){ return '<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;font-weight:bold;width:40%;">' + l.label + '</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">' + l.value + '</td></tr>'; }).join('')
    + '</table><div style="margin-top:10px;font-size:12px;color:#64748b;">Người thực hiện: ' + (actorUser||'SYSTEM') + '</div></div></div>';
  try { MailApp.sendEmail({ to: recips.join(','), subject: '[' + docType + '] ' + title, htmlBody: html }); return { sent: true, recipients: recips }; }
  catch (e) { return { sent: false, reason: e.message }; }
}

function sendPetNotificationNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET', 'PET_RECEPTION', 'PET_ACCOUNTANT'], 'Gửi Email');
  return dispatchPetNotify_(ss, p.docType || 'PET_DOC', p.subjectTitle || 'Thông báo Thú Y', p.summaryLines || [], p.recipientEmail || '', p.actorUser);
}

function getPetInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId); ensurePetReady_(ss);
  function readR(name, cols) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(cols, Math.max(1, sh.getLastColumn()))).getValues();
  }
  var guides = [];
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shG && shG.getLastRow() >= 3) shG.getRange(3, 1, shG.getLastRow() - 2, 5).getDisplayValues().forEach(function(r){ if(r[0]) guides.push({group:r[0],term:r[1],plainMeaning:r[2],formulaBenchmark:r[3],example:r[4]}); });

  return {
    success: true, tenantId: tenantId || '', config: readPetCfg_(ss), users: readPetUsers_(ss), guides: guides,
    owners: readR('CHU_NUOI_KHACH_HANG', 8).filter(function(r){return r[0];}).map(function(r){ return {ownerCode:String(r[0]),ownerName:String(r[1]),phone:String(r[2]),email:String(r[3]),address:String(r[4]),tier:String(r[5]),totalSpend:toNum_(r[6]),debt:toNum_(r[7])}; }),
    pets: readR('HO_SO_THU_CUNG', 9).filter(function(r){return r[0];}).map(function(r){ return {petCode:String(r[0]),petName:String(r[1]),breed:String(r[2]),weightKg:toNum_(r[3]),ownerCode:String(r[4]),ownerName:String(r[5]),allergyNote:String(r[6]),vetName:String(r[7]),docsJson:String(r[8]||'[]')}; }),
    bookings: readR('LICH_KHAM_SPA_KANBAN', 10).filter(function(r){return r[0];}).map(function(r){ return {bookCode:String(r[0]),bookDate:fmtIso_(r[1]),petCode:String(r[2]),petName:String(r[3]),ownerName:String(r[4]),serviceType:String(r[5]),cageRoom:String(r[6]),vetName:String(r[7]),kanbanStage:String(r[8]||'DAT_LICH'),estFee:toNum_(r[9])}; }),
    medicals: readR('BENH_AN_TIEM_PHONG_VET', 9).filter(function(r){return r[0];}).map(function(r){ return {medCode:String(r[0]),visitDate:fmtIso_(r[1]),petCode:String(r[2]),petName:String(r[3]),diagnosis:String(r[4]),rxNote:String(r[5]),vetName:String(r[6]),nextDate:fmtIso_(r[7]),docsJson:String(r[8]||'[]')}; }),
    products: readR('KHO_HANG_PET_SHOP', 9).filter(function(r){return r[0];}).map(function(r){ return {prodCode:String(r[0]),prodName:String(r[1]),group:String(r[2]),unit:String(r[3]),stockQty:toNum_(r[4]),minQty:toNum_(r[5]),costPrice:toNum_(r[6]),sellPrice:toNum_(r[7]),expiryDate:fmtIso_(r[8])}; }),
    bills: readR('HOA_DON_CONG_NO_PET', 10).filter(function(r){return r[0];}).map(function(r){ return {billCode:String(r[0]),billDate:fmtIso_(r[1]),ownerCode:String(r[2]),ownerName:String(r[3]),itemsDesc:String(r[4]),totalAmt:toNum_(r[5]),paidAmt:toNum_(r[6]),debtAmt:toNum_(r[7]),status:String(r[8]),actor:String(r[9])}; })
  };
}

function upsertPetRow_(sh, code, rv) {
  var c = String(code || '').trim().toUpperCase();
  if (sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || '').trim().toUpperCase() === c) { sh.getRange(i + 2, 1, 1, rv.length).setValues([rv]); return i + 2; }
    }
  }
  sh.appendRow(rv); return 0;
}

function savePetOwner(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_RECEPTION', 'PET_ACCOUNTANT'], 'Lưu Chủ nuôi');
  var sh = ss.getSheetByName('CHU_NUOI_KHACH_HANG'), code = String(p.ownerCode || ('CN-00' + sh.getLastRow())).toUpperCase();
  upsertPetRow_(sh, code, [code, String(p.ownerName||''), String(p.phone||''), String(p.email||''), String(p.address||''), String(p.tier||'MEMBER'), toNum_(p.totalSpend), toNum_(p.debt)]);
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function savePetProfile(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET', 'PET_RECEPTION'], 'Lưu Hồ sơ Thú cưng');
  var sh = ss.getSheetByName('HO_SO_THU_CUNG'), code = String(p.petCode || ('PET-00' + sh.getLastRow())).toUpperCase();
  upsertPetRow_(sh, code, [code, String(p.petName||''), String(p.breed||''), toNum_(p.weightKg)||1, String(p.ownerCode||''), String(p.ownerName||''), String(p.allergyNote||''), String(p.vetName||''), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function savePetBooking(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET', 'PET_RECEPTION'], 'Lưu Lịch Khám/Spa');
  var sh = ss.getSheetByName('LICH_KHAM_SPA_KANBAN'), code = String(p.bookCode || ('LK-00' + sh.getLastRow())).toUpperCase();
  var st = String(p.kanbanStage || 'DAT_LICH').toUpperCase();
  var rv = [code, String(p.bookDate||fmtIso_(new Date())), String(p.petCode||''), String(p.petName||''), String(p.ownerName||''), String(p.serviceType||'KHAM_TONG_QUAT'), String(p.cageRoom||''), String(p.vetName||''), st, toNum_(p.estFee)];
  upsertPetRow_(sh, code, rv);
  var cfg = readPetCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'CHO_LUU_TRU' || st === 'HOAN_THANH_TRA_BE')) {
    dispatchPetNotify_(ss, 'PET_KANBAN', 'Cập Nhật Thú Cưng ' + rv[3] + ' -> ' + st, [{label:'Chủ Nuôi',value:rv[4]},{label:'Dịch Vụ',value:rv[5]},{label:'Bác Sĩ / Chuồng',value:rv[7]+' • '+rv[6]}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function updatePetKanban(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET', 'PET_RECEPTION'], 'Chuyển cột Kanban');
  var sh = ss.getSheetByName('LICH_KHAM_SPA_KANBAN'), code = String(p.bookCode||'').toUpperCase(), st = String(p.newStage||'').toUpperCase();
  var rows = sh.getLastRow() >= 2 ? sh.getRange(2,1,sh.getLastRow()-1,10).getValues() : [];
  for(var i=0;i<rows.length;i++){
    if(String(rows[i][0]).toUpperCase()===code){
      sh.getRange(i+2,9).setValue(st);
      var cfg=readPetCfg_(ss);
      if(cfg.AUTO_NOTIFY_EMAIL_ZALO!=='OFF' && (st==='CHO_LUU_TRU'||st==='HOAN_THANH_TRA_BE')) {
        dispatchPetNotify_(ss, 'PET_KANBAN', 'Bé ' + rows[i][3] + ' chuyển sang ' + st, [{label:'Chủ Nuôi',value:rows[i][4]},{label:'Bác Sĩ',value:rows[i][7]}], '', p.actorUser);
      }
      break;
    }
  }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function savePetMedical(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET'], 'Lưu Bệnh Án & Tiêm Phòng');
  var sh = ss.getSheetByName('BENH_AN_TIEM_PHONG_VET'), code = String(p.medCode || ('BA-00' + sh.getLastRow())).toUpperCase();
  upsertPetRow_(sh, code, [code, String(p.visitDate||fmtIso_(new Date())), String(p.petCode||''), String(p.petName||''), String(p.diagnosis||''), String(p.rxNote||''), String(p.vetName||p.actorUser||''), String(p.nextDate||''), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function savePetProduct(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_ACCOUNTANT'], 'Lưu Kho Hàng Pet Shop');
  var sh = ss.getSheetByName('KHO_HANG_PET_SHOP'), code = String(p.prodCode || ('SP-00' + sh.getLastRow())).toUpperCase();
  var stk = toNum_(p.stockQty), minQ = toNum_(p.minQty);
  upsertPetRow_(sh, code, [code, String(p.prodName||''), String(p.group||'THUC_AN'), String(p.unit||'Cái'), stk, minQ, toNum_(p.costPrice), toNum_(p.sellPrice), String(p.expiryDate||'')]);
  var cfg = readPetCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && stk <= minQ) {
    dispatchPetNotify_(ss, 'PET_STOCK_ALERT', 'Cảnh Báo Hết Hàng / Thuốc: ' + p.prodName, [{label:'Mã SP',value:code},{label:'Tồn Kho',value:stk},{label:'Tối Thiểu',value:minQ}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function savePetBill(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_ACCOUNTANT', 'PET_RECEPTION'], 'Lập Hóa Đơn & Công Nợ');
  var sh = ss.getSheetByName('HOA_DON_CONG_NO_PET'), code = String(p.billCode || ('HD-PET-00' + sh.getLastRow())).toUpperCase();
  var tot = toNum_(p.totalAmt), paid = toNum_(p.paidAmt), debt = Math.max(0, tot - paid);
  var st = debt === 0 ? 'DA_THANH_TOAN' : 'CON_NO';
  var rv = [code, String(p.billDate||fmtIso_(new Date())), String(p.ownerCode||''), String(p.ownerName||''), String(p.itemsDesc||''), tot, paid, debt, st, String(p.actorUser||'')];
  upsertPetRow_(sh, code, rv);
  var cfg = readPetCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
    dispatchPetNotify_(ss, 'PET_BILLING', 'Hóa Đơn ' + code + ' (' + st + '): ' + fmtVndS_(tot), [{label:'Khách Hàng',value:rv[3]},{label:'Đã Thu',value:fmtVndS_(paid)},{label:'Công Nợ Còn Lại',value:fmtVndS_(debt)}], '', p.actorUser);
  }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function bulkUpdatePetList(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  if (p.listType === 'PRODUCT') {
    assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_ACCOUNTANT'], 'Sửa nhanh Hàng hóa');
    var sh = ss.getSheetByName('KHO_HANG_PET_SHOP'), vals = sh.getRange(2,1,sh.getLastRow()-1,9).getValues();
    (p.items||[]).forEach(function(it){
      for(var i=0;i<vals.length;i++){ if(String(vals[i][0]).toUpperCase()===String(it.prodCode).toUpperCase()){ sh.getRange(i+2,5).setValue(toNum_(it.stockQty)); sh.getRange(i+2,8).setValue(toNum_(it.sellPrice)); break; } }
    });
  } else if (p.listType === 'BILL') {
    assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_ACCOUNTANT'], 'Sửa nhanh Công nợ');
    var shB = ss.getSheetByName('HOA_DON_CONG_NO_PET'), bVals = shB.getRange(2,1,shB.getLastRow()-1,10).getValues();
    (p.items||[]).forEach(function(it){
      for(var i=0;i<bVals.length;i++){ if(String(bVals[i][0]).toUpperCase()===String(it.billCode).toUpperCase()){ var d=Math.max(0,toNum_(bVals[i][5])-toNum_(it.paidAmt)); shB.getRange(i+2,7).setValue(toNum_(it.paidAmt)); shB.getRange(i+2,8).setValue(d); shB.getRange(i+2,9).setValue(d===0?'DA_THANH_TOAN':'CON_NO'); break; } }
    });
  }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function syncPetEntityBatch(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), ent = String(p.entityType||'PET').toUpperCase(), rows = p.rows || [];
  if (ent === 'OWNER') {
    assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_RECEPTION'], 'Import Chủ nuôi');
    var shO = ss.getSheetByName('CHU_NUOI_KHACH_HANG');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('CN-'+shO.getLastRow())).toUpperCase(); upsertPetRow_(shO,c,[c,String(r[1]||''),String(r[2]||''),String(r[3]||''),String(r[4]||''),String(r[5]||'MEMBER'),toNum_(r[6]),toNum_(r[7])]); });
  } else if (ent === 'PET') {
    assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET', 'PET_RECEPTION'], 'Import Thú cưng');
    var shP = ss.getSheetByName('HO_SO_THU_CUNG');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('PET-'+shP.getLastRow())).toUpperCase(); upsertPetRow_(shP,c,[c,String(r[1]||''),String(r[2]||''),toNum_(r[3])||1,String(r[4]||''),String(r[5]||''),String(r[6]||''),String(r[7]||''),'[]']); });
  } else if (ent === 'PRODUCT') {
    assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_ACCOUNTANT'], 'Import Hàng hóa');
    var shK = ss.getSheetByName('KHO_HANG_PET_SHOP');
    rows.forEach(function(r){ if(!r[0]&&!r[1])return; var c=String(r[0]||('SP-'+shK.getLastRow())).toUpperCase(); upsertPetRow_(shK,c,[c,String(r[1]||''),String(r[2]||'THUC_AN'),String(r[3]||'Cái'),toNum_(r[4]),toNum_(r[5]),toNum_(r[6]),toNum_(r[7]),String(r[8]||'')]); });
  }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function syncPetEntityDrive(p) {
  var m = String(p.driveUrl || '').match(/[-\w]{25,}/); if (!m) throw new Error('Link Drive không hợp lệ!');
  var raw = [];
  try { var sh = SpreadsheetApp.openById(m[0]).getSheets()[0]; raw = sh.getRange(1,1,sh.getLastRow(),Math.min(10,sh.getLastColumn())).getDisplayValues(); }
  catch (e) { var f = DriveApp.getFileById(m[0]); if(f.getMimeType().indexOf('csv')!==-1) raw = Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8')); else throw new Error('Dùng Link Google Sheet hoặc Upload trực tiếp file Excel!'); }
  p.rows = raw.slice(1); return syncPetEntityBatch(p);
}

function uploadPetDocument(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN', 'PET_VET', 'PET_RECEPTION'], 'Upload Hồ sơ Thú cưng');
  var folders = DriveApp.getFoldersByName('GS-013 HO SO THU Y PET SHOP');
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('GS-013 HO SO THU Y PET SHOP');
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(p.base64Data), p.mimeType || 'application/octet-stream', p.fileName));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return { success: true, fileName: p.fileName, fileUrl: file.getUrl(), fileType: String(p.fileName||'').split('.').pop().toUpperCase() };
}

function savePetSettings(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN'], 'Lưu Cấu Hình');
  var sh = ss.getSheetByName('CAU_HINH'), map = p.config || {}, ex = {};
  if(sh.getLastRow()>=2){ var keys=sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues(); for(var i=0;i<keys.length;i++){var k=String(keys[i][0]).trim();ex[k]=true;if(map.hasOwnProperty(k))sh.getRange(i+2,2).setValue(map[k]);} }
  Object.keys(map).forEach(function(k){if(!ex[k])sh.appendRow([k,map[k],'Cấu hình GS-013']);});
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function savePetUserAccount(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN'], 'Lưu Tài Khoản');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  upsertPetRow_(sh, p.username, [p.username, p.password||'123456', p.fullName||'', p.role||'PET_VET', '', p.email||'', p.phone||'', p.role==='PET_ADMIN'?'FULL_ACCESS':'ROLE_RESTRICTED', p.status||'HOAT_DONG']);
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function deletePetRecord(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN'], 'Xóa dữ liệu');
  var map = { OWNER:'CHU_NUOI_KHACH_HANG', PET:'HO_SO_THU_CUNG', BOOKING:'LICH_KHAM_SPA_KANBAN', PRODUCT:'KHO_HANG_PET_SHOP', BILL:'HOA_DON_CONG_NO_PET' };
  var sh = ss.getSheetByName(map[p.recordType]);
  if(sh&&sh.getLastRow()>=2){ var codes=sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues(); for(var i=codes.length-1;i>=0;i--){if(String(codes[i][0]).toUpperCase()===String(p.recordId).toUpperCase()){sh.deleteRow(i+2);break;}} }
  SpreadsheetApp.flush(); return getPetInitialData(p && p.tenantId);
}

function sendDailyPetDigestEmail() { return sendDailyPetDigestNow({ tenantId: '', actorUser: 'DAILY_TRIGGER' }); }
function sendDailyPetDigestNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), d = getPetInitialData(p && p.tenantId);
  var debtTot = (d.bills || []).reduce(function(s, b) { return s + (b.debtAmt || 0); }, 0);
  var lowPr = (d.products || []).filter(function(x) { return x.stockQty <= x.minQty; }).length;
  return dispatchPetNotify_(ss, 'DAILY_PET_DIGEST', 'Báo Cáo Phòng Khám Thú Y & Pet Shop Hàng Ngày', [
    { label: 'Tổng Bé Thú Cưng', value: (d.pets || []).length + ' bé' },
    { label: 'Hàng Hóa / Vắc-xin Tồn Thấp', value: lowPr + ' mã' },
    { label: 'Tổng Công Nợ Chưa Thu', value: fmtVndS_(debtTot) }
  ], '', p.actorUser || 'DAILY_TRIGGER');
}

function installPetDailyEmailTrigger(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertPetPerm_(ss, p, ['PET_ADMIN'], 'Bật lịch Email');
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'sendDailyPetDigestEmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyPetDigestEmail').timeBased().everyDays(1).atHour(8).create();
  return { success: true, message: 'Đã bật lịch gửi Email Báo Cáo Pet Shop & Tiêm Phòng tự động 08:00 sáng hàng ngày!' };
}
