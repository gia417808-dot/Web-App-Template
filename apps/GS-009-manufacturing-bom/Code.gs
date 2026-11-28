/**
 * GS-009 v4.3 COMMERCIAL PRO - QUẢN TRỊ SẢN XUẤT, ĐỊNH MỨC BOM & GIÁ THÀNH XƯỞNG
 * File: Code.gs (Backend API + doPost Bridge + RBAC + Kanban + Excel/Drive Sync + Auto-Email)
 */

var MASTER_REGISTRY_FILE_NAME = 'MASTER_TENANT_REGISTRY';

function getTargetSpreadsheet() {
  return getTargetSpreadsheet_('');
}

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
    tpl.INITIAL_PAYLOAD_JSON = JSON.stringify(getManufacturingInitialData(tenantId));
  } catch (err) {
    tpl.INITIAL_PAYLOAD_JSON = JSON.stringify({ success: false, error: err.message, tenantId: tenantId });
  }
  return tpl.evaluate()
    .setTitle('GS-009 v4.3 Pro • Quản Trị Sản Xuất & Định Mức BOM')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var req = JSON.parse(raw);
    var action = String(req.action || '').trim();
    var p = req.payload || {};
    var handlers = {
      'getManufacturingInitialData': function() { return getManufacturingInitialData(p.tenantId || ''); },
      'verifyMfgLogin': function() { return verifyMfgLogin(p); },
      'saveMfgMaterial': function() { return saveMfgMaterial(p); },
      'saveMfgBomItem': function() { return saveMfgBomItem(p); },
      'saveMfgCustomer': function() { return saveMfgCustomer(p); },
      'updateMfgKanbanStage': function() { return updateMfgKanbanStage(p); },
      'syncMfgCustomersBatch': function() { return syncMfgCustomersBatch(p); },
      'syncMfgCustomersDrive': function() { return syncMfgCustomersDrive(p); },
      'saveMfgWorkOrder': function() { return saveMfgWorkOrder(p); },
      'bulkUpdateMfgList': function() { return bulkUpdateMfgList(p); },
      'uploadMfgDocument': function() { return uploadMfgDocument(p); },
      'saveMfgSettings': function() { return saveMfgSettings(p); },
      'saveMfgUserAccount': function() { return saveMfgUserAccount(p); },
      'deleteMfgRecord': function() { return deleteMfgRecord(p); },
      'sendMfgNotificationNow': function() { return sendMfgNotificationNow(p); },
      'saveMfgQcRecord': function() { return saveMfgQcRecord(p); },
      'saveMfgMachine': function() { return saveMfgMachine(p); },
      'issueMaterialsForWorkOrder': function() { return issueMaterialsForWorkOrder(p); },
      'installMfgDailyEmailTrigger': function() { return installMfgDailyEmailTrigger(p); },
      'sendDailyMfgDigestEmailNow': function() { return sendDailyMfgDigestEmailNow(p); }
    };
    if (!handlers[action]) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unknown action: ' + action }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify(handlers[action]()))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function toNum_(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  var n = Number(String(val || '').replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? 0 : n;
}

function fmtIsoDate_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  }
  return String(val).trim().slice(0, 10);
}

function fmtVndServer_(n) {
  return Math.round(toNum_(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ';
}

function ensureMfgDatabaseReady_(ss) {
  var sh = ss.getSheetByName('KHO_NGUYEN_VAT_LIEU');
  if (!sh || sh.getLastRow() < 1) { setupManufacturingDatabase(ss); return; }
  ensureMfgSheet_(ss, 'KIEM_DINH_CHAT_LUONG_QC', ['MA_QC', 'NGAY_KIEM', 'CONG_DOAN', 'MA_LSX', 'TEN_SAN_PHAM', 'SL_DAT', 'SL_LOI_NG', 'HUONG_XU_LY', 'NGUOI_KIEM_NGHIEM']);
  ensureMfgSheet_(ss, 'MAY_MOC_BAO_TRI_OEE', ['MA_MAY', 'TEN_MAY_CHUYEN', 'TO_SX', 'GIO_CHAY_THUC_TE', 'GIO_DUNG_MAY', 'OEE_PCT', 'NGAY_BAO_TRI_KE_TIEP', 'TRANG_THAI']);
}

function appendMfgAuditLog_(ss, username, role, action, target, detail) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (!sh) return;
  sh.appendRow([
    Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'),
    String(username || 'SYSTEM'), String(role || 'UNKNOWN'),
    String(action || ''), String(target || ''), String(detail || '')
  ]);
}

function readMfgConfigMap_(ss) {
  var cfg = { DEFAULT_WASTE_PCT: '3.0', DEFAULT_OVERHEAD_PCT: '12', AUTO_NOTIFY_EMAIL_ZALO: 'ON' };
  var sh = ss.getSheetByName('CAU_HINH');
  if (!sh || sh.getLastRow() < 2) return cfg;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function(r) {
    var k = String(r[0] || '').trim();
    if (k) cfg[k] = String(r[1] || '').trim();
  });
  return cfg;
}

function readMfgUsersDirect_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().map(function(r) {
    return {
      username: String(r[0] || '').trim(),
      password: String(r[1] || '').trim(),
      fullName: String(r[2] || '').trim(),
      role: String(r[3] || 'MFG_SUPERVISOR').trim(),
      specialty: String(r[4] || '').trim(),
      email: String(r[5] || '').trim(),
      phone: String(r[6] || '').trim(),
      permissions: String(r[7] || '').trim(),
      status: String(r[8] || 'HOAT_DONG').trim()
    };
  }).filter(function(u) { return !!u.username; });
}

function assertMfgPermission_(ss, payload, allowedRoles, actionLabel) {
  var users = readMfgUsersDirect_(ss);
  var uname = String((payload && payload.actorUser) || '').trim();
  var matched = users.filter(function(u) { return u.username === uname && u.status === 'HOAT_DONG'; })[0];
  if (!matched) throw new Error('Phiên đăng nhập không hợp lệ hoặc đã bị khóa.');
  if (allowedRoles.indexOf(matched.role) === -1) {
    throw new Error('🔒 Tài khoản [' + matched.fullName + ' - ' + matched.role + '] không có quyền: ' + actionLabel);
  }
  return matched.role;
}

function verifyMfgLogin(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureMfgDatabaseReady_(ss);
  var users = readMfgUsersDirect_(ss);
  var u = String((payload && payload.username) || '').trim();
  var p = String((payload && payload.password) || '').trim();
  var found = users.filter(function(x) { return x.username === u && x.password === p && x.status === 'HOAT_DONG'; })[0];
  if (!found) return { success: false, error: 'Sai tên đăng nhập hoặc mật khẩu!' };
  appendMfgAuditLog_(ss, found.username, found.role, 'LOGIN', 'WEB_APP', 'Đăng nhập hệ thống sản xuất');
  return { success: true, user: found };
}

function dispatchMfgNotification_(ss, docType, subjectTitle, summaryLines, recipientEmail, actorUser, actorRole) {
  var cfg = readMfgConfigMap_(ss);
  var toList = [];
  if (recipientEmail && String(recipientEmail).indexOf('@') !== -1) toList.push(String(recipientEmail).trim());
  if (cfg.ALERT_EMAIL && String(cfg.ALERT_EMAIL).indexOf('@') !== -1 && toList.indexOf(cfg.ALERT_EMAIL) === -1) {
    toList.push(cfg.ALERT_EMAIL);
  }
  if (!toList.length) return { sent: false, reason: 'Chưa cấu hình ALERT_EMAIL' };

  var bodyHtml = '<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">'
    + '<div style="background:#9A3412;color:#fff;padding:14px 18px;"><h3 style="margin:0;">🏭 ' + (cfg.FACTORY_NAME || 'GS-009 SẢN XUẤT') + '</h3>'
    + '<div style="font-size:13px;opacity:0.9;">' + subjectTitle + '</div></div>'
    + '<div style="padding:16px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + summaryLines.map(function(l) {
        return '<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;font-weight:bold;width:38%;">' + l.label + '</td>'
          + '<td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;">' + l.value + '</td></tr>';
      }).join('')
    + '</table><div style="margin-top:12px;font-size:12px;color:#64748b;">Người thực hiện: ' + (actorUser || 'SYSTEM') + ' (' + (actorRole || '') + ')</div></div></div>';

  try {
    MailApp.sendEmail({ to: toList.join(','), subject: '[' + docType + '] ' + subjectTitle, htmlBody: bodyHtml });
    return { sent: true, recipients: toList };
  } catch (e) {
    return { sent: false, reason: e.message };
  }
}

function sendMfgNotificationNow(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR', 'MFG_ACCOUNTANT'], 'Gửi Email thông báo');
  return dispatchMfgNotification_(ss, payload.docType || 'MFG_DOC', payload.subjectTitle || 'Chứng từ Sản xuất', payload.summaryLines || [], payload.recipientEmail || '', payload.actorUser, payload.actorRole);
}

function getManufacturingInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId);
  ensureMfgDatabaseReady_(ss);
  var config = readMfgConfigMap_(ss);
  var users = readMfgUsersDirect_(ss);

  var guides = [];
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shG && shG.getLastRow() >= 3) {
    shG.getRange(3, 1, shG.getLastRow() - 2, 5).getDisplayValues().forEach(function(r) {
      if (r[0] || r[1]) guides.push({ group: r[0], term: r[1], plainMeaning: r[2], formulaBenchmark: r[3], example: r[4] });
    });
  }

  var materials = [];
  var shMat = ss.getSheetByName('KHO_NGUYEN_VAT_LIEU');
  if (shMat && shMat.getLastRow() >= 2) {
    shMat.getRange(2, 1, shMat.getLastRow() - 1, Math.max(9, shMat.getLastColumn())).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      materials.push({
        matCode: code, matName: String(r[1] || '').trim(), group: String(r[2] || '').trim(),
        unit: String(r[3] || 'Kg').trim(), stockQty: toNum_(r[4]), minQty: toNum_(r[5]),
        unitCost: toNum_(r[6]), supplier: String(r[7] || '').trim(), docsJson: String(r[8] || '[]').trim()
      });
    });
  }

  var bomItems = [];
  var shBom = ss.getSheetByName('DINH_MUC_BOM');
  if (shBom && shBom.getLastRow() >= 2) {
    shBom.getRange(2, 1, shBom.getLastRow() - 1, Math.max(10, shBom.getLastColumn())).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      bomItems.push({
        bomCode: code, prodCode: String(r[1] || '').trim(), prodName: String(r[2] || '').trim(),
        matCode: String(r[3] || '').trim(), matName: String(r[4] || '').trim(),
        qtyPerUnit: toNum_(r[5]), wastePct: toNum_(r[6]), matCost: toNum_(r[7]),
        lineCost: toNum_(r[8]), note: String(r[9] || '').trim()
      });
    });
  }

  var customers = [];
  var shCust = ss.getSheetByName('KHACH_HANG_DAT_HANG');
  if (shCust && shCust.getLastRow() >= 2) {
    shCust.getRange(2, 1, shCust.getLastRow() - 1, Math.max(10, shCust.getLastColumn())).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      customers.push({
        custCode: code, fullName: String(r[1] || '').trim(), phone: String(r[2] || '').trim(),
        email: String(r[3] || '').trim(), interestProd: String(r[4] || '').trim(),
        expectedValue: toNum_(r[5]), orderQty: toNum_(r[6]), kanbanStage: String(r[7] || 'MOI_TIEP_NHAN').trim(),
        assignedStaff: String(r[8] || '').trim(), note: String(r[9] || '').trim()
      });
    });
  }

  var workOrders = [];
  var shOrd = ss.getSheetByName('LENH_SAN_XUAT');
  if (shOrd && shOrd.getLastRow() >= 2) {
    shOrd.getRange(2, 1, shOrd.getLastRow() - 1, Math.max(12, shOrd.getLastColumn())).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      workOrders.push({
        orderCode: code, orderDate: fmtIsoDate_(r[1]), custCode: String(r[2] || '').trim(),
        custName: String(r[3] || '').trim(), prodCode: String(r[4] || '').trim(),
        prodName: String(r[5] || '').trim(), qty: toNum_(r[6]), dueDate: fmtIsoDate_(r[7]),
        lineName: String(r[8] || '').trim(), bomCost: toNum_(r[9]), overheadCost: toNum_(r[10]),
        status: String(r[11] || 'CHO_SX').trim()
      });
    });
  }

  var stockMoves = [];
  var shMv = ss.getSheetByName('NHAP_XUAT_KHO_SX');
  if (shMv && shMv.getLastRow() >= 2) {
    shMv.getRange(2, 1, shMv.getLastRow() - 1, 8).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      stockMoves.push({
        moveCode: code, moveDate: fmtIsoDate_(r[1]), moveType: String(r[2] || '').trim(),
        orderCode: String(r[3] || '').trim(), itemCode: String(r[4] || '').trim(),
        itemName: String(r[5] || '').trim(), qty: toNum_(r[6]), actor: String(r[7] || '').trim()
      });
    });
  }

  var auditLogs = [];
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (shLog && shLog.getLastRow() >= 2) {
    var sRow = Math.max(2, shLog.getLastRow() - 39);
    var lVals = shLog.getRange(sRow, 1, shLog.getLastRow() - sRow + 1, 6).getDisplayValues();
    for (var i = lVals.length - 1; i >= 0; i--) {
      auditLogs.push({ timestamp: lVals[i][0], user: lVals[i][1], role: lVals[i][2], action: lVals[i][3], target: lVals[i][4], detail: lVals[i][5] });
    }
  }

  var qcRecords = [];
  var shQc = ss.getSheetByName('KIEM_DINH_CHAT_LUONG_QC');
  if (shQc && shQc.getLastRow() >= 2) {
    shQc.getRange(2, 1, shQc.getLastRow() - 1, 9).getValues().forEach(function(r) {
      if (!r[0]) return;
      qcRecords.push({
        qcCode: String(r[0]).trim(), inspectDate: fmtIsoDate_(r[1]), stage: String(r[2] || 'PQC_CHUYEN').trim(),
        orderCode: String(r[3] || '').trim(), prodName: String(r[4] || '').trim(),
        passQty: toNum_(r[5]), failQty: toNum_(r[6]), action: String(r[7] || 'NHAP_KHO').trim(), inspector: String(r[8] || '').trim()
      });
    });
  }

  var machines = [];
  var shMac = ss.getSheetByName('MAY_MOC_BAO_TRI_OEE');
  if (shMac && shMac.getLastRow() >= 2) {
    shMac.getRange(2, 1, shMac.getLastRow() - 1, 8).getValues().forEach(function(r) {
      if (!r[0]) return;
      machines.push({
        machineCode: String(r[0]).trim(), machineName: String(r[1] || '').trim(), lineName: String(r[2] || '').trim(),
        runHours: toNum_(r[3]), downtimeHours: toNum_(r[4]), oeePct: toNum_(r[5]),
        nextMaintDate: fmtIsoDate_(r[6]), status: String(r[7] || 'DANG_CHAY').trim()
      });
    });
  }

  return {
    success: true, tenantId: tenantId || '', config: config, users: users,
    guides: guides, materials: materials, bomItems: bomItems,
    customers: customers, workOrders: workOrders, stockMoves: stockMoves,
    qcRecords: qcRecords, machines: machines, auditLogs: auditLogs
  };
}

function upsertMfgRowByCode_(sh, codeVal, rowVals) {
  var code = String(codeVal || '').trim().toUpperCase();
  if (sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || '').trim().toUpperCase() === code) {
        sh.getRange(i + 2, 1, 1, rowVals.length).setValues([rowVals]);
        return i + 2;
      }
    }
  }
  sh.appendRow(rowVals);
  return 0;
}

function saveMfgMaterial(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_ACCOUNTANT'], 'Cập nhật Kho NVL');
    var sh = ss.getSheetByName('KHO_NGUYEN_VAT_LIEU');
    var code = String(payload.matCode || ('NVL-00' + sh.getLastRow())).trim().toUpperCase();
    var stock = toNum_(payload.stockQty), minQ = toNum_(payload.minQty);
    var rowVals = [
      code, String(payload.matName || '').trim(), String(payload.group || 'KIM_LOAI').trim(),
      String(payload.unit || 'Kg').trim(), stock, minQ, toNum_(payload.unitCost),
      String(payload.supplier || '').trim(), String(payload.docsJson || '[]').trim()
    ];
    upsertMfgRowByCode_(sh, code, rowVals);
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_MATERIAL', code, rowVals[1] + ' (Tồn: ' + stock + ')');
    var cfg = readMfgConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && stock <= minQ) {
      dispatchMfgNotification_(ss, 'LOW_STOCK_ALERT',
        'Cảnh Báo Tồn Kho Thấp: ' + rowVals[1] + ' (' + code + ')',
        [
          { label: 'Mã NVL', value: code }, { label: 'Tên NVL', value: rowVals[1] },
          { label: 'Tồn Hiện Tại', value: stock + ' ' + rowVals[3] },
          { label: 'Định Mức Tối Thiểu', value: minQ + ' ' + rowVals[3] }
        ], '', payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function saveMfgBomItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER'], 'Cập nhật Định mức BOM');
    var sh = ss.getSheetByName('DINH_MUC_BOM');
    var code = String(payload.bomCode || ('BOM-00' + sh.getLastRow())).trim().toUpperCase();
    var qty = toNum_(payload.qtyPerUnit), waste = toNum_(payload.wastePct), cost = toNum_(payload.matCost);
    var lineCost = Math.round(qty * (1 + waste / 100) * cost);
    var rowVals = [
      code, String(payload.prodCode || '').trim().toUpperCase(), String(payload.prodName || '').trim(),
      String(payload.matCode || '').trim().toUpperCase(), String(payload.matName || '').trim(),
      qty, waste, cost, lineCost, String(payload.note || '').trim()
    ];
    upsertMfgRowByCode_(sh, code, rowVals);
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_BOM', code, rowVals[2] + ' • ' + fmtVndServer_(lineCost));
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function saveMfgCustomer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR'], 'Lưu Khách Hàng Đặt Gia Công');
    var sh = ss.getSheetByName('KHACH_HANG_DAT_HANG');
    var code = String(payload.custCode || ('KH-SX-0' + sh.getLastRow())).trim().toUpperCase();
    var stage = String(payload.kanbanStage || 'MOI_TIEP_NHAN').trim().toUpperCase();
    var rowVals = [
      code, String(payload.fullName || '').trim(), String(payload.phone || '').trim(),
      String(payload.email || '').trim(), String(payload.interestProd || '').trim(),
      toNum_(payload.expectedValue), toNum_(payload.orderQty), stage,
      String(payload.assignedStaff || '').trim(), String(payload.note || '').trim()
    ];
    upsertMfgRowByCode_(sh, code, rowVals);
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_MFG_CUSTOMER', code, rowVals[1] + ' (' + stage + ')');
    var cfg = readMfgConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (stage === 'BAO_GIA_BOM' || stage === 'CHOT_DON_SX')) {
      dispatchMfgNotification_(ss, 'MFG_CRM',
        'Đơn Hàng ' + stage + ': ' + rowVals[1] + ' (' + code + ')',
        [
          { label: 'Mã KH', value: code }, { label: 'Khách Hàng', value: rowVals[1] },
          { label: 'Sản Phẩm & SL', value: rowVals[4] + ' • SL: ' + rowVals[6] },
          { label: 'Giá Trị Dự Kiến', value: fmtVndServer_(rowVals[5]) },
          { label: 'Trạng Thái Kanban', value: stage }
        ], '', payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function updateMfgKanbanStage(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR'], 'Chuyển cột Kanban Đơn Hàng');
    var sh = ss.getSheetByName('KHACH_HANG_DAT_HANG');
    var code = String(payload.custCode || '').trim().toUpperCase();
    var stage = String(payload.newStage || 'MOI_TIEP_NHAN').trim().toUpperCase();
    if (sh && sh.getLastRow() >= 2) {
      var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim().toUpperCase() === code) {
          sh.getRange(i + 2, 8).setValue(stage);
          appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'KANBAN_MOVE', code, '-> ' + stage);
          var cfg = readMfgConfigMap_(ss);
          if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (stage === 'BAO_GIA_BOM' || stage === 'CHOT_DON_SX')) {
            dispatchMfgNotification_(ss, 'MFG_KANBAN',
              'Kanban Chuyển ' + stage + ': ' + rows[i][1] + ' (' + code + ')',
              [
                { label: 'Mã KH', value: code }, { label: 'Khách Hàng', value: rows[i][1] },
                { label: 'Sản Phẩm', value: rows[i][4] + ' (SL: ' + rows[i][6] + ')' },
                { label: 'Giá Trị', value: fmtVndServer_(rows[i][5]) },
                { label: 'Trạng Thái Mới', value: stage }
              ], '', payload.actorUser, payload.actorRole);
          }
          break;
        }
      }
    }
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function upsertMfgCustomersBatch_(ss, rows, actorUser, actorRole) {
  var sh = ss.getSheetByName('KHACH_HANG_DAT_HANG');
  var existing = (sh && sh.getLastRow() >= 2) ? sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues() : [];
  var codeMap = {}, phoneMap = {}, nextSeq = existing.length + 1, added = 0, updated = 0;
  existing.forEach(function(r, idx) {
    var c = String(r[0] || '').trim().toUpperCase();
    var ph = String(r[2] || '').replace(/[^0-9]/g, '');
    if (c) codeMap[c] = idx + 2;
    if (ph) phoneMap[ph] = idx + 2;
  });
  rows.forEach(function(it) {
    var name = String(it.fullName || '').trim(), phone = String(it.phone || '').trim();
    if (!name && !phone) return;
    var phKey = phone.replace(/[^0-9]/g, '');
    var rc = String(it.custCode || '').trim().toUpperCase();
    var target = (rc && codeMap[rc]) ? codeMap[rc] : (phKey && phoneMap[phKey] ? phoneMap[phKey] : 0);
    var fc = rc || (target > 0 ? String(existing[target - 2][0]).trim() : ('KH-SX-' + ('00' + nextSeq).slice(-2)));
    if (target === 0) nextSeq++;
    var st = String(it.kanbanStage || 'MOI_TIEP_NHAN').trim().toUpperCase();
    if (['MOI_TIEP_NHAN', 'BAO_GIA_BOM', 'CHOT_DON_SX', 'DA_GIAO_HANG'].indexOf(st) === -1) st = 'MOI_TIEP_NHAN';
    var rv = [fc, name || 'Khách hàng mới', phone, String(it.email || '').trim(), String(it.interestProd || '').trim(),
      toNum_(it.expectedValue), toNum_(it.orderQty) || 1, st, String(it.assignedStaff || actorUser || '').trim(), String(it.note || '').trim()];
    if (target > 0) { sh.getRange(target, 1, 1, 10).setValues([rv]); updated++; }
    else { sh.appendRow(rv); added++; }
  });
  appendMfgAuditLog_(ss, actorUser, actorRole, 'SYNC_MFG_CRM', 'KHACH_HANG_DAT_HANG', 'Thêm: ' + added + ' • Cập nhật: ' + updated);
}

function syncMfgCustomersBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER'], 'Import Excel Khách Hàng SX');
    upsertMfgCustomersBatch_(ss, (payload && payload.rows) || [], payload.actorUser, payload.actorRole);
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function syncMfgCustomersDrive(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER'], 'Sync Google Drive Khách Hàng SX');
    var m = String((payload && payload.driveUrl) || '').match(/[-\w]{25,}/);
    if (!m) throw new Error('Link Google Sheet / Drive không hợp lệ!');
    var rawRows = [];
    try {
      var extSh = SpreadsheetApp.openById(m[0]).getSheets()[0];
      rawRows = extSh.getRange(1, 1, extSh.getLastRow(), Math.min(12, extSh.getLastColumn())).getDisplayValues();
    } catch (e) {
      var file = DriveApp.getFileById(m[0]);
      if (file.getMimeType().indexOf('csv') !== -1) rawRows = Utilities.parseCsv(file.getBlob().getDataAsString('UTF-8'));
      else throw new Error('Vui lòng dùng Link Google Sheet hoặc file CSV/Excel tải trực tiếp từ máy.');
    }
    var mapped = [];
    for (var i = 1; i < rawRows.length; i++) {
      var r = rawRows[i];
      mapped.push({ custCode: r[0], fullName: r[1], phone: r[2], email: r[3], interestProd: r[4], expectedValue: r[5], orderQty: r[6], kanbanStage: r[7], assignedStaff: r[8], note: r[9] });
    }
    upsertMfgCustomersBatch_(ss, mapped, payload.actorUser, payload.actorRole);
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function saveMfgWorkOrder(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR'], 'Lập / Cập nhật Lệnh Sản Xuất');
    var sh = ss.getSheetByName('LENH_SAN_XUAT');
    var code = String(payload.orderCode || ('LSX-00' + sh.getLastRow())).trim().toUpperCase();
    var prodCode = String(payload.prodCode || '').trim().toUpperCase();
    var qty = toNum_(payload.qty) || 1;

    // Tự động tính tổng chi phí NVL theo BOM
    var bomCostUnit = 0;
    var shBom = ss.getSheetByName('DINH_MUC_BOM');
    if (shBom && shBom.getLastRow() >= 2) {
      shBom.getRange(2, 1, shBom.getLastRow() - 1, 10).getValues().forEach(function(b) {
        if (String(b[1] || '').trim().toUpperCase() === prodCode) bomCostUnit += toNum_(b[8]);
      });
    }
    var totalBomCost = toNum_(payload.bomCost) || Math.round(bomCostUnit * qty);
    var overhead = toNum_(payload.overheadCost);
    var status = String(payload.status || 'CHO_SX').trim();
    var rowVals = [
      code, String(payload.orderDate || fmtIsoDate_(new Date())).trim(),
      String(payload.custCode || '').trim(), String(payload.custName || '').trim(),
      prodCode, String(payload.prodName || '').trim(), qty, String(payload.dueDate || '').trim(),
      String(payload.lineName || '').trim(), totalBomCost, overhead, status
    ];
    upsertMfgRowByCode_(sh, code, rowVals);
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_WORK_ORDER', code, rowVals[5] + ' x' + qty + ' (' + status + ')');
    var cfg = readMfgConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
      dispatchMfgNotification_(ss, 'WORK_ORDER',
        'Lệnh Sản Xuất ' + code + ' (' + status + ')',
        [
          { label: 'Mã LSX', value: code }, { label: 'Khách Hàng', value: rowVals[3] },
          { label: 'Thành Phẩm & SL', value: rowVals[5] + ' • SL: ' + qty },
          { label: 'Giá Thành Dự Toán', value: fmtVndServer_(totalBomCost + overhead) },
          { label: 'Hạn Giao & Chuyền', value: rowVals[7] + ' • ' + rowVals[8] }
        ], '', payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function bulkUpdateMfgList(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    var listType = String((payload && payload.listType) || '').toUpperCase();
    var items = (payload && payload.items) || [];
    if (listType === 'MATERIAL') {
      assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_ACCOUNTANT'], 'Cập nhật nhanh Kho NVL');
      var shM = ss.getSheetByName('KHO_NGUYEN_VAT_LIEU');
      var mVals = shM.getRange(2, 1, shM.getLastRow() - 1, 9).getValues();
      items.forEach(function(it) {
        for (var i = 0; i < mVals.length; i++) {
          if (String(mVals[i][0]).trim().toUpperCase() === String(it.matCode).trim().toUpperCase()) {
            shM.getRange(i + 2, 5).setValue(toNum_(it.stockQty));
            shM.getRange(i + 2, 7).setValue(toNum_(it.unitCost));
            break;
          }
        }
      });
    } else if (listType === 'ORDER') {
      assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR'], 'Cập nhật nhanh Lệnh Sản Xuất');
      var shO = ss.getSheetByName('LENH_SAN_XUAT');
      var oVals = shO.getRange(2, 1, shO.getLastRow() - 1, 12).getValues();
      items.forEach(function(it) {
        for (var i = 0; i < oVals.length; i++) {
          if (String(oVals[i][0]).trim().toUpperCase() === String(it.orderCode).trim().toUpperCase()) {
            shO.getRange(i + 2, 11).setValue(toNum_(it.overheadCost));
            shO.getRange(i + 2, 12).setValue(String(it.status || oVals[i][11]).trim());
            break;
          }
        }
      });
    }
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'BULK_UPDATE_' + listType, listType, 'Cập nhật ' + items.length + ' dòng');
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function uploadMfgDocument(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_ACCOUNTANT'], 'Upload Tài Liệu Kỹ Thuật');
  var folderName = 'GS-009 TAI LIEU SAN XUAT BOM';
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  var blob = Utilities.newBlob(Utilities.base64Decode(payload.base64Data), payload.mimeType || 'application/octet-stream', payload.fileName);
  var file = folder.createFile(blob);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  var ext = String(payload.fileName || '').split('.').pop().toUpperCase();
  return { success: true, fileName: payload.fileName, fileUrl: file.getUrl(), fileType: ext || 'DRIVE' };
}

function saveMfgSettings(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertMfgPermission_(ss, payload, ['MFG_ADMIN'], 'Lưu Cấu Hình Nhà Máy');
  var sh = ss.getSheetByName('CAU_HINH');
  var cfgMap = payload.config || {};
  var existing = {};
  if (sh.getLastRow() >= 2) {
    var keys = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < keys.length; i++) {
      var k = String(keys[i][0] || '').trim();
      existing[k] = true;
      if (cfgMap.hasOwnProperty(k)) sh.getRange(i + 2, 2).setValue(cfgMap[k]);
    }
  }
  Object.keys(cfgMap).forEach(function(k) { if (!existing[k]) sh.appendRow([k, cfgMap[k], 'Cấu hình GS-009']); });
  SpreadsheetApp.flush();
  return getManufacturingInitialData(payload && payload.tenantId);
}

function saveMfgUserAccount(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertMfgPermission_(ss, payload, ['MFG_ADMIN'], 'Quản Lý Tài Khoản');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  var uname = String(payload.username || '').trim();
  upsertMfgRowByCode_(sh, uname, [
    uname, String(payload.password || '123456').trim(), String(payload.fullName || '').trim(),
    String(payload.role || 'MFG_SUPERVISOR').trim(), String(payload.specialty || '').trim(),
    String(payload.email || '').trim(), String(payload.phone || '').trim(),
    payload.role === 'MFG_ADMIN' ? 'FULL_ACCESS' : 'ROLE_RESTRICTED', String(payload.status || 'HOAT_DONG').trim()
  ]);
  SpreadsheetApp.flush();
  return getManufacturingInitialData(payload && payload.tenantId);
}

function deleteMfgRecord(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertMfgPermission_(ss, payload, ['MFG_ADMIN'], 'Xóa dữ liệu hệ thống');
  var map = { 'MATERIAL': 'KHO_NGUYEN_VAT_LIEU', 'BOM': 'DINH_MUC_BOM', 'CUSTOMER': 'KHACH_HANG_DAT_HANG', 'ORDER': 'LENH_SAN_XUAT' };
  var sh = ss.getSheetByName(map[payload.recordType]);
  if (sh && sh.getLastRow() >= 2) {
    var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = codes.length - 1; i >= 0; i--) {
      if (String(codes[i][0] || '').trim().toUpperCase() === String(payload.recordId || '').trim().toUpperCase()) {
        sh.deleteRow(i + 2);
        break;
      }
    }
  }
  SpreadsheetApp.flush();
  return getManufacturingInitialData(payload && payload.tenantId);
}

function saveMfgQcRecord(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR'], 'Lập Phiếu Kiểm Định QC');
    var sh = ss.getSheetByName('KIEM_DINH_CHAT_LUONG_QC');
    var code = String(payload.qcCode || ('QC-00' + sh.getLastRow())).trim().toUpperCase();
    var passQ = toNum_(payload.passQty), failQ = toNum_(payload.failQty);
    var rv = [code, String(payload.inspectDate || fmtIsoDate_(new Date())), String(payload.stage || 'PQC_CHUYEN'),
      String(payload.orderCode || '').toUpperCase(), String(payload.prodName || ''), passQ, failQ,
      String(payload.action || 'NHAP_KHO'), String(payload.inspector || payload.actorUser || '')];
    upsertMfgRowByCode_(sh, code, rv);
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_QC', code, 'Đạt: ' + passQ + ' • Lỗi NG: ' + failQ);
    var cfg = readMfgConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && failQ > 0) {
      dispatchMfgNotification_(ss, 'QC_DEFECT_ALERT',
        'Cảnh Báo QC Phát Hiện ' + failQ + ' Sản Phẩm Lỗi (NG): ' + rv[4],
        [
          { label: 'Mã Phiếu QC', value: code }, { label: 'Mã LSX', value: rv[3] },
          { label: 'Công Đoạn', value: rv[2] }, { label: 'Đạt / Lỗi NG', value: passQ + ' Đạt / ' + failQ + ' Lỗi' },
          { label: 'Hướng Xử Lý', value: rv[7] }
        ], '', payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function saveMfgMachine(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_SUPERVISOR'], 'Cập nhật Máy Móc & OEE');
    var sh = ss.getSheetByName('MAY_MOC_BAO_TRI_OEE');
    var code = String(payload.machineCode || ('M-00' + sh.getLastRow())).trim().toUpperCase();
    var st = String(payload.status || 'DANG_CHAY').trim();
    var rv = [code, String(payload.machineName || ''), String(payload.lineName || ''),
      toNum_(payload.runHours), toNum_(payload.downtimeHours), toNum_(payload.oeePct),
      String(payload.nextMaintDate || ''), st];
    upsertMfgRowByCode_(sh, code, rv);
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_MACHINE', code, rv[1] + ' (' + st + ')');
    var cfg = readMfgConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (st === 'SU_CO' || st === 'BAO_TRI')) {
      dispatchMfgNotification_(ss, 'MACHINE_ALERT',
        'Cảnh Báo Thiết Bị ' + st + ': ' + rv[1] + ' (' + code + ')',
        [
          { label: 'Mã Máy', value: code }, { label: 'Tên Máy & Chuyền', value: rv[1] + ' (' + rv[2] + ')' },
          { label: 'OEE Hiện Tại', value: rv[5] + '%' }, { label: 'Trạng Thái', value: st }
        ], '', payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function issueMaterialsForWorkOrder(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertMfgPermission_(ss, payload, ['MFG_ADMIN', 'MFG_PLANNER', 'MFG_ACCOUNTANT'], 'Xuất Kho NVL Theo Lệnh SX');
    var orderCode = String(payload.orderCode || '').trim().toUpperCase();
    var shOrd = ss.getSheetByName('LENH_SAN_XUAT');
    var ordRows = shOrd.getRange(2, 1, Math.max(1, shOrd.getLastRow() - 1), 12).getValues();
    var ord = null;
    for (var i = 0; i < ordRows.length; i++) {
      if (String(ordRows[i][0] || '').trim().toUpperCase() === orderCode) { ord = ordRows[i]; break; }
    }
    if (!ord) throw new Error('Không tìm thấy Lệnh SX: ' + orderCode);
    var prodCode = String(ord[4] || '').trim().toUpperCase();
    var qty = toNum_(ord[6]) || 1;

    var shBom = ss.getSheetByName('DINH_MUC_BOM');
    var bomRows = shBom.getLastRow() >= 2 ? shBom.getRange(2, 1, shBom.getLastRow() - 1, 10).getValues() : [];
    var shMat = ss.getSheetByName('KHO_NGUYEN_VAT_LIEU');
    var matRows = shMat.getLastRow() >= 2 ? shMat.getRange(2, 1, shMat.getLastRow() - 1, 9).getValues() : [];
    var shMv = ss.getSheetByName('NHAP_XUAT_KHO_SX');

    var issuedCount = 0;
    bomRows.forEach(function(b) {
      if (String(b[1] || '').trim().toUpperCase() !== prodCode) return;
      var matCode = String(b[3] || '').trim().toUpperCase();
      var needQty = Math.round(toNum_(b[5]) * (1 + toNum_(b[6]) / 100) * qty * 100) / 100;
      for (var m = 0; m < matRows.length; m++) {
        if (String(matRows[m][0] || '').trim().toUpperCase() === matCode) {
          var newStock = Math.max(0, toNum_(matRows[m][4]) - needQty);
          shMat.getRange(m + 2, 5).setValue(newStock);
          shMv.appendRow(['XK-' + Date.now().toString().slice(-5), fmtIsoDate_(new Date()), 'XUAT_NVL_SX', orderCode, matCode, matRows[m][1], needQty, payload.actorUser || 'SYSTEM']);
          issuedCount++;
          break;
        }
      }
    });
    appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'ISSUE_MRP_STOCK', orderCode, 'Xuất kho ' + issuedCount + ' loại NVL theo BOM');
    SpreadsheetApp.flush();
    return getManufacturingInitialData(payload && payload.tenantId);
  } finally { lock.releaseLock(); }
}

function sendDailyMfgDigestEmail() {
  return sendDailyMfgDigestEmailNow({ tenantId: '', actorUser: 'DAILY_TRIGGER', actorRole: 'MFG_ADMIN' });
}

function sendDailyMfgDigestEmailNow(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  var data = getManufacturingInitialData(payload && payload.tenantId);
  var cfg = data.config || {};
  var activeOrd = (data.workOrders || []).filter(function(o) { return o.status !== 'HOAN_THANH'; });
  var lowMat = (data.materials || []).filter(function(m) { return m.stockQty <= m.minQty; });
  var totalNg = (data.qcRecords || []).reduce(function(s, q) { return s + (q.failQty || 0); }, 0);
  var res = dispatchMfgNotification_(ss, 'DAILY_MFG_DIGEST',
    'Báo Cáo Điều Hành Sản Xuất Hàng Ngày (' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy') + ')',
    [
      { label: 'Lệnh SX Đang Chạy', value: activeOrd.length + ' lệnh' },
      { label: 'NVL Dưới Tồn Tối Thiểu', value: lowMat.length + ' mã (' + (lowMat.map(function(x){return x.matCode;}).join(', ') || 'An toàn') + ')' },
      { label: 'Tổng SP Lỗi QC (NG)', value: totalNg + ' sản phẩm' },
      { label: 'Đơn Hàng CRM Đang Theo', value: (data.customers || []).length + ' khách hàng' }
    ], '', payload.actorUser || 'AUTO_TRIGGER', payload.actorRole || 'MFG_ADMIN');
  return res;
}

function installMfgDailyEmailTrigger(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertMfgPermission_(ss, payload, ['MFG_ADMIN'], 'Cài Đặt Lịch Gửi Email Tự Động');
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'sendDailyMfgDigestEmail') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendDailyMfgDigestEmail').timeBased().everyDays(1).atHour(8).create();
  appendMfgAuditLog_(ss, payload.actorUser, payload.actorRole, 'INSTALL_EMAIL_TRIGGER', 'DAILY_08AM', 'Kích hoạt gửi báo cáo sản xuất tự động 08:00 sáng hàng ngày');
  return { success: true, message: 'Đã kích hoạt lịch tự động gửi Email Báo Cáo Sản Xuất vào 08:00 sáng hàng ngày!' };
}
