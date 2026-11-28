/**
 * GS-010 v4.3 COMMERCIAL PRO - QUẢN TRỊ TRUNG TÂM ĐÀO TẠO & TUYỂN SINH CRM
 * File: Code.gs (11 Sheets + doPost API + Kanban + Excel/Drive Sync + Auto-Email + RBAC)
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
  try {
    tpl.INITIAL_PAYLOAD_JSON = JSON.stringify(getEduInitialData(tenantId));
  } catch (err) {
    tpl.INITIAL_PAYLOAD_JSON = JSON.stringify({ success: false, error: err.message, tenantId: tenantId });
  }
  return tpl.evaluate()
    .setTitle('GS-010 v4.3 Pro • Quản Trị Trung Tâm Đào Tạo')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = String(req.action || '').trim(), p = req.payload || {};
    var handlers = {
      'getEduInitialData': function() { return getEduInitialData(p.tenantId || ''); },
      'verifyEduLogin': function() { return verifyEduLogin(p); },
      'saveEduCourse': function() { return saveEduCourse(p); },
      'saveEduClass': function() { return saveEduClass(p); },
      'saveEduLead': function() { return saveEduLead(p); },
      'updateEduKanbanStage': function() { return updateEduKanbanStage(p); },
      'syncEduLeadsBatch': function() { return syncEduLeadsBatch(p); },
      'syncEduLeadsDrive': function() { return syncEduLeadsDrive(p); },
      'syncEduEntityBatch': function() { return syncEduEntityBatch(p); },
      'syncEduEntityDrive': function() { return syncEduEntityDrive(p); },
      'saveEduStudent': function() { return saveEduStudent(p); },
      'saveEduAttendance': function() { return saveEduAttendance(p); },
      'saveEduGrade': function() { return saveEduGrade(p); },
      'saveEduFee': function() { return saveEduFee(p); },
      'bulkUpdateEduList': function() { return bulkUpdateEduList(p); },
      'uploadEduDocument': function() { return uploadEduDocument(p); },
      'saveEduSettings': function() { return saveEduSettings(p); },
      'saveEduUserAccount': function() { return saveEduUserAccount(p); },
      'deleteEduRecord': function() { return deleteEduRecord(p); },
      'sendEduNotificationNow': function() { return sendEduNotificationNow(p); },
      'installEduDailyEmailTrigger': function() { return installEduDailyEmailTrigger(p); },
      'sendDailyEduDigestNow': function() { return sendDailyEduDigestNow(p); }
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

function ensureEduReady_(ss) {
  var sh = ss.getSheetByName('KHOA_HOC_CHUONG_TRINH');
  if (!sh || sh.getLastRow() < 1) setupEducationDatabase(ss);
}

function appendEduLog_(ss, u, r, act, tgt, det) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (sh) sh.appendRow([Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), String(u||'SYS'), String(r||''), act, tgt, det]);
}

function readEduCfg_(ss) {
  var cfg = { AUTO_NOTIFY_EMAIL_ZALO: 'ON' };
  var sh = ss.getSheetByName('CAU_HINH');
  if (!sh || sh.getLastRow() < 2) return cfg;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function(r) { if (r[0]) cfg[String(r[0]).trim()] = String(r[1] || '').trim(); });
  return cfg;
}

function readEduUsers_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().map(function(r) {
    return { username: r[0].trim(), password: r[1].trim(), fullName: r[2].trim(), role: r[3].trim(), specialty: r[4].trim(), email: r[5].trim(), phone: r[6].trim(), permissions: r[7].trim(), status: r[8].trim() };
  }).filter(function(u) { return !!u.username; });
}

function assertEduPerm_(ss, payload, allowed, label) {
  var users = readEduUsers_(ss);
  var uname = String((payload && payload.actorUser) || '').trim();
  var m = users.filter(function(u) { return u.username === uname && u.status === 'HOAT_DONG'; })[0];
  if (!m) throw new Error('Phiên đăng nhập không hợp lệ!');
  if (allowed.indexOf(m.role) === -1) throw new Error('🔒 Tài khoản [' + m.fullName + '] không có quyền: ' + label);
  return m.role;
}

function verifyEduLogin(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureEduReady_(ss);
  var found = readEduUsers_(ss).filter(function(x) { return x.username === String(payload.username||'').trim() && x.password === String(payload.password||'').trim() && x.status === 'HOAT_DONG'; })[0];
  if (!found) return { success: false, error: 'Sai tên đăng nhập hoặc mật khẩu!' };
  appendEduLog_(ss, found.username, found.role, 'LOGIN', 'WEB_APP', 'Đăng nhập hệ thống Đào tạo');
  return { success: true, user: found };
}

function dispatchEduNotify_(ss, docType, title, lines, toEmail, actorUser, actorRole) {
  var cfg = readEduCfg_(ss), recips = [];
  if (toEmail && toEmail.indexOf('@') !== -1) recips.push(toEmail.trim());
  if (cfg.ALERT_EMAIL && cfg.ALERT_EMAIL.indexOf('@') !== -1 && recips.indexOf(cfg.ALERT_EMAIL) === -1) recips.push(cfg.ALERT_EMAIL);
  if (!recips.length) return { sent: false, reason: 'Chưa cấu hình ALERT_EMAIL' };
  var html = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">'
    + '<div style="background:#4338CA;color:#fff;padding:14px 18px;"><h3 style="margin:0;">🎓 ' + (cfg.CENTER_NAME || 'GS-010 EDUPRO') + '</h3><div>' + title + '</div></div>'
    + '<div style="padding:16px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + lines.map(function(l){ return '<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;font-weight:bold;width:40%;">' + l.label + '</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">' + l.value + '</td></tr>'; }).join('')
    + '</table><div style="margin-top:10px;font-size:12px;color:#64748b;">Người thực hiện: ' + (actorUser||'SYSTEM') + '</div></div></div>';
  try { MailApp.sendEmail({ to: recips.join(','), subject: '[' + docType + '] ' + title, htmlBody: html }); return { sent: true, recipients: recips }; }
  catch (e) { return { sent: false, reason: e.message }; }
}

function sendEduNotificationNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION', 'EDU_TEACHER', 'EDU_ACCOUNTANT'], 'Gửi Email');
  return dispatchEduNotify_(ss, p.docType || 'EDU_DOC', p.subjectTitle || 'Thông báo Trung tâm', p.summaryLines || [], p.recipientEmail || '', p.actorUser, p.actorRole);
}

function getEduInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId);
  ensureEduReady_(ss);
  function readRows(name, cols) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    var actualCols = Math.max(1, sh.getLastColumn());
    return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(cols, actualCols)).getValues();
  }
  var guides = [];
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shG && shG.getLastRow() >= 3) shG.getRange(3, 1, shG.getLastRow() - 2, 5).getDisplayValues().forEach(function(r){ if(r[0]) guides.push({group:r[0],term:r[1],plainMeaning:r[2],formulaBenchmark:r[3],example:r[4]}); });

  return {
    success: true, tenantId: tenantId || '', config: readEduCfg_(ss), users: readEduUsers_(ss), guides: guides,
    courses: readRows('KHOA_HOC_CHUONG_TRINH', 7).filter(function(r){return r[0];}).map(function(r){ return {courseCode:String(r[0]),courseName:String(r[1]),category:String(r[2]),sessions:toNum_(r[3]),tuition:toNum_(r[4]),status:String(r[5]),docsJson:String(r[6]||'[]')}; }),
    classes: readRows('LOP_HOC_LICH_GIANG', 9).filter(function(r){return r[0];}).map(function(r){ return {classCode:String(r[0]),className:String(r[1]),courseCode:String(r[2]),teacher:String(r[3]),schedule:String(r[4]),room:String(r[5]),maxSeats:toNum_(r[6]),status:String(r[7]),docsJson:String(r[8]||'[]')}; }),
    leads: readRows('CRM_TUYEN_SINH_KANBAN', 10).filter(function(r){return r[0];}).map(function(r){ return {leadCode:String(r[0]),fullName:String(r[1]),phone:String(r[2]),email:String(r[3]),interestCourse:String(r[4]),expectedFee:toNum_(r[5]),source:String(r[6]),kanbanStage:String(r[7]||'MOI_DANG_KY'),advisor:String(r[8]),note:String(r[9])}; }),
    students: readRows('HO_SO_HOC_VIEN', 9).filter(function(r){return r[0];}).map(function(r){ return {studentCode:String(r[0]),fullName:String(r[1]),phone:String(r[2]),email:String(r[3]),classCode:String(r[4]),enrollDate:fmtIso_(r[5]),status:String(r[6]),note:String(r[7]),docsJson:String(r[8]||'[]')}; }),
    attendance: readRows('DIEM_DANH_CHUYEN_CAN', 7).filter(function(r){return r[0];}).map(function(r){ return {attCode:String(r[0]),attDate:fmtIso_(r[1]),classCode:String(r[2]),studentCode:String(r[3]),studentName:String(r[4]),status:String(r[5]),note:String(r[6])}; }),
    grades: readRows('BANG_DIEM_DANH_GIA', 9).filter(function(r){return r[0];}).map(function(r){ return {gradeCode:String(r[0]),studentCode:String(r[1]),studentName:String(r[2]),classCode:String(r[3]),entryScore:toNum_(r[4]),midScore:toNum_(r[5]),finalScore:toNum_(r[6]),avgScore:toNum_(r[7]),rank:String(r[8])}; }),
    fees: readRows('HOC_PHI_CONG_NO', 10).filter(function(r){return r[0];}).map(function(r){ return {feeCode:String(r[0]),payDate:fmtIso_(r[1]),studentCode:String(r[2]),studentName:String(r[3]),courseCode:String(r[4]),baseFee:toNum_(r[5]),discount:toNum_(r[6]),paidAmount:toNum_(r[7]),debtAmount:toNum_(r[8]),status:String(r[9])}; })
  };
}

function upsertEduRow_(sh, code, rv) {
  var c = String(code || '').trim().toUpperCase();
  if (sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || '').trim().toUpperCase() === c) { sh.getRange(i + 2, 1, 1, rv.length).setValues([rv]); return i + 2; }
    }
  }
  sh.appendRow(rv); return 0;
}

function saveEduCourse(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Lưu Khóa học');
  var sh = ss.getSheetByName('KHOA_HOC_CHUONG_TRINH'), code = String(p.courseCode || ('KH-' + sh.getLastRow())).toUpperCase();
  upsertEduRow_(sh, code, [code, String(p.courseName||''), String(p.category||'NGOAI_NGU'), toNum_(p.sessions)||24, toNum_(p.tuition), String(p.status||'DANG_TUYEN'), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduClass(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION', 'EDU_TEACHER'], 'Lưu Lớp học');
  var sh = ss.getSheetByName('LOP_HOC_LICH_GIANG'), code = String(p.classCode || ('LOP-' + sh.getLastRow())).toUpperCase();
  upsertEduRow_(sh, code, [code, String(p.className||''), String(p.courseCode||''), String(p.teacher||''), String(p.schedule||''), String(p.room||''), toNum_(p.maxSeats)||15, String(p.status||'DANG_MO'), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduLead(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Lưu Lead Tuyển sinh');
  var sh = ss.getSheetByName('CRM_TUYEN_SINH_KANBAN'), code = String(p.leadCode || ('LD-00' + sh.getLastRow())).toUpperCase();
  var st = String(p.kanbanStage || 'MOI_DANG_KY').toUpperCase();
  var rv = [code, String(p.fullName||''), String(p.phone||''), String(p.email||''), String(p.interestCourse||''), toNum_(p.expectedFee), String(p.source||''), st, String(p.advisor||''), String(p.note||'')];
  upsertEduRow_(sh, code, rv);
  var cfg = readEduCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'CHO_DONG_HOC_PHI' || st === 'DA_NHAP_HOC')) {
    dispatchEduNotify_(ss, 'EDU_CRM', 'Học Viên ' + st + ': ' + rv[1], [{label:'Mã Lead',value:code},{label:'SĐT',value:rv[2]},{label:'Khóa Học',value:rv[4]},{label:'Học Phí Dự Kiến',value:fmtVndS_(rv[5])}], '', p.actorUser, p.actorRole);
  }
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function updateEduKanbanStage(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Chuyển cột Kanban Tuyển sinh');
  var sh = ss.getSheetByName('CRM_TUYEN_SINH_KANBAN'), code = String(p.leadCode || '').toUpperCase(), st = String(p.newStage || '').toUpperCase();
  var rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues() : [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === code) {
      sh.getRange(i + 2, 8).setValue(st);
      var cfg = readEduCfg_(ss);
      if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'CHO_DONG_HOC_PHI' || st === 'DA_NHAP_HOC')) {
        dispatchEduNotify_(ss, 'EDU_KANBAN', 'Kanban Tuyển Sinh: ' + rows[i][1] + ' -> ' + st, [{label:'Mã Lead',value:code},{label:'Khóa Học',value:rows[i][4]},{label:'Học Phí',value:fmtVndS_(rows[i][5])}], '', p.actorUser, p.actorRole);
      }
      break;
    }
  }
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function upsertEduLeadsArray_(ss, rows, actorUser) {
  var sh = ss.getSheetByName('CRM_TUYEN_SINH_KANBAN');
  var ex = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues() : [];
  var phMap = {}, seq = ex.length + 1;
  ex.forEach(function(r, i){ var k = String(r[2]||'').replace(/[^0-9]/g,''); if(k) phMap[k] = i+2; });
  rows.forEach(function(it){
    if(!it.fullName && !it.phone) return;
    var k = String(it.phone||'').replace(/[^0-9]/g,'');
    var tr = k && phMap[k] ? phMap[k] : 0;
    var code = it.leadCode || (tr ? ex[tr-2][0] : ('LD-00' + seq++));
    var st = String(it.kanbanStage||'MOI_DANG_KY').toUpperCase();
    if(['MOI_DANG_KY','DA_TEST_TRINH_DO','CHO_DONG_HOC_PHI','DA_NHAP_HOC'].indexOf(st)===-1) st='MOI_DANG_KY';
    var rv = [code, String(it.fullName||''), String(it.phone||''), String(it.email||''), String(it.interestCourse||''), toNum_(it.expectedFee), String(it.source||'Excel/Drive'), st, String(it.advisor||actorUser||''), String(it.note||'')];
    if(tr) sh.getRange(tr,1,1,10).setValues([rv]); else sh.appendRow(rv);
  });
}

function syncEduLeadsBatch(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Import Excel Tuyển sinh');
  upsertEduLeadsArray_(ss, p.rows || [], p.actorUser);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function syncEduLeadsDrive(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Sync Drive Tuyển sinh');
  var m = String(p.driveUrl || '').match(/[-\w]{25,}/); if (!m) throw new Error('Link Drive không hợp lệ!');
  var raw = [];
  try { var sh = SpreadsheetApp.openById(m[0]).getSheets()[0]; raw = sh.getRange(1,1,sh.getLastRow(),Math.min(10,sh.getLastColumn())).getDisplayValues(); }
  catch (e) { var f = DriveApp.getFileById(m[0]); if(f.getMimeType().indexOf('csv')!==-1) raw = Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8')); else throw new Error('Dùng Link Google Sheet hoặc Upload file Excel!'); }
  var mapped = []; for(var i=1;i<raw.length;i++){ var r=raw[i]; mapped.push({leadCode:r[0],fullName:r[1],phone:r[2],email:r[3],interestCourse:r[4],expectedFee:r[5],source:r[6],kanbanStage:r[7],advisor:r[8],note:r[9]}); }
  upsertEduLeadsArray_(ss, mapped, p.actorUser);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduStudent(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION', 'EDU_TEACHER'], 'Lưu Học viên');
  var sh = ss.getSheetByName('HO_SO_HOC_VIEN'), code = String(p.studentCode || ('HV-00' + sh.getLastRow())).toUpperCase();
  upsertEduRow_(sh, code, [code, String(p.fullName||''), String(p.phone||''), String(p.email||''), String(p.classCode||''), String(p.enrollDate||fmtIso_(new Date())), String(p.status||'DANG_HOC'), String(p.note||''), String(p.docsJson||'[]')]);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduAttendance(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_TEACHER'], 'Điểm danh lớp');
  var sh = ss.getSheetByName('DIEM_DANH_CHUYEN_CAN'), code = String(p.attCode || ('DD-' + Date.now().toString().slice(-5))).toUpperCase();
  var st = String(p.status || 'CO_MAT');
  var rv = [code, String(p.attDate||fmtIso_(new Date())), String(p.classCode||''), String(p.studentCode||''), String(p.studentName||''), st, String(p.note||'')];
  upsertEduRow_(sh, code, rv);
  var cfg = readEduCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && st === 'VANG_KHONG_PHEP') {
    dispatchEduNotify_(ss, 'ATTENDANCE_ALERT', 'Cảnh Báo Vắng Không Phép: ' + rv[4] + ' (' + rv[2] + ')', [{label:'Học Viên',value:rv[4]},{label:'Lớp',value:rv[2]},{label:'Ngày Học',value:rv[1]}], '', p.actorUser, p.actorRole);
  }
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduGrade(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_TEACHER'], 'Nhập Điểm');
  var sh = ss.getSheetByName('BANG_DIEM_DANH_GIA'), code = String(p.gradeCode || ('BD-00' + sh.getLastRow())).toUpperCase();
  var e = toNum_(p.entryScore), m = toNum_(p.midScore), f = toNum_(p.finalScore);
  var avg = Math.round((m * 0.3 + f * 0.7) * 10) / 10;
  var rank = avg >= 8.5 ? 'XUAT_SAC' : (avg >= 7.5 ? 'GIOI' : (avg >= 6.0 ? 'KHA' : 'CAN_CO_GANG'));
  upsertEduRow_(sh, code, [code, String(p.studentCode||''), String(p.studentName||''), String(p.classCode||''), e, m, f, avg, rank]);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduFee(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ACCOUNTANT'], 'Thu Học Phí');
  var sh = ss.getSheetByName('HOC_PHI_CONG_NO'), code = String(p.feeCode || ('HP-00' + sh.getLastRow())).toUpperCase();
  var base = toNum_(p.baseFee), disc = toNum_(p.discount), paid = toNum_(p.paidAmount);
  var debt = Math.max(0, base - disc - paid);
  var st = debt === 0 ? 'HOAN_TAT' : 'CON_NO';
  var rv = [code, String(p.payDate||fmtIso_(new Date())), String(p.studentCode||''), String(p.studentName||''), String(p.courseCode||''), base, disc, paid, debt, st];
  upsertEduRow_(sh, code, rv);
  var cfg = readEduCfg_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
    dispatchEduNotify_(ss, 'TUITION_RECEIPT', 'Biên Lai Học Phí ' + code + ': ' + rv[3], [{label:'Đã Đóng',value:fmtVndS_(paid)},{label:'Còn Nợ',value:fmtVndS_(debt)},{label:'Trạng Thái',value:st}], '', p.actorUser, p.actorRole);
  }
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function bulkUpdateEduList(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  if (p.listType === 'FEE') {
    assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ACCOUNTANT'], 'Sửa nhanh Học phí');
    var sh = ss.getSheetByName('HOC_PHI_CONG_NO'), vals = sh.getRange(2,1,sh.getLastRow()-1,10).getValues();
    (p.items||[]).forEach(function(it){
      for(var i=0;i<vals.length;i++){
        if(String(vals[i][0]).toUpperCase()===String(it.feeCode).toUpperCase()){
          var debt = Math.max(0, toNum_(vals[i][5]) - toNum_(vals[i][6]) - toNum_(it.paidAmount));
          sh.getRange(i+2, 8).setValue(toNum_(it.paidAmount));
          sh.getRange(i+2, 9).setValue(debt);
          sh.getRange(i+2, 10).setValue(debt===0?'HOAN_TAT':'CON_NO');
          break;
        }
      }
    });
  }
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function uploadEduDocument(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION', 'EDU_TEACHER'], 'Upload Giáo trình');
  var folders = DriveApp.getFoldersByName('GS-010 GIAO TRINH TAI LIEU');
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('GS-010 GIAO TRINH TAI LIEU');
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(p.base64Data), p.mimeType || 'application/octet-stream', p.fileName));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return { success: true, fileName: p.fileName, fileUrl: file.getUrl(), fileType: String(p.fileName||'').split('.').pop().toUpperCase() };
}

function saveEduSettings(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN'], 'Lưu Cấu Hình');
  var sh = ss.getSheetByName('CAU_HINH'), map = p.config || {}, ex = {};
  if (sh.getLastRow() >= 2) {
    var keys = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < keys.length; i++) { var k = String(keys[i][0]).trim(); ex[k]=true; if (map.hasOwnProperty(k)) sh.getRange(i+2,2).setValue(map[k]); }
  }
  Object.keys(map).forEach(function(k){ if(!ex[k]) sh.appendRow([k, map[k], 'Cấu hình GS-010']); });
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function saveEduUserAccount(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN'], 'Lưu Tài Khoản');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  upsertEduRow_(sh, p.username, [p.username, p.password||'123456', p.fullName||'', p.role||'EDU_TEACHER', '', p.email||'', p.phone||'', p.role==='EDU_ADMIN'?'FULL_ACCESS':'ROLE_RESTRICTED', p.status||'HOAT_DONG']);
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function deleteEduRecord(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN'], 'Xóa dữ liệu');
  var map = { COURSE:'KHOA_HOC_CHUONG_TRINH', CLASS:'LOP_HOC_LICH_GIANG', LEAD:'CRM_TUYEN_SINH_KANBAN', STUDENT:'HO_SO_HOC_VIEN', FEE:'HOC_PHI_CONG_NO' };
  var sh = ss.getSheetByName(map[p.recordType]);
  if (sh && sh.getLastRow() >= 2) {
    var codes = sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();
    for(var i=codes.length-1;i>=0;i--){ if(String(codes[i][0]).toUpperCase()===String(p.recordId).toUpperCase()){ sh.deleteRow(i+2); break; } }
  }
  SpreadsheetApp.flush(); return getEduInitialData(p && p.tenantId);
}

function sendDailyEduDigestEmail() { return sendDailyEduDigestNow({ tenantId: '', actorUser: 'DAILY_TRIGGER', actorRole: 'EDU_ADMIN' }); }
function sendDailyEduDigestNow(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId), d = getEduInitialData(p && p.tenantId);
  var debtTotal = (d.fees || []).reduce(function(s, f) { return s + (f.debtAmount || 0); }, 0);
  var hotLeads = (d.leads || []).filter(function(l) { return l.kanbanStage === 'CHO_DONG_HOC_PHI'; }).length;
  return dispatchEduNotify_(ss, 'DAILY_EDU_DIGEST', 'Báo Cáo Trung Tâm Đào Tạo Hàng Ngày', [
    { label: 'Tổng Học Viên Chính Thức', value: (d.students || []).length + ' học viên' },
    { label: 'Lead Chờ Đóng Học Phí', value: hotLeads + ' học viên' },
    { label: 'Tổng Công Nợ Học Phí', value: fmtVndS_(debtTotal) }
  ], '', p.actorUser, p.actorRole);
}

function installEduDailyEmailTrigger(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId); assertEduPerm_(ss, p, ['EDU_ADMIN'], 'Bật lịch Email');
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'sendDailyEduDigestEmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyEduDigestEmail').timeBased().everyDays(1).atHour(8).create();
  return { success: true, message: 'Đã kích hoạt lịch tự động gửi Email Báo Cáo Trung Tâm lúc 08:00 sáng hàng ngày!' };
}

function syncEduEntityBatch(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  var entity = String(p.entityType || 'STUDENT').toUpperCase();
  var rows = p.rows || [];
  if (entity === 'COURSE') {
    assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Import Khóa học');
    var shC = ss.getSheetByName('KHOA_HOC_CHUONG_TRINH');
    rows.forEach(function(r) {
      if (!r[0] && !r[1]) return;
      var code = String(r[0] || ('KH-' + shC.getLastRow())).trim().toUpperCase();
      upsertEduRow_(shC, code, [code, String(r[1]||''), String(r[2]||'NGOAI_NGU'), toNum_(r[3])||24, toNum_(r[4]), String(r[5]||'DANG_TUYEN'), String(r[6]||'[]')]);
    });
  } else if (entity === 'CLASS') {
    assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION', 'EDU_TEACHER'], 'Import Lớp học');
    var shCl = ss.getSheetByName('LOP_HOC_LICH_GIANG');
    rows.forEach(function(r) {
      if (!r[0] && !r[1]) return;
      var code = String(r[0] || ('LOP-' + shCl.getLastRow())).trim().toUpperCase();
      upsertEduRow_(shCl, code, [code, String(r[1]||''), String(r[2]||''), String(r[3]||''), String(r[4]||''), String(r[5]||''), toNum_(r[6])||15, String(r[7]||'DANG_MO'), String(r[8]||'[]')]);
    });
  } else if (entity === 'STUDENT') {
    assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION', 'EDU_TEACHER'], 'Import Học viên');
    var shS = ss.getSheetByName('HO_SO_HOC_VIEN');
    rows.forEach(function(r) {
      if (!r[0] && !r[1]) return;
      var code = String(r[0] || ('HV-' + shS.getLastRow())).trim().toUpperCase();
      upsertEduRow_(shS, code, [code, String(r[1]||''), String(r[2]||''), String(r[3]||''), String(r[4]||''), String(r[5]||fmtIso_(new Date())), String(r[6]||'DANG_HOC'), String(r[7]||''), String(r[8]||'[]')]);
    });
  } else if (entity === 'LEAD') {
    assertEduPerm_(ss, p, ['EDU_ADMIN', 'EDU_ADMISSION'], 'Import Lead CRM');
    var mapped = rows.map(function(r){ return {leadCode:r[0],fullName:r[1],phone:r[2],email:r[3],interestCourse:r[4],expectedFee:r[5],source:r[6],kanbanStage:r[7],advisor:r[8],note:r[9]}; });
    upsertEduLeadsArray_(ss, mapped, p.actorUser);
  }
  SpreadsheetApp.flush();
  return getEduInitialData(p && p.tenantId);
}

function syncEduEntityDrive(p) {
  var ss = getTargetSpreadsheet_(p && p.tenantId);
  var m = String(p.driveUrl || '').match(/[-\w]{25,}/);
  if (!m) throw new Error('Link Google Sheet / Drive không hợp lệ!');
  var raw = [];
  try {
    var extSh = SpreadsheetApp.openById(m[0]).getSheets()[0];
    raw = extSh.getRange(1, 1, extSh.getLastRow(), Math.min(12, extSh.getLastColumn())).getDisplayValues();
  } catch (e) {
    var f = DriveApp.getFileById(m[0]);
    if (f.getMimeType().indexOf('csv') !== -1) raw = Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8'));
    else throw new Error('Vui lòng dùng Link Google Sheet hoặc chọn trực tiếp file Excel (.xlsx/.csv) ở mục Upload bên trái!');
  }
  p.rows = raw.slice(1);
  return syncEduEntityBatch(p);
}
