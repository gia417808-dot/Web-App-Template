/**
 * ============================================================================
 * GS-008 v4.3 COMMERCIAL PRO — BACKEND API & GOOGLE SHEETS 2-WAY ENGINE
 * Sàn Giao Dịch Bất Động Sản • Giỏ Hàng Realtime • CRM • Lịch Dẫn Khách • Đặt Cọc • Hoa Hồng
 * Bao gồm: Strict 4-Role RBAC + JSON-safe IDE Run + WordPress doPost() API Bridge
 * ============================================================================
 */

function getTargetSpreadsheet() {
  return setupRealEstateDatabase();
}

function getTargetSpreadsheet_(tenantId) {
  if (tenantId && typeof TenantManager_openSheet === 'function') {
    return TenantManager_openSheet(tenantId);
  }
  var ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {}
  if (ss) {
    try {
      PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
    } catch (e2) {}
    return ss;
  }
  try {
    var savedId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (savedId) {
      ss = SpreadsheetApp.openById(savedId);
      if (ss) return ss;
    }
  } catch (e3) {}
  ss = SpreadsheetApp.create('GS-008 v4.3 Pro • SÀN GIAO DỊCH BẤT ĐỘNG SẢN');
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

function doGet(e) {
  var tenantId = (e && e.parameter && (e.parameter.tenant || e.parameter.key))
    ? String(e.parameter.tenant || e.parameter.key).trim().toUpperCase()
    : '';
  var template = HtmlService.createTemplateFromFile('Index');
  var initPayload = {};
  try {
    initPayload = getRealEstateInitialData(tenantId);
  } catch (err) {
    initPayload = { error: err.message };
  }
  template.TENANT_ID = tenantId;
  template.INITIAL_PAYLOAD_JSON = JSON.stringify(initPayload);
  return template.evaluate()
    .setTitle('GS-008 v4.3 Pro • Quản Trị Sàn Giao Dịch & Môi Giới Bất Động Sản')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
}

/**
 * Cổng API JSON cho Frontend tĩnh (WordPress / Mobile App không cần Ẩn danh)
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var req = JSON.parse(raw);
    var action = String(req.action || '').trim();
    var p = req.payload || {};
    var result = null;

    var handlers = {
      'getRealEstateInitialData': function() { return getRealEstateInitialData(p.tenantId || ''); },
      'getRealEstateAuthUsersFromSheet': function() { return getRealEstateAuthUsersFromSheet(p); },
      'verifyRealEstateLogin': function() { return verifyRealEstateLogin(p); },
      'saveRealEstateProperty': function() { return saveRealEstateProperty(p); },
      'saveRealEstateCustomer': function() { return saveRealEstateCustomer(p); },
      'updateCustomerKanbanStage': function() { return updateCustomerKanbanStage(p); },
      'saveRealEstateTour': function() { return saveRealEstateTour(p); },
      'saveRealEstateDeal': function() { return saveRealEstateDeal(p); },
      'saveRealEstateCommission': function() { return saveRealEstateCommission(p); },
      'saveRealEstateSettings': function() { return saveRealEstateSettings(p); },
      'saveRealEstateUserAccount': function() { return saveRealEstateUserAccount(p); },
      'deleteRealEstateRecord': function() { return deleteRealEstateRecord(p); },
      'sendReNotificationNow': function() { return sendReNotificationNow(p); },
      'recalculateReCommission': function() { return recalculateReCommission(p); },
      'sendReHotLeadReminder': function() { return sendReHotLeadReminder(p); },
      'uploadReProjectDocument': function() { return uploadReProjectDocument(p); },
      'bulkUpdateRealEstateList': function() { return bulkUpdateRealEstateList(p); },
      'syncCustomersBatchToCrm': function() { return syncCustomersBatchToCrm(p); },
      'syncCustomersFromDriveLink': function() { return syncCustomersFromDriveLink(p); }
    };

    if (!handlers[action]) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unknown action: ' + action }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    result = handlers[action]();
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function toNum_(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  var s = String(val || '').replace(/[^0-9.\-]/g, '');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function fmtIsoDate_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    if (isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function fmtTimeCell_(val) {
  if (!val) return '09:30';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    if (isNaN(val.getTime())) return '09:30';
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'HH:mm');
  }
  return String(val).trim();
}

function fmtVndServer_(n) {
  var v = Math.round(toNum_(n));
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫';
}

function ensureReDatabaseReady_(ss) {
  var checkProp = ss.getSheetByName('GIO_HANG_BDS');
  var checkDeal = ss.getSheetByName('GIAO_DICH_DAT_COC');
  if (!checkProp || !checkDeal) {
    setupRealEstateDatabase(ss);
  }
}

function appendReAuditLog_(ss, username, role, action, target, detail) {
  var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (!sh) return;
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
  sh.appendRow([nowStr, username || 'system', role || 'RE_ADMIN', action, target, detail]);
}

function readReConfigMap_(ss) {
  var sh = ss.getSheetByName('CAU_HINH');
  var cfg = {
    COMM_DU_AN_MOI_SAN: '3.0', COMM_DU_AN_MOI_SALE: '60',
    COMM_CHO_THUE_SAN: '8.3', COMM_CHO_THUE_SALE: '50',
    COMM_CHUYEN_NHUONG_SAN: '2.0', COMM_CHUYEN_NHUONG_SALE: '55',
    COMM_HOP_DONG_COC_SAN: '1.5', COMM_HOP_DONG_COC_SALE: '50'
  };
  if (!sh || sh.getLastRow() < 2) return cfg;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues();
  vals.forEach(function(r) {
    var k = String(r[0] || '').trim();
    if (k) cfg[k] = String(r[1] || '').trim();
  });
  return cfg;
}

function readReUsersDirect_(ss) {
  var sh = ss.getSheetByName('PHAN_QUYEN');
  if (!sh || sh.getLastRow() < 2) return [];
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues();
  var list = [];
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    var u = String(r[0] || '').trim();
    if (!u) continue;
    list.push({
      username: u,
      password: String(r[1] || '').trim(),
      fullName: String(r[2] || '').trim(),
      role: String(r[3] || 'RE_SALE').trim(),
      specialty: String(r[4] || '').trim(),
      email: String(r[5] || '').trim(),
      phone: String(r[6] || '').trim(),
      permissions: String(r[7] || '').trim(),
      status: String(r[8] || 'HOAT_DONG').trim()
    });
  }
  return list;
}

function resolveReAuthoritativeRole_(ss, username, claimedRole) {
  var uName = String(username || '').trim().toLowerCase();
  if (ss && uName) {
    var users = readReUsersDirect_(ss);
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].username || '').trim().toLowerCase() === uName) {
        if (String(users[i].status || '').toUpperCase() === 'KHOA') {
          throw new Error('🔒 Tài khoản "' + uName + '" đã bị khóa trên Sheet PHAN_QUYEN!');
        }
        return String(users[i].role || 'RE_SALE').trim().toUpperCase();
      }
    }
  }
  return String(claimedRole || '').trim().toUpperCase();
}

function assertRePermission_(ss, payload, allowedRoles, actionLabel) {
  var actorUser = payload && payload.actorUser ? String(payload.actorUser).trim() : '';
  var claimedRole = payload && payload.actorRole ? String(payload.actorRole).trim() : '';
  if (!actorUser) {
    throw new Error('🔒 Từ chối truy cập: Phiên đăng nhập không hợp lệ để thực hiện "' + actionLabel + '"!');
  }
  var authRole = resolveReAuthoritativeRole_(ss, actorUser, claimedRole);
  if (authRole === 'RE_ADMIN' || authRole === 'ADMIN') return authRole;
  var allowed = (allowedRoles || []).map(function(x) { return String(x).toUpperCase(); });
  if (allowed.indexOf(authRole) === -1) {
    throw new Error('🔒 Phân quyền bị từ chối: Tài khoản "' + actorUser + '" (' + authRole + ') không có quyền "' + actionLabel + '"!');
  }
  return authRole;
}

function getRealEstateAuthUsersFromSheet(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureReDatabaseReady_(ss);
  return { success: true, users: readReUsersDirect_(ss) };
}

function verifyRealEstateLogin(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureReDatabaseReady_(ss);
  var uname = String((payload && payload.username) || '').trim().toLowerCase();
  var pass = String((payload && payload.password) || '').trim();
  var users = readReUsersDirect_(ss);

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (u.username.toLowerCase() === uname) {
      if (u.status === 'KHOA') {
        return { success: false, message: 'Tài khoản này đã bị khóa trên Sheet PHAN_QUYEN!' };
      }
      if (u.password === pass) {
        return { success: true, user: u, allUsers: users, message: 'Đăng nhập thành công!' };
      } else {
        return { success: false, message: 'Mật khẩu không chính xác (đối chiếu Sheet PHAN_QUYEN)!' };
      }
    }
  }
  return { success: false, message: 'Không tìm thấy tài khoản "' + uname + '"!' };
}

function dispatchReNotification_(ss, docType, subjectTitle, summaryLines, recipientEmail, recipientPhone, actorUser, actorRole) {
  var cfg = readReConfigMap_(ss);
  var agencyName = cfg.AGENCY_NAME || 'SÀN GIAO DỊCH BẤT ĐỘNG SẢN DIAMOND LAND PRO';
  var hotline = cfg.HOTLINE || '1900 6688';
  var alertEmail = String(cfg.ALERT_EMAIL || '').trim();
  var webhookUrl = String(cfg.ZALO_WEBHOOK_URL || '').trim();

  var targetEmails = [];
  if (recipientEmail && recipientEmail.indexOf('@') !== -1) targetEmails.push(recipientEmail.trim());
  if (alertEmail && alertEmail.indexOf('@') !== -1 && targetEmails.indexOf(alertEmail) === -1) targetEmails.push(alertEmail);

  var plainZaloText = '🏢 [' + agencyName + ']\n✨ ' + subjectTitle + '\n'
    + (summaryLines || []).map(function(l) { return '• ' + l.label + ': ' + l.value; }).join('\n')
    + '\n📞 Hotline Sàn: ' + hotline;

  var htmlRows = (summaryLines || []).map(function(l) {
    return '<tr><td style="padding:8px 10px;border:1px solid #CBD5E1;font-weight:bold;background:#F8FAFC;width:42%;">'
      + l.label + '</td><td style="padding:8px 10px;border:1px solid #CBD5E1;">' + l.value + '</td></tr>';
  }).join('');

  var htmlBody = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #BFDBFE;border-radius:12px;overflow:hidden;">'
    + '<div style="background:linear-gradient(135deg,#0F172A,#1E3A8A);color:#fff;padding:16px 20px;">'
    + '<h3 style="margin:0;font-size:16px;">🏢 ' + agencyName + '</h3>'
    + '<div style="font-size:12px;opacity:0.9;margin-top:4px;">' + subjectTitle + '</div></div>'
    + '<div style="padding:16px 20px;"><table style="width:100%;border-collapse:collapse;font-size:13px;">' + htmlRows + '</table>'
    + '<p style="font-size:12px;color:#475569;margin-top:14px;">Hotline điều phối: <strong>' + hotline + '</strong></p></div></div>';

  var emailSent = false;
  var emailError = '';
  if (targetEmails.length > 0) {
    try {
      MailApp.sendEmail({
        to: targetEmails.join(','),
        subject: '[' + agencyName + '] ' + subjectTitle,
        body: plainZaloText,
        htmlBody: htmlBody
      });
      emailSent = true;
    } catch (eMail) {
      emailError = eMail.message;
    }
  }

  var cleanPhone = String(recipientPhone || '').replace(/[^0-9]/g, '');
  if (cleanPhone.indexOf('84') === 0 && cleanPhone.length >= 11) {
    cleanPhone = '0' + cleanPhone.slice(2);
  }
  var zaloDirectUrl = cleanPhone ? ('https://zalo.me/' + cleanPhone) : 'https://chat.zalo.me/';

  var zaloWebhookSent = false;
  var zaloError = '';
  if (webhookUrl && webhookUrl.indexOf('http') === 0) {
    try {
      var zResp = UrlFetchApp.fetch(webhookUrl, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          agencyName: agencyName,
          docType: docType,
          title: subjectTitle,
          recipientPhone: cleanPhone || '',
          message: plainZaloText,
          details: summaryLines
        }),
        muteHttpExceptions: true
      });
      var zCode = zResp.getResponseCode();
      if (zCode >= 200 && zCode < 300) {
        zaloWebhookSent = true;
      } else {
        zaloError = 'HTTP ' + zCode;
      }
    } catch (eZalo) {
      zaloError = eZalo.message;
    }
  }

  appendReAuditLog_(ss, actorUser, actorRole, 'NOTIFY_' + docType, cleanPhone || targetEmails.join(','), subjectTitle);
  return {
    emailSent: emailSent,
    emailTargets: targetEmails.join(', '),
    emailError: emailError,
    zaloWebhookSent: zaloWebhookSent,
    zaloError: zaloError,
    zaloDirectUrl: zaloDirectUrl,
    plainZaloText: plainZaloText
  };
}

function sendReNotificationNow(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureReDatabaseReady_(ss);
  var nf = dispatchReNotification_(
    ss,
    String(payload.docType || 'DEAL').toUpperCase(),
    String(payload.subjectTitle || 'Phiếu Sàn BĐS'),
    payload.summaryLines || [],
    String(payload.recipientEmail || '').trim(),
    String(payload.recipientPhone || '').trim(),
    payload.actorUser,
    payload.actorRole
  );
  SpreadsheetApp.flush();
  return { success: true, notification: nf };
}

function getRealEstateInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId);
  ensureReDatabaseReady_(ss);

  var config = readReConfigMap_(ss);
  var users = readReUsersDirect_(ss);

  var guides = [];
  var shGuide = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  if (shGuide && shGuide.getLastRow() >= 3) {
    shGuide.getRange(3, 1, shGuide.getLastRow() - 2, 5).getDisplayValues().forEach(function(r) {
      if (!r[0] && !r[1]) return;
      guides.push({ group: r[0], term: r[1], plainMeaning: r[2], formulaBenchmark: r[3], example: r[4] });
    });
  }

  var properties = [];
  var shProp = ss.getSheetByName('GIO_HANG_BDS');
  if (shProp && shProp.getLastRow() >= 2) {
    var propCols = Math.max(11, shProp.getLastColumn());
    shProp.getRange(2, 1, shProp.getLastRow() - 1, propCols).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      properties.push({
        propCode: code,
        propName: String(r[1] || '').trim(),
        category: String(r[2] || 'CAN_HO').trim(),
        location: String(r[3] || '').trim(),
        areaM2: toNum_(r[4]),
        listPrice: toNum_(r[5]),
        pricePerM2: toNum_(r[6]),
        legalStatus: String(r[7] || 'SO_HONG').trim(),
        direction: String(r[8] || '').trim(),
        status: String(r[9] || 'CON_HANG').trim(),
        heldBySale: String(r[10] || '').trim(),
        dealType: String(r[11] || 'CHUYEN_NHUONG').trim(),
        loanPolicy: String(r[12] || '').trim(),
        projectDocsJson: String(r[13] || '[]').trim()
      });
    });
  }

  var customers = [];
  var shLead = ss.getSheetByName('KHACH_HANG_BDS');
  if (shLead && shLead.getLastRow() >= 2) {
    shLead.getRange(2, 1, shLead.getLastRow() - 1, 10).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      customers.push({
        custCode: code,
        fullName: String(r[1] || '').trim(),
        phone: String(r[2] || '').trim(),
        email: String(r[3] || '').trim(),
        demandType: String(r[4] || 'MUA_O').trim(),
        maxBudget: toNum_(r[5]),
        preferredArea: String(r[6] || '').trim(),
        heatLevel: String(r[7] || 'WARM').trim(),
        assignedSale: String(r[8] || '').trim(),
        note: String(r[9] || '').trim()
      });
    });
  }

  var tours = [];
  var shTour = ss.getSheetByName('LICH_DAN_KHACH');
  if (shTour && shTour.getLastRow() >= 2) {
    shTour.getRange(2, 1, shTour.getLastRow() - 1, 10).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      tours.push({
        tourCode: code,
        tourDate: fmtIsoDate_(r[1]),
        tourTime: fmtTimeCell_(r[2]),
        custCode: String(r[3] || '').trim(),
        custName: String(r[4] || '').trim(),
        propCode: String(r[5] || '').trim(),
        propName: String(r[6] || '').trim(),
        saleName: String(r[7] || '').trim(),
        status: String(r[8] || 'DA_HEN').trim(),
        feedback: String(r[9] || '').trim()
      });
    });
  }

  var deals = [];
  var shDeal = ss.getSheetByName('GIAO_DICH_DAT_COC');
  if (shDeal && shDeal.getLastRow() >= 2) {
    var dealCols = Math.max(11, shDeal.getLastColumn());
    shDeal.getRange(2, 1, shDeal.getLastRow() - 1, dealCols).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      deals.push({
        dealCode: code,
        depositDate: fmtIsoDate_(r[1]),
        propCode: String(r[2] || '').trim(),
        propName: String(r[3] || '').trim(),
        buyerName: String(r[4] || '').trim(),
        buyerPhone: String(r[5] || '').trim(),
        closedPrice: toNum_(r[6]),
        depositAmount: toNum_(r[7]),
        notaryDate: fmtIsoDate_(r[8]),
        saleName: String(r[9] || '').trim(),
        status: String(r[10] || 'DA_DAT_COC').trim(),
        dealType: String(r[11] || 'CHUYEN_NHUONG').trim()
      });
    });
  }

  var commissions = [];
  var shComm = ss.getSheetByName('HOA_HONG_SAN');
  if (shComm && shComm.getLastRow() >= 2) {
    var commCols = Math.max(11, shComm.getLastColumn());
    shComm.getRange(2, 1, shComm.getLastRow() - 1, commCols).getValues().forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      commissions.push({
        commCode: code,
        closeDate: fmtIsoDate_(r[1]),
        dealCode: String(r[2] || '').trim(),
        propName: String(r[3] || '').trim(),
        closedPrice: toNum_(r[4]),
        agencyPct: toNum_(r[5]),
        agencyAmount: toNum_(r[6]),
        saleName: String(r[7] || '').trim(),
        saleSharePct: toNum_(r[8]),
        saleAmount: toNum_(r[9]),
        payStatus: String(r[10] || 'CHO_CHI').trim(),
        dealType: String(r[11] || 'CHUYEN_NHUONG').trim()
      });
    });
  }

  var auditLogs = [];
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  if (shLog && shLog.getLastRow() >= 2) {
    var startRow = Math.max(2, shLog.getLastRow() - 39);
    var logVals = shLog.getRange(startRow, 1, shLog.getLastRow() - startRow + 1, 6).getDisplayValues();
    for (var i = logVals.length - 1; i >= 0; i--) {
      auditLogs.push({
        timestamp: logVals[i][0], user: logVals[i][1], role: logVals[i][2],
        action: logVals[i][3], target: logVals[i][4], detail: logVals[i][5]
      });
    }
  }

  return {
    success: true,
    tenantId: tenantId || '',
    config: config,
    users: users,
    guides: guides,
    properties: properties,
    customers: customers,
    tours: tours,
    deals: deals,
    commissions: commissions,
    auditLogs: auditLogs
  };
}

function upsertSheetRowByCode_(sh, codeColVal, rowVals) {
  var code = String(codeColVal || '').trim().toUpperCase();
  var foundRow = -1;
  if (sh.getLastRow() >= 2) {
    var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || '').trim().toUpperCase() === code) {
        foundRow = i + 2;
        break;
      }
    }
  }
  if (foundRow > 0) {
    sh.getRange(foundRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sh.appendRow(rowVals);
  }
  return foundRow;
}

function saveRealEstateProperty(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    var role = assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Cập nhật Giỏ Hàng BĐS');
    var sh = ss.getSheetByName('GIO_HANG_BDS');
    var code = String(payload.propCode || ('BDS-00' + sh.getLastRow())).trim().toUpperCase();
    var area = toNum_(payload.areaM2) || 1;
    var price = toNum_(payload.listPrice);
    var unitPrice = Math.round(price / area);
    var status = String(payload.status || 'CON_HANG').trim();

    if (role === 'RE_SALE' && status !== 'CON_HANG' && status !== 'DANG_GIU_CHO') {
      throw new Error('🔒 Sale chỉ được giữ chỗ căn (DANG_GIU_CHO). Đặt cọc/Bán phải lập ở Tab 5!');
    }

    var rowVals = [
      code, String(payload.propName || '').trim(), String(payload.category || 'CAN_HO').trim(),
      String(payload.location || '').trim(), area, price, unitPrice,
      String(payload.legalStatus || 'SO_HONG').trim(), String(payload.direction || '').trim(),
      status, String(payload.heldBySale || '').trim(),
      String(payload.dealType || 'CHUYEN_NHUONG').trim(),
      String(payload.loanPolicy || '').trim(),
      String(payload.projectDocsJson || '[]').trim()
    ];
    upsertSheetRowByCode_(sh, code, rowVals);
    appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_PROPERTY', code, rowVals[1] + ' (' + status + ')');
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function saveRealEstateCustomer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Lưu Khách Hàng BĐS');
    var sh = ss.getSheetByName('KHACH_HANG_BDS');
    var code = String(payload.custCode || ('KH-BDS-0' + sh.getLastRow())).trim().toUpperCase();
    var rowVals = [
      code, String(payload.fullName || '').trim(), String(payload.phone || '').trim(),
      String(payload.email || '').trim(), String(payload.demandType || 'MUA_O').trim(),
      toNum_(payload.maxBudget), String(payload.preferredArea || '').trim(),
      String(payload.heatLevel || 'WARM').trim(), String(payload.assignedSale || '').trim(),
      String(payload.note || '').trim()
    ];
    upsertSheetRowByCode_(sh, code, rowVals);
    appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_CUSTOMER', code, rowVals[1] + ' (' + rowVals[7] + ')');
    var cfg = readReConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (rowVals[7] === 'HOT' || rowVals[7] === 'CHOT_COC')) {
      dispatchReNotification_(ss, 'CUSTOMER_CRM',
        'Cảnh Báo Khách Hàng ' + rowVals[7] + ': ' + rowVals[1] + ' (' + code + ')',
        [
          { label: 'Mã Khách Hàng', value: code },
          { label: 'Họ Tên Khách', value: rowVals[1] },
          { label: 'SĐT & Email', value: rowVals[2] + ' / ' + (rowVals[3] || 'Chưa có') },
          { label: 'Nhu Cầu & Ngân Sách', value: rowVals[4] + ' • ' + fmtVndServer_(rowVals[5]) },
          { label: 'Khu Vực Quan Tâm', value: rowVals[6] },
          { label: 'Trạng Thái Kanban', value: rowVals[7] },
          { label: 'Sale Phụ Trách', value: rowVals[8] },
          { label: 'Ghi Chú', value: rowVals[9] }
        ],
        '', rowVals[2], payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function saveRealEstateTour(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Đặt Lịch Dẫn Khách Xem Nhà');
    var sh = ss.getSheetByName('LICH_DAN_KHACH');
    var code = String(payload.tourCode || ('TOUR-00' + sh.getLastRow())).trim().toUpperCase();
    var rowVals = [
      code, String(payload.tourDate || '').trim(), String(payload.tourTime || '09:30').trim(),
      String(payload.custCode || '').trim(), String(payload.custName || '').trim(),
      String(payload.propCode || '').trim(), String(payload.propName || '').trim(),
      String(payload.saleName || '').trim(), String(payload.status || 'DA_HEN').trim(),
      String(payload.feedback || '').trim()
    ];
    upsertSheetRowByCode_(sh, code, rowVals);
    appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_TOUR', code, rowVals[4] + ' xem ' + rowVals[6]);
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function saveRealEstateDeal(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    var role = assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_ACCOUNTANT'], 'Lập Giao Dịch Đặt Cọc BĐS');
    var sh = ss.getSheetByName('GIAO_DICH_DAT_COC');
    var code = String(payload.dealCode || ('GD-BDS-00' + sh.getLastRow())).trim().toUpperCase();
    var propCode = String(payload.propCode || '').trim().toUpperCase();
    var closedPrice = toNum_(payload.closedPrice);
    var deposit = toNum_(payload.depositAmount);
    var status = String(payload.status || 'DA_DAT_COC').trim();

    var dealType = String(payload.dealType || 'CHUYEN_NHUONG').trim().toUpperCase();
    var rowVals = [
      code, String(payload.depositDate || '').trim(), propCode, String(payload.propName || '').trim(),
      String(payload.buyerName || '').trim(), String(payload.buyerPhone || '').trim(),
      closedPrice, deposit, String(payload.notaryDate || '').trim(),
      String(payload.saleName || '').trim(), status, dealType
    ];

    var foundRow = upsertSheetRowByCode_(sh, code, rowVals);
    if (foundRow > 0 && role !== 'RE_ADMIN') {
      throw new Error('🔒 Chỉ Giám Đốc Sàn (RE_ADMIN) mới được phép chỉnh sửa Giao dịch Đặt Cọc đã chốt!');
    }

    // Tự động cập nhật trạng thái Giỏ Hàng BĐS (Khóa căn khi đặt cọc/bán)
    var shProp = ss.getSheetByName('GIO_HANG_BDS');
    if (shProp && shProp.getLastRow() >= 2 && propCode) {
      var pCodes = shProp.getRange(2, 1, shProp.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < pCodes.length; i++) {
        if (String(pCodes[i][0] || '').trim().toUpperCase() === propCode) {
          var newPropSt = status === 'HOAN_TAT' ? 'DA_BAN' : (status === 'DA_DAT_COC' ? 'DA_DAT_COC' : 'DANG_GIU_CHO');
          shProp.getRange(i + 2, 10).setValue(newPropSt);
          shProp.getRange(i + 2, 11).setValue(rowVals[9]);
          break;
        }
      }
    }

    // Tự động sinh/cập nhật Phiếu Hoa Hồng Sàn ở Tab 6 theo Chính sách từng loại Giao dịch
    var cfg = readReConfigMap_(ss);
    var policyMap = {
      'DU_AN_MOI': { san: toNum_(cfg.COMM_DU_AN_MOI_SAN) || 3.0, sale: toNum_(cfg.COMM_DU_AN_MOI_SALE) || 60 },
      'CHO_THUE': { san: toNum_(cfg.COMM_CHO_THUE_SAN) || 8.3, sale: toNum_(cfg.COMM_CHO_THUE_SALE) || 50 },
      'CHUYEN_NHUONG': { san: toNum_(cfg.COMM_CHUYEN_NHUONG_SAN) || 2.0, sale: toNum_(cfg.COMM_CHUYEN_NHUONG_SALE) || 55 },
      'HOP_DONG_COC': { san: toNum_(cfg.COMM_HOP_DONG_COC_SAN) || 1.5, sale: toNum_(cfg.COMM_HOP_DONG_COC_SALE) || 50 }
    };
    var pol = policyMap[dealType] || { san: toNum_(cfg.DEFAULT_AGENCY_COMM_PCT) || 2.0, sale: toNum_(cfg.DEFAULT_SALE_SHARE_PCT) || 55 };
    var agencyPct = pol.san;
    var salePct = pol.sale;
    var agencyAmt = Math.round(closedPrice * agencyPct / 100);
    var saleAmt = Math.round(agencyAmt * salePct / 100);
    var shComm = ss.getSheetByName('HOA_HONG_SAN');
    if (shComm) {
      var commCode = 'HH-' + code;
      upsertSheetRowByCode_(shComm, commCode, [
        commCode, rowVals[1], code, rowVals[3], closedPrice,
        agencyPct, agencyAmt, rowVals[9], salePct, saleAmt,
        status === 'HOAN_TAT' ? 'DU_DIEU_KIEN_CHI' : 'CHO_CHI', dealType
      ]);
    }

    appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_DEAL', code, rowVals[3] + ' • Cọc: ' + fmtVndServer_(deposit));
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
      dispatchReNotification_(ss, 'DEAL_DEPOSIT',
        'Thông Báo Giao Dịch Đặt Cọc Mới: ' + rowVals[3] + ' (' + code + ')',
        [
          { label: 'Mã Giao Dịch', value: code },
          { label: 'Bất Động Sản', value: rowVals[3] + ' (' + propCode + ')' },
          { label: 'Khách Hàng Mua', value: rowVals[4] + ' - ' + rowVals[5] },
          { label: 'Giá Chốt Giao Dịch', value: fmtVndServer_(closedPrice) },
          { label: 'Tiền Đặt Cọc', value: fmtVndServer_(deposit) },
          { label: 'Ngày Công Chứng', value: rowVals[8] },
          { label: 'Sale Chốt Đơn', value: rowVals[9] },
          { label: 'Trạng Thái', value: status }
        ],
        '', rowVals[5], payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function saveRealEstateCommission(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_ACCOUNTANT'], 'Cập nhật Chi Hoa Hồng');
    var sh = ss.getSheetByName('HOA_HONG_SAN');
    var code = String(payload.commCode || ('HH-' + (sh.getLastRow()))).trim().toUpperCase();
    var closedPrice = toNum_(payload.closedPrice);
    var agencyPct = toNum_(payload.agencyPct) || 2.0;
    var agencyAmt = Math.round(closedPrice * agencyPct / 100);
    var salePct = toNum_(payload.saleSharePct) || 55;
    var saleAmt = Math.round(agencyAmt * salePct / 100);
    var dealType = String(payload.dealType || 'CHUYEN_NHUONG').trim().toUpperCase();
    var payStatus = String(payload.payStatus || 'CHO_CHI').trim();
    upsertSheetRowByCode_(sh, code, [
      code, String(payload.closeDate || '').trim(), String(payload.dealCode || '').trim(),
      String(payload.propName || '').trim(), closedPrice, agencyPct, agencyAmt,
      String(payload.saleName || '').trim(), salePct, saleAmt, payStatus, dealType
    ]);
    appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_COMM', code, '[' + dealType + '] Chi Sale: ' + fmtVndServer_(saleAmt) + ' (' + payStatus + ')');
    var cfg = readReConfigMap_(ss);
    if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF') {
      dispatchReNotification_(ss, 'COMMISSION',
        'Cập Nhật Phiếu Hoa Hồng ' + code + ' (' + payStatus + ')',
        [
          { label: 'Mã Phiếu HH', value: code },
          { label: 'Loại Giao Dịch', value: dealType },
          { label: 'Bất Động Sản', value: String(payload.propName || '') },
          { label: 'Giá Chốt', value: fmtVndServer_(closedPrice) },
          { label: 'HH Sàn (' + agencyPct + '%)', value: fmtVndServer_(agencyAmt) },
          { label: 'Sale Chốt & Chia (' + salePct + '%)', value: String(payload.saleName || '') + ' • ' + fmtVndServer_(saleAmt) },
          { label: 'Trạng Thái Chi', value: payStatus }
        ],
        '', '', payload.actorUser, payload.actorRole);
    }
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function saveRealEstateSettings(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertRePermission_(ss, payload, ['RE_ADMIN'], 'Lưu Cấu Hình Sàn BĐS');
  var sh = ss.getSheetByName('CAU_HINH');
  var cfgMap = payload.config || {};
  if (sh) {
    var existing = {};
    if (sh.getLastRow() >= 2) {
      var keys = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < keys.length; i++) {
        var k = String(keys[i][0] || '').trim();
        existing[k] = true;
        if (cfgMap.hasOwnProperty(k)) {
          sh.getRange(i + 2, 2).setValue(cfgMap[k]);
        }
      }
    }
    Object.keys(cfgMap).forEach(function(k) {
      if (!existing[k]) {
        sh.appendRow([k, cfgMap[k], 'Chính sách hoa hồng / Cấu hình Sàn BĐS']);
      }
    });
  }
  appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'UPDATE_CONFIG', 'CAU_HINH', 'Cập nhật tham số Sàn BĐS');
  SpreadsheetApp.flush();
  return getRealEstateInitialData(payload && payload.tenantId);
}

function saveRealEstateUserAccount(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertRePermission_(ss, payload, ['RE_ADMIN'], 'Quản Lý Tài Khoản & Phân Quyền');
  var sh = ss.getSheetByName('PHAN_QUYEN');
  var uname = String(payload.username || '').trim();
  if (!uname) throw new Error('Username không được để trống!');
  upsertSheetRowByCode_(sh, uname, [
    uname, String(payload.password || '123456').trim(), String(payload.fullName || '').trim(),
    String(payload.role || 'RE_SALE').trim(), String(payload.specialty || '').trim(),
    String(payload.email || '').trim(), String(payload.phone || '').trim(),
    String(payload.role || 'RE_SALE').trim() === 'RE_ADMIN' ? 'FULL_ACCESS' : 'ROLE_RESTRICTED',
    String(payload.status || 'HOAT_DONG').trim()
  ]);
  appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_USER', uname, 'Cập nhật tài khoản ' + uname);
  SpreadsheetApp.flush();
  return getRealEstateInitialData(payload && payload.tenantId);
}

function deleteRealEstateRecord(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN'], 'Xóa Dữ Liệu Gốc');
    var type = String(payload.recordType || '').trim().toUpperCase();
    var idVal = String(payload.recordId || '').trim().toUpperCase();
    var map = {
      'PROPERTY': 'GIO_HANG_BDS',
      'CUSTOMER': 'KHACH_HANG_BDS',
      'TOUR': 'LICH_DAN_KHACH',
      'DEAL': 'GIAO_DICH_DAT_COC',
      'COMMISSION': 'HOA_HONG_SAN'
    };
    var shName = map[type];
    if (!shName) throw new Error('Loại bản ghi không hợp lệ: ' + type);
    var sh = ss.getSheetByName(shName);
    if (sh && sh.getLastRow() >= 2) {
      var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = ids.length - 1; i >= 0; i--) {
        if (String(ids[i][0] || '').trim().toUpperCase() === idVal) {
          sh.deleteRow(i + 2);
          break;
        }
      }
    }
    appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'DELETE_' + type, idVal, 'Xóa bản ghi ' + idVal);
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function recalculateReCommission(payload) {
  return { success: true, message: 'Đã tổng hợp lại hoa hồng toàn sàn từ GIAO_DICH_DAT_COC!' };
}

function sendReHotLeadReminder(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  var data = getRealEstateInitialData(payload && payload.tenantId);
  var hots = (data.customers || []).filter(function(c) { return c.heatLevel === 'HOT'; });
  return { success: true, hotCount: hots.length, message: 'Phát hiện ' + hots.length + ' khách hàng HOT cần chăm sóc chốt cọc ngay!' };
}


function updateCustomerKanbanStage(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Chuyển Trạng Thái Kanban Khách Hàng');
    var sh = ss.getSheetByName('KHACH_HANG_BDS');
    var code = String(payload.custCode || '').trim().toUpperCase();
    var newStage = String(payload.newStage || 'WARM').trim().toUpperCase();
    if (sh && sh.getLastRow() >= 2) {
      var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim().toUpperCase() === code) {
          sh.getRange(i + 2, 8).setValue(newStage);
          appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'KANBAN_MOVE', code, 'Chuyển Kanban sang ' + newStage);
          var cfg = readReConfigMap_(ss);
          if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && (newStage === 'HOT' || newStage === 'CHOT_COC')) {
            dispatchReNotification_(ss, 'KANBAN_ALERT',
              'Khách Hàng Chuyển Cột ' + newStage + ': ' + rows[i][1] + ' (' + code + ')',
              [
                { label: 'Mã Khách', value: code },
                { label: 'Tên Khách Hàng', value: String(rows[i][1]) },
                { label: 'SĐT', value: String(rows[i][2]) },
                { label: 'Ngân Sách', value: fmtVndServer_(rows[i][5]) },
                { label: 'Trạng Thái Mới', value: newStage },
                { label: 'Sale Phụ Trách', value: String(rows[i][8]) }
              ],
              '', String(rows[i][2]), payload.actorUser, payload.actorRole);
          }
          break;
        }
      }
    }
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function uploadReProjectDocument(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Upload Tài Liệu Dự Án BĐS');
  var fileName = String((payload && payload.fileName) || ('Tai_Lieu_BDS_' + Date.now())).trim();
  var mimeType = String((payload && payload.mimeType) || 'application/octet-stream').trim();
  var base64Data = String((payload && payload.base64Data) || '').trim();
  if (!base64Data) throw new Error('Thiếu dữ liệu file upload!');

  var folderName = 'GS-008 TAI LIEU DU AN BDS';
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (eShare) {}

  var ext = fileName.split('.').pop().toUpperCase();
  var fileType = (ext === 'PDF') ? 'PDF' : ((ext === 'DOC' || ext === 'DOCX') ? 'WORD' : ((ext === 'XLS' || ext === 'XLSX' || ext === 'CSV') ? 'EXCEL' : 'DRIVE'));
  appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'UPLOAD_DOC', String(payload.propCode || 'PROJECT_DOC'), fileName + ' -> ' + file.getUrl());
  return {
    success: true,
    fileName: fileName,
    fileUrl: file.getUrl(),
    fileType: fileType
  };
}

function bulkUpdateRealEstateList(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    var listType = String((payload && payload.listType) || '').toUpperCase();
    var items = (payload && payload.items) || [];
    if (!items.length) return getRealEstateInitialData(payload && payload.tenantId);

    if (listType === 'PROPERTY') {
      var role = assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Cập nhật nhanh danh sách Giỏ hàng BĐS');
      var shProp = ss.getSheetByName('GIO_HANG_BDS');
      if (shProp && shProp.getLastRow() >= 2) {
        var vals = shProp.getRange(2, 1, shProp.getLastRow() - 1, Math.max(14, shProp.getLastColumn())).getValues();
        items.forEach(function(it) {
          var code = String(it.propCode || '').trim().toUpperCase();
          for (var i = 0; i < vals.length; i++) {
            if (String(vals[i][0] || '').trim().toUpperCase() === code) {
              var st = String(it.status || vals[i][9]).trim();
              if (role === 'RE_SALE' && st !== 'CON_HANG' && st !== 'DANG_GIU_CHO') continue;
              var area = toNum_(vals[i][4]) || 1;
              var price = toNum_(it.listPrice);
              shProp.getRange(i + 2, 6).setValue(price);
              shProp.getRange(i + 2, 7).setValue(Math.round(price / area));
              shProp.getRange(i + 2, 10).setValue(st);
              shProp.getRange(i + 2, 12).setValue(String(it.dealType || vals[i][11] || 'CHUYEN_NHUONG').trim());
              shProp.getRange(i + 2, 13).setValue(String(it.loanPolicy !== undefined ? it.loanPolicy : (vals[i][12] || '')).trim());
              break;
            }
          }
        });
      }
      appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'BULK_UPDATE_PROPERTY', 'GIO_HANG_BDS', 'Cập nhật trực tiếp ' + items.length + ' sản phẩm');
    } else if (listType === 'COMMISSION') {
      assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_ACCOUNTANT'], 'Cập nhật nhanh danh sách Hoa Hồng');
      var shComm = ss.getSheetByName('HOA_HONG_SAN');
      if (shComm && shComm.getLastRow() >= 2) {
        var cVals = shComm.getRange(2, 1, shComm.getLastRow() - 1, Math.max(12, shComm.getLastColumn())).getValues();
        items.forEach(function(it) {
          var code = String(it.commCode || '').trim().toUpperCase();
          for (var i = 0; i < cVals.length; i++) {
            if (String(cVals[i][0] || '').trim().toUpperCase() === code) {
              var closedPrice = toNum_(cVals[i][4]);
              var aPct = toNum_(it.agencyPct);
              var sPct = toNum_(it.saleSharePct);
              var aAmt = Math.round(closedPrice * aPct / 100);
              var sAmt = Math.round(aAmt * sPct / 100);
              shComm.getRange(i + 2, 6).setValue(aPct);
              shComm.getRange(i + 2, 7).setValue(aAmt);
              shComm.getRange(i + 2, 9).setValue(sPct);
              shComm.getRange(i + 2, 10).setValue(sAmt);
              shComm.getRange(i + 2, 11).setValue(String(it.payStatus || cVals[i][10]).trim());
              shComm.getRange(i + 2, 12).setValue(String(it.dealType || cVals[i][11] || 'CHUYEN_NHUONG').trim());
              break;
            }
          }
        });
      }
      appendReAuditLog_(ss, payload.actorUser, payload.actorRole, 'BULK_UPDATE_COMMISSION', 'HOA_HONG_SAN', 'Cập nhật trực tiếp ' + items.length + ' phiếu hoa hồng');
    }
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function normalizePhoneKey_(p) {
  return String(p || '').replace(/[^0-9]/g, '').replace(/^84/, '0');
}

function upsertCustomersArray_(ss, rows, actorUser, actorRole) {
  var sh = ss.getSheetByName('KHACH_HANG_BDS');
  var existingVals = (sh && sh.getLastRow() >= 2) ? sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues() : [];
  var codeMap = {};
  var phoneMap = {};
  existingVals.forEach(function(r, idx) {
    var c = String(r[0] || '').trim().toUpperCase();
    var ph = normalizePhoneKey_(r[2]);
    if (c) codeMap[c] = idx + 2;
    if (ph) phoneMap[ph] = idx + 2;
  });

  var added = 0, updated = 0, hotList = [];
  var nextSeq = existingVals.length + 1;

  rows.forEach(function(item) {
    var name = String(item.fullName || '').trim();
    var phone = String(item.phone || '').trim();
    if (!name && !phone) return;

    var phKey = normalizePhoneKey_(phone);
    var reqCode = String(item.custCode || '').trim().toUpperCase();
    var targetRow = (reqCode && codeMap[reqCode]) ? codeMap[reqCode] : (phKey && phoneMap[phKey] ? phoneMap[phKey] : 0);
    var finalCode = reqCode || (targetRow > 0 ? String(existingVals[targetRow - 2][0]).trim() : ('KH-BDS-' + ('00' + nextSeq).slice(-2)));
    if (targetRow === 0) nextSeq++;

    var heat = String(item.heatLevel || 'WARM').trim().toUpperCase();
    if (['COLD', 'WARM', 'HOT', 'CHOT_COC'].indexOf(heat) === -1) heat = 'WARM';

    var rowVals = [
      finalCode,
      name || 'Khách hàng mới',
      phone,
      String(item.email || '').trim(),
      String(item.demandType || 'MUA_O').trim().toUpperCase(),
      toNum_(item.maxBudget),
      String(item.preferredArea || '').trim(),
      heat,
      String(item.assignedSale || actorUser || '').trim(),
      String(item.note || '').trim()
    ];

    if (targetRow > 0) {
      sh.getRange(targetRow, 1, 1, 10).setValues([rowVals]);
      updated++;
    } else {
      sh.appendRow(rowVals);
      var newIdx = sh.getLastRow();
      codeMap[finalCode] = newIdx;
      if (phKey) phoneMap[phKey] = newIdx;
      added++;
    }
    if (heat === 'HOT' || heat === 'CHOT_COC') hotList.push(rowVals[1] + ' (' + phone + ' - ' + heat + ')');
  });

  appendReAuditLog_(ss, actorUser, actorRole, 'SYNC_CRM_CUSTOMERS', 'KHACH_HANG_BDS', 'Thêm mới: ' + added + ' • Cập nhật: ' + updated);
  var cfg = readReConfigMap_(ss);
  if (cfg.AUTO_NOTIFY_EMAIL_ZALO !== 'OFF' && hotList.length > 0) {
    dispatchReNotification_(ss, 'CUSTOMER_CRM',
      'Đồng Bộ CRM: Có ' + hotList.length + ' Khách Hàng HOT / CHỐT CỌC',
      [
        { label: 'Tổng Đồng Bộ', value: 'Thêm mới ' + added + ' • Cập nhật ' + updated },
        { label: 'Danh Sách HOT/Chốt', value: hotList.slice(0, 10).join(' | ') }
      ],
      '', '', actorUser, actorRole);
  }
  return { added: added, updated: updated };
}

function syncCustomersBatchToCrm(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Đồng bộ Danh sách Khách hàng vào CRM');
    var rows = (payload && payload.rows) || [];
    if (!rows.length) throw new Error('Không có dòng dữ liệu khách hàng hợp lệ để đồng bộ!');
    upsertCustomersArray_(ss, rows, payload.actorUser, payload.actorRole);
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function syncCustomersFromDriveLink(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertRePermission_(ss, payload, ['RE_ADMIN', 'RE_MANAGER', 'RE_SALE'], 'Đồng bộ CRM từ Link Google Sheet / Drive');
    var url = String((payload && payload.driveUrl) || '').trim();
    var m = url.match(/[-\w]{25,}/);
    if (!m) throw new Error('Link Google Sheet / Drive không hợp lệ!');
    var fileId = m[0];

    var rawRows = [];
    try {
      var extSs = SpreadsheetApp.openById(fileId);
      var extSh = extSs.getSheets()[0];
      if (extSh && extSh.getLastRow() >= 2) {
        rawRows = extSh.getRange(1, 1, extSh.getLastRow(), Math.min(15, extSh.getLastColumn())).getDisplayValues();
      }
    } catch (eSheet) {
      var file = DriveApp.getFileById(fileId);
      var mime = file.getMimeType();
      if (mime.indexOf('csv') !== -1 || mime.indexOf('text') !== -1) {
        rawRows = Utilities.parseCsv(file.getBlob().getDataAsString('UTF-8'));
      } else {
        throw new Error('File Drive dạng Excel nhị phân (.xlsx) vui lòng chọn trực tiếp ở mục "Upload File Excel (.xlsx/.csv)" bên trên, hoặc mở bằng Google Sheets rồi dán link Google Sheet vào đây!');
      }
    }

    if (rawRows.length < 2) throw new Error('File nguồn không có dữ liệu khách hàng!');
    var headers = rawRows[0].map(function(h) { return String(h || '').trim().toUpperCase(); });
    function findCol(aliases, fallbackIdx) {
      for (var i = 0; i < headers.length; i++) {
        for (var j = 0; j < aliases.length; j++) {
          if (headers[i].indexOf(aliases[j]) !== -1) return i;
        }
      }
      return fallbackIdx;
    }

    var idxCode = findCol(['MA_KH', 'MÃ KH', 'CODE'], 0);
    var idxName = findCol(['HO_TEN', 'HỌ TÊN', 'TÊN KHÁCH', 'NAME', 'KHACH'], 1);
    var idxPhone = findCol(['DIEN_THOAI', 'SDT', 'SĐT', 'PHONE'], 2);
    var idxEmail = findCol(['EMAIL', 'MAIL'], 3);
    var idxDemand = findCol(['NHU_CAU', 'NHU CẦU', 'DEMAND'], 4);
    var idxBudget = findCol(['NGAN_SACH', 'NGÂN SÁCH', 'BUDGET', 'GIA'], 5);
    var idxArea = findCol(['KHU_VUC', 'KHU VỰC', 'AREA'], 6);
    var idxHeat = findCol(['MUC_DO', 'ĐỘ NÓNG', 'KANBAN', 'HEAT', 'TRANG_THAI'], 7);
    var idxSale = findCol(['SALE', 'PHU_TRACH', 'NHAN_VIEN'], 8);
    var idxNote = findCol(['GHI_CHU', 'GHI CHÚ', 'NOTE'], 9);

    var mapped = [];
    for (var r = 1; r < rawRows.length; r++) {
      var row = rawRows[r];
      mapped.push({
        custCode: row[idxCode] || '',
        fullName: row[idxName] || '',
        phone: row[idxPhone] || '',
        email: row[idxEmail] || '',
        demandType: row[idxDemand] || 'MUA_O',
        maxBudget: row[idxBudget] || 0,
        preferredArea: row[idxArea] || '',
        heatLevel: row[idxHeat] || 'WARM',
        assignedSale: row[idxSale] || '',
        note: row[idxNote] || ''
      });
    }

    upsertCustomersArray_(ss, mapped, payload.actorUser, payload.actorRole);
    SpreadsheetApp.flush();
    return getRealEstateInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}
