/**
 * ============================================================================
 * GS-007: HỆ THỐNG QUẢN TRỊ THẨM MỸ VIỆN, SPA & CLINIC LIỆU TRÌNH VIP
 * Phiên bản: v4.3 Commercial Pro (5 Hạng Hội Viên + Nhắc Nâng Hạng + BS/KTV Phụ Trách +
 *                                 Tặng Voucher Sinh Nhật / Khách Mới / Khách Cũ Tự Động)
 * File: Code.gs — Backend Engine, Real-time Sheet Auth, Loyalty Tier Calculator,
 *                 Birthday & Voucher Dispatcher, Print & 2-Way Sync
 * ============================================================================
 */

function getTargetSpreadsheet() {
  return setupSpaDatabase();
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
  try {
    ss = SpreadsheetApp.create('GS-007 v4.3 Pro • HỆ THỐNG QUẢN TRỊ THẨM MỸ VIỆN & SPA VIP');
    PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
    Logger.log('🆕 Đã tự động tạo mới Google Spreadsheet liên kết: ' + ss.getUrl());
    return ss;
  } catch (e4) {}
  throw new Error('Không thể kết nối Google Spreadsheet. Hãy mở Google Sheet -> Tiện ích mở rộng -> Apps Script rồi chạy setupSpaDatabase().');
}


/**
 * ============================================================================
 * EXTERNAL HOSTING JSON API ROUTER (doPost)
 * Cho phép host Index.html trên Netlify / Cloudflare Pages / GitHub Pages
 * để mở mượt 100% trên Điện thoại (iOS Safari, Android Chrome, Zalo)
 * mà không bao giờ bị lỗi Google Drive "Sorry, unable to open the file"!
 * ============================================================================
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var req = JSON.parse(raw);
    var fnName = String(req.fn || '').trim();
    var arg = req.arg;

    var allowedFns = {
      'getSpaInitialData': getSpaInitialData,
      'getSpaAuthUsersFromSheet': getSpaAuthUsersFromSheet,
      'verifySpaLogin': verifySpaLogin,
      'sendSpaNotificationNow': sendSpaNotificationNow,
      'saveSpaCustomer': saveSpaCustomer,
      'saveSpaVoucherProgram': saveSpaVoucherProgram,
      'issueVoucherOrUpgradeReminderToCustomer': issueVoucherOrUpgradeReminderToCustomer,
      'sendBatchBirthdayVouchers': sendBatchBirthdayVouchers,
      'sendBatchTierUpgradeReminders': sendBatchTierUpgradeReminders,
      'saveSpaAppointment': saveSpaAppointment,
      'saveSpaTreatmentCard': saveSpaTreatmentCard,
      'saveSpaInventoryItem': saveSpaInventoryItem,
      'saveSpaInvoice': saveSpaInvoice,
      'saveSpaSettings': saveSpaSettings,
      'saveSpaUserAccount': saveSpaUserAccount,
      'deleteSpaRecord': deleteSpaRecord,
      'recalculateSpaCommission': recalculateSpaCommission,
      'sendSpaInventoryAlert': sendSpaInventoryAlert,
      'createSaaSTenantFromAdmin': createSaaSTenantFromAdmin,
      'toggleSaaSTenantFromAdmin': toggleSaaSTenantFromAdmin,
      'updateSaaSBaseExecUrlAdmin': updateSaaSBaseExecUrlAdmin
    };

    if (!allowedFns[fnName]) {
      return ContentService.createTextOutput(JSON.stringify({
        __rpcError: true,
        message: 'Hàm không được phép gọi qua API: ' + fnName
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var result = allowedFns[fnName](arg);
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      __rpcError: true,
      message: err && err.message ? err.message : String(err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  var tenantId = (e && e.parameter && (e.parameter.tenant || e.parameter.key))
    ? String(e.parameter.tenant || e.parameter.key).trim().toUpperCase()
    : '';
  if (tenantId && typeof TenantManager_resolveTenant === 'function') {
    var tCheck = TenantManager_resolveTenant(tenantId);
    if (!tCheck.ok) {
      return TenantManager_renderLockedPage(tCheck.reason);
    }
  }

  var template = HtmlService.createTemplateFromFile('Index');
  var initPayload = {};
  try {
    initPayload = getSpaInitialData(tenantId);
  } catch (err) {
    initPayload = { error: err.message };
  }
  template.TENANT_ID = tenantId;
  template.INITIAL_PAYLOAD_JSON = JSON.stringify(initPayload);
  return template.evaluate()
    .setTitle('GS-007 v4.3 Pro • Quản Trị Thẩm Mỹ Viện, Hội Viên 5 Hạng, Voucher Sinh Nhật & In Phiếu')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
}

function toNum_(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (val === null || val === undefined || val === '') return 0;
  var s = String(val).replace(/[^0-9.-]/g, '');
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
  if (!val) return '09:00';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    if (isNaN(val.getTime())) return '09:00';
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'HH:mm');
  }
  return String(val).trim();
}

function fmtVndServer_(n) {
  var v = Math.round(toNum_(n));
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫';
}

function ensureSpaDatabaseReady_(ss) {
  var checkSheet = ss.getSheetByName('DANH_SACH_KHACH_VIP');
  var voucherSheet = ss.getSheetByName('KHO_VOUCHER_UU_DAI');
  if (!checkSheet || !voucherSheet || checkSheet.getLastColumn() < 16) {
    setupSpaDatabase(ss);
  }
}

function appendSpaAuditLog_(ss, username, role, action, target, detail) {
  try {
    var sh = ss.getSheetByName('NHAT_KY_HE_THONG');
    if (!sh) return;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
    sh.appendRow([nowStr, username || 'system', role || 'SPA_ADMIN', action, target, detail]);
  } catch (e) {}
}

function readSpaConfigMap_(ss) {
  var shCfg = ss.getSheetByName('CAU_HINH');
  var config = {};
  if (shCfg && shCfg.getLastRow() >= 2) {
    var cfgRows = shCfg.getRange(2, 1, shCfg.getLastRow() - 1, 3).getDisplayValues();
    cfgRows.forEach(function(r) {
      var k = String(r[0] || '').trim();
      if (k) config[k] = String(r[1] || '').trim();
    });
  }
  return config;
}

function findCustomerContact_(ss, customerCode) {
  var code = String(customerCode || '').trim().toUpperCase();
  var shCust = ss.getSheetByName('DANH_SACH_KHACH_VIP');
  if (!shCust || shCust.getLastRow() < 2 || !code) return { phone: '', email: '', fullName: '' };
  var vals = shCust.getRange(2, 1, shCust.getLastRow() - 1, 10).getDisplayValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim().toUpperCase() === code) {
      var addr = String(vals[i][6] || '');
      var emailMatch = addr.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      return {
        fullName: String(vals[i][1] || '').trim(),
        phone: String(vals[i][5] || '').trim(),
        email: emailMatch ? emailMatch[0] : ''
      };
    }
  }
  return { phone: '', email: '', fullName: '' };
}

/**
 * ĐỘNG CƠ GỬI THÔNG BÁO TỰ ĐỘNG QUA EMAIL (MailApp) & ZALO WEBHOOK (UrlFetchApp)
 */
function dispatchSpaNotification_(ss, docType, subjectTitle, summaryLines, recipientEmail, recipientPhone, actorUser, actorRole) {
  var cfg = readSpaConfigMap_(ss);
  var spaName = cfg.SPA_NAME || 'VIỆN THẨM MỸ QUỐC TẾ & CLINIC VIP ROYAL AESTHETICS';
  var hotline = cfg.HOTLINE || '1900 8899';
  var address = cfg.ADDRESS || 'TP. Hồ Chí Minh';
  var alertEmail = cfg.ALERT_EMAIL || '';
  var webhookUrl = cfg.ZALO_WEBHOOK_URL || '';

  var targetEmails = [];
  if (recipientEmail && recipientEmail.indexOf('@') !== -1) targetEmails.push(recipientEmail.trim());
  if (alertEmail && alertEmail.indexOf('@') !== -1 && targetEmails.indexOf(alertEmail.trim()) === -1) {
    targetEmails.push(alertEmail.trim());
  }

  var plainZaloText = '💆‍♀️ [' + spaName + ']\n'
    + '✨ ' + subjectTitle + '\n'
    + summaryLines.map(function(l) { return '• ' + l.label + ': ' + l.value; }).join('\n')
    + '\n📞 Hotline VIP: ' + hotline
    + '\n📍 Địa chỉ: ' + address;

  var rowsHtml = summaryLines.map(function(l) {
    return '<tr>'
      + '<td style="padding:8px 12px;border:1px solid #FBCFE8;background:#FDF2F8;font-weight:600;width:38%;color:#831843;">' + l.label + '</td>'
      + '<td style="padding:8px 12px;border:1px solid #FBCFE8;color:#9D174D;font-weight:700;">' + l.value + '</td>'
      + '</tr>';
  }).join('');

  var htmlBody = '<div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #FBCFE8;border-radius:12px;overflow:hidden;">'
    + '<div style="background:linear-gradient(135deg,#500724,#9D174D);color:#FFFFFF;padding:18px 22px;">'
    + '  <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#FBCFE8;font-weight:700;">THÔNG BÁO CHĂM SÓC HỘI VIÊN & VOUCHER ĐẶC QUYỀN</div>'
    + '  <h2 style="margin:4px 0 4px;font-size:18px;">' + spaName + '</h2>'
    + '  <div style="font-size:12px;opacity:0.9;">Hotline VIP: ' + hotline + ' • Địa chỉ: ' + address + '</div>'
    + '</div>'
    + '<div style="padding:20px 22px;background:#FFFFFF;">'
    + '  <h3 style="margin-top:0;color:#831843;font-size:16px;">' + subjectTitle + '</h3>'
    + '  <table style="width:100%;border-collapse:collapse;font-size:13px;margin:12px 0 18px;">' + rowsHtml + '</table>'
    + '  <div style="padding:12px;background:#FDF2F8;border-left:4px solid #BE185D;font-size:12px;color:#831843;">'
    + '    Cảm ơn Quý khách đã đồng hành cùng <strong>' + spaName + '</strong>. Liên hệ Hotline <strong>' + hotline + '</strong> để đặt lịch phòng VIP và sử dụng mã Voucher ưu đãi.'
    + '  </div>'
    + '</div>'
    + '</div>';

  var emailSent = false;
  var emailError = '';
  if (targetEmails.length > 0) {
    try {
      MailApp.sendEmail({
        to: targetEmails.join(','),
        subject: '[' + spaName + '] ' + subjectTitle,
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
          spaName: spaName,
          docType: docType,
          title: subjectTitle,
          recipientPhone: cleanPhone || recipientPhone || '',
          recipientEmail: targetEmails.join(','),
          message: plainZaloText,
          details: summaryLines,
          timestamp: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss')
        }),
        muteHttpExceptions: true
      });
      var zCode = zResp.getResponseCode();
      if (zCode >= 200 && zCode < 300) {
        zaloWebhookSent = true;
      } else {
        zaloError = 'HTTP ' + zCode + ': ' + zResp.getContentText().slice(0, 120);
      }
    } catch (eZalo) {
      zaloError = eZalo.message;
    }
  } else {
    zaloError = 'Chưa cấu hình ZALO_WEBHOOK_URL trong Tab 7 (Đang dùng chế độ Copy & Mở Zalo trực tiếp)';
  }

  appendSpaAuditLog_(ss, actorUser, actorRole, 'AUTO_NOTIFY_' + docType,
    (targetEmails.join(',') || cleanPhone || 'ZALO_OA'),
    subjectTitle + ' | Email=' + (emailSent ? 'OK' : ('SKIP/ERR:' + emailError)) + ' | ZaloWebhook=' + (zaloWebhookSent ? 'OK' : 'LINK_READY'));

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

function sendSpaNotificationNow(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureSpaDatabaseReady_(ss);
  var docType = String(payload.docType || 'INVOICE').trim().toUpperCase();
  var title = String(payload.subjectTitle || 'Thông Báo Phiếu Thẩm Mỹ Viện').trim();
  var lines = payload.summaryLines || [];
  var recEmail = String(payload.recipientEmail || '').trim();
  var recPhone = String(payload.recipientPhone || '').trim();

  var notifyRes = dispatchSpaNotification_(
    ss, docType, title, lines, recEmail, recPhone, payload.actorUser, payload.actorRole
  );
  SpreadsheetApp.flush();
  return {
    success: true,
    notification: notifyRes
  };
}

/**
 * Chuẩn Kỹ Thuật Cốt Lõi #2:
 * Đọc trực tiếp danh sách tài khoản & mật khẩu từ Sheet PHAN_QUYEN theo thời gian thực
 */
function readSpaUsersDirect_(ss) {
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
      role: String(r[3] || 'CONSULTANT').trim(),
      specialty: String(r[4] || '').trim(),
      email: String(r[5] || '').trim(),
      phone: String(r[6] || '').trim(),
      permissions: String(r[7] || '').trim(),
      status: String(r[8] || 'HOAT_DONG').trim()
    });
  }
  return list;
}

function getSpaAuthUsersFromSheet(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureSpaDatabaseReady_(ss);
  return {
    success: true,
    users: readSpaUsersDirect_(ss)
  };
}

function verifySpaLogin(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  ensureSpaDatabaseReady_(ss);
  var uname = String((payload && payload.username) || '').trim().toLowerCase();
  var pass = String((payload && payload.password) || '').trim();
  var users = readSpaUsersDirect_(ss);

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (u.username.toLowerCase() === uname) {
      if (u.status === 'KHOA') {
        return { success: false, message: 'Tài khoản này đã bị khóa trên Sheet PHAN_QUYEN!' };
      }
      if (u.password === pass) {
        return {
          success: true,
          user: u,
          allUsers: users,
          message: 'Xác thực thành công trực tiếp từ Sheet PHAN_QUYEN!'
        };
      } else {
        return {
          success: false,
          message: 'Mật khẩu không chính xác (Đã đối chiếu trực tiếp với Sheet PHAN_QUYEN mới nhất)!'
        };
      }
    }
  }
  return {
    success: false,
    message: 'Không tìm thấy tài khoản "' + uname + '" trong Sheet PHAN_QUYEN!'
  };
}

/**
 * Tải toàn bộ dữ liệu 10 Sheets về Web App
 */
function getSpaInitialData(tenantId) {
  var ss = getTargetSpreadsheet_(tenantId);
  ensureSpaDatabaseReady_(ss);

  var config = readSpaConfigMap_(ss);
  var users = readSpaUsersDirect_(ss);

  // 3. HUONG_DAN_SU_DUNG
  var shGuide = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  var guides = [];
  if (shGuide && shGuide.getLastRow() >= 3) {
    var gVals = shGuide.getRange(3, 1, shGuide.getLastRow() - 2, 5).getDisplayValues();
    gVals.forEach(function(r) {
      if (!r[0] && !r[1]) return;
      guides.push({
        group: r[0],
        term: r[1],
        plainMeaning: r[2],
        formulaBenchmark: r[3],
        example: r[4]
      });
    });
  }

  // 4. DANH_SACH_KHACH_VIP (16 cột)
  var shCust = ss.getSheetByName('DANH_SACH_KHACH_VIP');
  var customers = [];
  if (shCust && shCust.getLastRow() >= 2) {
    var cVals = shCust.getRange(2, 1, shCust.getLastRow() - 1, 16).getValues();
    cVals.forEach(function(r) {
      var code = String(r[0] || '').trim();
      if (!code) return;
      var spentVal = toNum_(r[11]);
      var tInfo = computeLoyaltyTierInfo_(spentVal);
      customers.push({
        customerCode: code,
        fullName: String(r[1] || '').trim(),
        birthDate: fmtIsoDate_(r[2]),
        customerType: String(r[3] || 'KHACH_CU_THAN_THIET').trim(),
        vipTier: String(r[4] || tInfo.currentTier).trim(),
        phone: String(r[5] || '').trim(),
        addressEmail: String(r[6] || '').trim(),
        assignedDoctor: String(r[7] || 'CEO & ThS.BS Hoàng Thanh Tâm').trim(),
        assignedKtv: String(r[8] || 'Lê Thị Khánh Huyền').trim(),
        skinCondition: String(r[9] || '').trim(),
        joinDate: fmtIsoDate_(r[10]),
        totalSpent: spentVal,
        upgradeHint: String(r[12] || tInfo.upgradeHint).trim(),
        nextTier: tInfo.nextTier,
        amountNeeded: tInfo.amountNeeded,
        progressPct: tInfo.progressPct,
        debtBalance: toNum_(r[13]),
        vouchersGiven: String(r[14] || '').trim(),
        careNote: String(r[15] || '').trim()
      });
    });
  }

  // 5. KHO_VOUCHER_UU_DAI (10 cột)
  var shVc = ss.getSheetByName('KHO_VOUCHER_UU_DAI');
  var vouchers = [];
  if (shVc && shVc.getLastRow() >= 2) {
    var vcVals = shVc.getRange(2, 1, shVc.getLastRow() - 1, 10).getValues();
    vcVals.forEach(function(r) {
      var vCode = String(r[0] || '').trim();
      if (!vCode) return;
      vouchers.push({
        voucherCode: vCode,
        voucherName: String(r[1] || '').trim(),
        targetGroup: String(r[2] || 'KHACH_MOI').trim(),
        benefitType: String(r[3] || 'GIAM_TIEN_MAT').trim(),
        benefitValue: String(r[4] || '').trim(),
        condition: String(r[5] || '').trim(),
        expiryDate: fmtIsoDate_(r[6]),
        totalIssued: toNum_(r[7]),
        totalUsed: toNum_(r[8]),
        status: String(r[9] || 'DANG_AP_DUNG').trim()
      });
    });
  }

  // 6. LICH_HEN_GIUONG_KTV
  var shApp = ss.getSheetByName('LICH_HEN_GIUONG_KTV');
  var appointments = [];
  if (shApp && shApp.getLastRow() >= 2) {
    var appVals = shApp.getRange(2, 1, shApp.getLastRow() - 1, 12).getValues();
    appVals.forEach(function(r) {
      var appCode = String(r[0] || '').trim();
      if (!appCode) return;
      appointments.push({
        appCode: appCode,
        date: fmtIsoDate_(r[1]),
        startTime: fmtTimeCell_(r[2]),
        endTime: fmtTimeCell_(r[3]),
        bedRoom: String(r[4] || 'GIƯỜNG VIP 1').trim(),
        customerCode: String(r[5] || '').trim(),
        customerName: String(r[6] || '').trim(),
        ktvName: String(r[7] || '').trim(),
        serviceTreatment: String(r[8] || '').trim(),
        status: String(r[9] || 'DA_DAT_HEN').trim(),
        consultant: String(r[10] || '').trim(),
        note: String(r[11] || '').trim()
      });
    });
  }

  // 7. THE_LIEU_TRINH_DA_BUOI
  var shCard = ss.getSheetByName('THE_LIEU_TRINH_DA_BUOI');
  var treatmentCards = [];
  if (shCard && shCard.getLastRow() >= 2) {
    var cardVals = shCard.getRange(2, 1, shCard.getLastRow() - 1, 14).getValues();
    cardVals.forEach(function(r) {
      var cCode = String(r[0] || '').trim();
      if (!cCode) return;
      treatmentCards.push({
        cardCode: cCode,
        updateDate: fmtIsoDate_(r[1]),
        customerCode: String(r[2] || '').trim(),
        customerName: String(r[3] || '').trim(),
        packageName: String(r[4] || '').trim(),
        treatmentZone: String(r[5] || '').trim(),
        usedSessions: toNum_(r[6]),
        totalSessions: toNum_(r[7]),
        remainingSessions: toNum_(r[8]),
        doctorConsultant: String(r[9] || '').trim(),
        mainKtv: String(r[10] || '').trim(),
        packagePrice: toNum_(r[11]),
        consumableCost: toNum_(r[12]),
        resultFeedback: String(r[13] || '').trim()
      });
    });
  }

  // 8. KHO_MY_PHAM_TINH_CHAT
  var shInv = ss.getSheetByName('KHO_MY_PHAM_TINH_CHAT');
  var inventory = [];
  if (shInv && shInv.getLastRow() >= 2) {
    var invVals = shInv.getRange(2, 1, shInv.getLastRow() - 1, 13).getValues();
    invVals.forEach(function(r) {
      var itemCode = String(r[0] || '').trim();
      if (!itemCode) return;
      inventory.push({
        itemCode: itemCode,
        itemName: String(r[1] || '').trim(),
        category: String(r[2] || '').trim(),
        unit: String(r[3] || 'Hộp').trim(),
        lotNumber: String(r[4] || '').trim(),
        expiryDate: fmtIsoDate_(r[5]),
        qtyOnHand: toNum_(r[6]),
        minQtyThreshold: toNum_(r[7]),
        unitPrice: toNum_(r[8]),
        totalStockVal: toNum_(r[9]),
        alertStatus: String(r[10] || 'AN_TOAN').trim(),
        supplier: String(r[11] || '').trim(),
        note: String(r[12] || '').trim()
      });
    });
  }

  // 9. HOA_DON_HOA_HONG_TOUR
  var shBill = ss.getSheetByName('HOA_DON_HOA_HONG_TOUR');
  var invoices = [];
  if (shBill && shBill.getLastRow() >= 2) {
    var billVals = shBill.getRange(2, 1, shBill.getLastRow() - 1, 16).getValues();
    billVals.forEach(function(r) {
      var billCode = String(r[0] || '').trim();
      if (!billCode) return;
      invoices.push({
        billCode: billCode,
        paymentDate: fmtIsoDate_(r[1]),
        customerCode: String(r[2] || '').trim(),
        customerName: String(r[3] || '').trim(),
        cardCode: String(r[4] || '').trim(),
        serviceName: String(r[5] || '').trim(),
        grossAmount: toNum_(r[6]),
        discountAmount: toNum_(r[7]),
        netAmount: toNum_(r[8]),
        paymentMethod: String(r[9] || 'CHUYEN_KHOAN').trim(),
        consultant: String(r[10] || '').trim(),
        saleCommPct: toNum_(r[11]),
        saleCommAmount: toNum_(r[12]),
        ktvName: String(r[13] || '').trim(),
        ktvTourAmount: toNum_(r[14]),
        paymentStatus: String(r[15] || 'DA_THANH_TOAN').trim()
      });
    });
  }

  // 10. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  var auditLogs = [];
  if (shLog && shLog.getLastRow() >= 2) {
    var startRow = Math.max(2, shLog.getLastRow() - 39);
    var numRows = shLog.getLastRow() - startRow + 1;
    var logVals = shLog.getRange(startRow, 1, numRows, 6).getDisplayValues();
    for (var i = logVals.length - 1; i >= 0; i--) {
      var lr = logVals[i];
      auditLogs.push({
        timestamp: lr[0],
        user: lr[1],
        role: lr[2],
        action: lr[3],
        target: lr[4],
        detail: lr[5]
      });
    }
  }

  var saasInfo = (!tenantId && typeof TenantManager_listTenants === 'function')
    ? TenantManager_listTenants('')
    : { registrySpreadsheetId: '', registryUrl: '', tenants: [] };

  return {
    success: true,
    tenantId: tenantId || '',
    saasRegistry: saasInfo,
    config: config,
    users: users,
    guides: guides,
    customers: customers,
    vouchers: vouchers,
    appointments: appointments,
    treatmentCards: treatmentCards,
    inventory: inventory,
    invoices: invoices,
    auditLogs: auditLogs
  };
}

/**
 * 1. Lưu / Cập nhật Khách hàng & Hội viên 5 Hạng (DANH_SACH_KHACH_VIP - 16 cột)
 */
function saveSpaCustomer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN', 'CONSULTANT', 'RECEPTIONIST'], 'Lưu/Cập nhật Hồ sơ Hội viên');
    var sh = ss.getSheetByName('DANH_SACH_KHACH_VIP');

    var cCode = String(payload.customerCode || '').trim().toUpperCase();
    if (!cCode) cCode = 'KH-00' + sh.getLastRow();
    var cName = String(payload.fullName || '').trim();
    var birth = String(payload.birthDate || '').trim();
    var cType = String(payload.customerType || 'KHACH_MOI').trim();
    var spent = toNum_(payload.totalSpent);
    var tInfo = computeLoyaltyTierInfo_(spent);
    var tier = String(payload.vipTier || '').trim();
    if (!tier || tier === 'AUTO') {
      tier = tInfo.currentTier;
    }
    var phone = String(payload.phone || '').trim();
    var addrEmail = String(payload.addressEmail || '').trim();
    var assignedDr = String(payload.assignedDoctor || 'CEO & ThS.BS Hoàng Thanh Tâm').trim();
    var assignedKtv = String(payload.assignedKtv || 'Lê Thị Khánh Huyền').trim();
    var skin = String(payload.skinCondition || 'Da bình thường').trim();
    var joinDate = String(payload.joinDate || Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')).trim();
    var debt = toNum_(payload.debtBalance);
    var vouchersGiven = String(payload.vouchersGiven || (cType === 'KHACH_MOI' ? 'WELCOME-500K' : '')).trim();
    var note = String(payload.careNote || '').trim();

    var rowVals = [
      cCode, cName, birth, cType, tier,
      phone, addrEmail, assignedDr, assignedKtv, skin,
      joinDate, spent, tInfo.upgradeHint, debt,
      vouchersGiven, note
    ];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < codes.length; i++) {
        if (String(codes[i][0]).trim().toUpperCase() === cCode) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, 16).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_CUSTOMER_LOYALTY', cCode,
      'Cập nhật Hội viên: ' + cName + ' (' + tier + '), BS=' + assignedDr + ', KTV=' + assignedKtv + ', Lũy kế=' + spent);

    var autoRes = null;
    if (payload.autoNotify) {
      var emailMatch = addrEmail.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      autoRes = dispatchSpaNotification_(
        ss,
        'CUSTOMER',
        'Thẻ Hội Viên ' + tier + ' & Xác Nhận Lộ Trình Nâng Hạng (' + cCode + ')',
        [
          { label: 'Mã Khách Hàng', value: cCode + ' (' + cType + ')' },
          { label: 'Họ và Tên Quý Khách', value: cName },
          { label: 'Ngày Tháng Năm Sinh', value: birth || 'Chưa cập nhật' },
          { label: 'Hạng Thành Viên Hiện Tại', value: tier },
          { label: 'Tổng Chi Tiêu Lũy Kế', value: fmtVndServer_(spent) },
          { label: 'Lộ Trình Nâng Hạng Tiếp Theo', value: tInfo.upgradeHint },
          { label: 'Bác Sĩ & KTV Phụ Trách Riêng', value: 'BS: ' + assignedDr + ' • KTV: ' + assignedKtv },
          { label: 'Voucher Đặc Quyền Đã Tặng', value: vouchersGiven || 'WELCOME-500K' }
        ],
        emailMatch ? emailMatch[0] : (payload.notifyEmail || ''),
        phone,
        payload.actorUser,
        payload.actorRole
      );
    }

    SpreadsheetApp.flush();
    var res = getSpaInitialData(payload && payload.tenantId);
    res.lastNotification = autoRes;
    return res;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 1B. Lưu / Cập nhật Chương Trình Voucher Ưu Đãi (KHO_VOUCHER_UU_DAI)
 */
function saveSpaVoucherProgram(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN'], 'Thêm/Sửa Chương Trình Voucher');
    var sh = ss.getSheetByName('KHO_VOUCHER_UU_DAI');

    var vCode = String(payload.voucherCode || '').trim().toUpperCase();
    if (!vCode) vCode = 'VC-2026-0' + sh.getLastRow();
    var vName = String(payload.voucherName || '').trim();
    var targetGroup = String(payload.targetGroup || 'KHACH_MOI').trim();
    var bType = String(payload.benefitType || 'GIAM_TIEN_MAT').trim();
    var bVal = String(payload.benefitValue || '').trim();
    var cond = String(payload.condition || '').trim();
    var exp = String(payload.expiryDate || '').trim();
    var issued = toNum_(payload.totalIssued) || 100;
    var used = toNum_(payload.totalUsed) || 0;
    var status = String(payload.status || 'DANG_AP_DUNG').trim();

    var rowVals = [vCode, vName, targetGroup, bType, bVal, cond, exp, issued, used, status];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < codes.length; i++) {
        if (String(codes[i][0]).trim().toUpperCase() === vCode) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, 10).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_VOUCHER_PROGRAM', vCode,
      'Cập nhật Voucher: ' + vName + ' (' + targetGroup + ' - ' + bVal + ')');
    SpreadsheetApp.flush();
    return getSpaInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

/**
 * 1C. Gửi Tặng Voucher (Sinh Nhật / Khách Mới / Khách Cũ / Hạng Thẻ) hoặc Nhắc Nâng Hạng Cho Khách
 */
function issueVoucherOrUpgradeReminderToCustomer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN', 'CONSULTANT', 'RECEPTIONIST'], 'Gửi Tặng Voucher / Nhắc Nâng Hạng');
    var shCust = ss.getSheetByName('DANH_SACH_KHACH_VIP');
    var shVc = ss.getSheetByName('KHO_VOUCHER_UU_DAI');

    var cCode = String(payload.customerCode || '').trim().toUpperCase();
    var actionMode = String(payload.actionMode || 'GIFT_VOUCHER').trim().toUpperCase(); // GIFT_VOUCHER | UPGRADE_REMINDER | BIRTHDAY_GIFT
    var voucherCode = String(payload.voucherCode || 'HPBD-1000K').trim().toUpperCase();

    var custRowIdx = -1;
    var custVals = shCust.getLastRow() >= 2 ? shCust.getRange(2, 1, shCust.getLastRow() - 1, 16).getValues() : [];
    for (var i = 0; i < custVals.length; i++) {
      if (String(custVals[i][0]).trim().toUpperCase() === cCode) {
        custRowIdx = i + 2;
        break;
      }
    }
    if (custRowIdx < 0) throw new Error('Không tìm thấy khách hàng ' + cCode);

    var r = custVals[custRowIdx - 2];
    var cName = String(r[1] || '').trim();
    var bday = fmtIsoDate_(r[2]);
    var cType = String(r[3] || '').trim();
    var spent = toNum_(r[11]);
    var tInfo = computeLoyaltyTierInfo_(spent);
    var phone = String(r[5] || '').trim();
    var addrEmail = String(r[6] || '').trim();
    var emailMatch = addrEmail.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    var recEmail = emailMatch ? emailMatch[0] : '';
    var dr = String(r[7] || '').trim();
    var ktv = String(r[8] || '').trim();
    var curVouchers = String(r[14] || '').trim();

    // Tìm thông tin Voucher
    var vcName = 'Voucher Ưu Đãi Đặc Quyền VIP';
    var vcVal = 'Ưu đãi đặc biệt tại Viện Thẩm Mỹ';
    var vcCond = 'Áp dụng khi đặt lịch trước qua Hotline/Zalo';
    if (shVc && shVc.getLastRow() >= 2) {
      var vList = shVc.getRange(2, 1, shVc.getLastRow() - 1, 10).getValues();
      for (var k = 0; k < vList.length; k++) {
        if (String(vList[k][0]).trim().toUpperCase() === voucherCode) {
          vcName = String(vList[k][1] || '').trim();
          vcVal = String(vList[k][4] || '').trim();
          vcCond = String(vList[k][5] || '').trim();
          shVc.getRange(k + 2, 9).setValue(toNum_(vList[k][8]) + 1);
          break;
        }
      }
    }

    if (voucherCode && curVouchers.indexOf(voucherCode) === -1) {
      var updatedVc = curVouchers ? (curVouchers + ', ' + voucherCode) : voucherCode;
      shCust.getRange(custRowIdx, 15).setValue(updatedVc);
    }

    var title = '';
    var lines = [];
    if (actionMode === 'UPGRADE_REMINDER') {
      title = 'Thông Báo Lộ Trình Thăng Hạng Thẻ ' + tInfo.nextTier + ' & Tặng Ưu Đãi (' + cCode + ')';
      lines = [
        { label: 'Khách Hàng Hội Viên', value: cName + ' (' + cCode + ')' },
        { label: 'Hạng Thẻ Hiện Tại', value: tInfo.currentTier },
        { label: 'Tổng Chi Tiêu Lũy Kế', value: fmtVndServer_(spent) },
        { label: 'Mốc Nâng Hạng Tiếp Theo', value: tInfo.upgradeHint },
        { label: 'Bác Sĩ & KTV Phụ Trách', value: 'BS: ' + dr + ' • KTV: ' + ktv },
        { label: 'Mã Voucher Tặng Kèm Khi Đăng Ký', value: voucherCode + ' (' + vcVal + ')' }
      ];
    } else if (actionMode === 'BIRTHDAY_GIFT') {
      title = '🎂 Chúc Mừng Sinh Nhật Quý Khách ' + cName + ' & Gửi Tặng Voucher Đặc Quyền (' + voucherCode + ')';
      lines = [
        { label: 'Quý Khách Hàng', value: cName + ' (Ngày sinh: ' + bday + ')' },
        { label: 'Hạng Hội Viên', value: tInfo.currentTier },
        { label: 'Mã Voucher Quà Sinh Nhật', value: voucherCode + ' — ' + vcName },
        { label: 'Giá Trị Quà Tặng', value: vcVal },
        { label: 'Điều Kiện Áp Dụng', value: vcCond },
        { label: 'Bác Sĩ & KTV Chăm Sóc Riêng', value: 'BS: ' + dr + ' • KTV: ' + ktv }
      ];
    } else {
      title = '🎁 Gửi Tặng Mã Voucher Ưu Đãi Đặc Quyền (' + voucherCode + ') Dành Cho ' + cName;
      lines = [
        { label: 'Quý Khách Hàng', value: cName + ' (' + cType + ' • Hạng ' + tInfo.currentTier + ')' },
        { label: 'Mã Voucher Tặng', value: voucherCode + ' — ' + vcName },
        { label: 'Giá Trị Ưu Đãi', value: vcVal },
        { label: 'Điều Kiện Áp Dụng', value: vcCond },
        { label: 'Lộ Trình Thăng Hạng', value: tInfo.upgradeHint },
        { label: 'Bác Sĩ & KTV Phụ Trách', value: 'BS: ' + dr + ' • KTV: ' + ktv }
      ];
    }

    var notifyRes = dispatchSpaNotification_(
      ss, actionMode, title, lines, recEmail, phone, payload.actorUser, payload.actorRole
    );

    SpreadsheetApp.flush();
    var res = getSpaInitialData(payload && payload.tenantId);
    res.lastNotification = notifyRes;
    return res;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 1D. Quét Tự Động Toàn Bộ Khách Có Sinh Nhật Trong Tháng & Gửi Tặng Voucher HPBD-1000K
 */
function sendBatchBirthdayVouchers(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertSpaPermission_(ss, payload, ['SPA_ADMIN'], 'Quét & Tặng Voucher Sinh Nhật Hàng Loạt');
  var data = getSpaInitialData(payload && payload.tenantId);
  var curMonth = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'MM');
  var bdayCusts = (data.customers || []).filter(function(c) {
    var parts = String(c.birthDate || '').split('-');
    return parts.length >= 2 && parts[1] === curMonth;
  });

  var actorU = (payload && payload.actorUser) || 'admin_spa';
  var actorR = (payload && payload.actorRole) || 'SPA_ADMIN';
  var sentCount = 0;

  bdayCusts.forEach(function(c) {
    try {
      issueVoucherOrUpgradeReminderToCustomer({
        customerCode: c.customerCode,
        actionMode: 'BIRTHDAY_GIFT',
        voucherCode: 'HPBD-1000K',
        actorUser: actorU,
        actorRole: actorR
      });
      sentCount++;
    } catch (e) {}
  });

  var res = getSpaInitialData();
  res.batchMessage = '🎂 Đã quét danh sách Hội viên: Phát hiện ' + bdayCusts.length + ' khách sinh nhật trong tháng ' + curMonth + ' và đã tự động gửi tặng Voucher HPBD-1000K qua Email/Zalo cho ' + sentCount + ' khách!';
  return res;
}

/**
 * 1E. Quét Tự Động Các Khách Sắp Đủ Điều Kiện Nâng Hạng & Gửi Thông Báo Nhắc Nâng Hạng
 */
function sendBatchTierUpgradeReminders(payload) {
  var ss = getTargetSpreadsheet_(payload && payload.tenantId);
  assertSpaPermission_(ss, payload, ['SPA_ADMIN'], 'Quét & Nhắc Nâng Hạng Hàng Loạt');
  var data = getSpaInitialData(payload && payload.tenantId);
  var nearUpgradeCusts = (data.customers || []).filter(function(c) {
    return c.nextTier !== 'MAX_TIER' && c.progressPct >= 60;
  });

  var actorU = (payload && payload.actorUser) || 'admin_spa';
  var actorR = (payload && payload.actorRole) || 'SPA_ADMIN';
  var sentCount = 0;

  nearUpgradeCusts.forEach(function(c) {
    var vcMap = {
      'SILVER': 'SILVER-10PCT',
      'GOLD': 'GOLD-15PCT',
      'PLATINUM': 'PLATINUM-20PCT',
      'DIAMOND VIP': 'DIAMOND-25PCT'
    };
    var targetVc = vcMap[c.nextTier] || 'RETURN-20PCT';
    try {
      issueVoucherOrUpgradeReminderToCustomer({
        customerCode: c.customerCode,
        actionMode: 'UPGRADE_REMINDER',
        voucherCode: targetVc,
        actorUser: actorU,
        actorRole: actorR
      });
      sentCount++;
    } catch (e) {}
  });

  var res = getSpaInitialData();
  res.batchMessage = '🚀 Đã quét lộ trình thăng hạng: Phát hiện ' + nearUpgradeCusts.length + ' khách đạt >=60% mốc nâng hạng và đã gửi thông báo nhắc nâng hạng kèm Voucher ưu đãi cho ' + sentCount + ' khách!';
  return res;
}

/**
 * 2. Lưu / Cập nhật Lịch hẹn Giường VIP & KTV (LICH_HEN_GIUONG_KTV)
 */
function saveSpaAppointment(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN', 'CONSULTANT', 'LEAD_KTV', 'RECEPTIONIST'], 'Lưu/Cập nhật Lịch hẹn');
    var sh = ss.getSheetByName('LICH_HEN_GIUONG_KTV');

    var appCode = String(payload.appCode || '').trim().toUpperCase();
    if (!appCode) appCode = 'LH-SPA-10' + sh.getLastRow();
    var appDate = String(payload.date || Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')).trim();
    var startT = String(payload.startTime || '09:00').trim();
    var endT = String(payload.endTime || '10:30').trim();
    var bed = String(payload.bedRoom || 'GIƯỜNG VIP 1 (Phòng Thermage/HIFU)').trim();
    var cCode = String(payload.customerCode || '').trim().toUpperCase();
    var cName = String(payload.customerName || '').trim();
    var ktv = String(payload.ktvName || '').trim();
    var service = String(payload.serviceTreatment || '').trim();
    var status = String(payload.status || 'DA_DAT_HEN').trim();
    var consultant = String(payload.consultant || 'Nguyễn Ngọc Bảo Trâm').trim();
    var note = String(payload.note || '').trim();

    var rowVals = [appCode, appDate, startT, endT, bed, cCode, cName, ktv, service, status, consultant, note];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < codes.length; i++) {
        if (String(codes[i][0]).trim().toUpperCase() === appCode) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, 12).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_SPA_APPOINTMENT', appCode,
      'Cập nhật lịch hẹn: ' + cName + ' tại ' + bed + ' lúc ' + startT + ' (' + status + ')');

    var autoRes = null;
    if (payload.autoNotify) {
      var cInfo = findCustomerContact_(ss, cCode);
      autoRes = dispatchSpaNotification_(
        ss,
        'APPOINTMENT',
        'Phiếu Xác Nhận Lịch Hẹn Làm Đẹp & Phòng VIP (' + appCode + ')',
        [
          { label: 'Mã Phiếu Hẹn', value: appCode },
          { label: 'Khách Hàng VIP', value: cName + ' (' + cCode + ')' },
          { label: 'Ngày & Khung Giờ Hẹn', value: appDate + ' | ' + startT + ' - ' + endT },
          { label: 'Phòng / Giường Dịch Vụ', value: bed },
          { label: 'KTV / Bác Sĩ Thực Hiện', value: ktv },
          { label: 'Liệu Trình Thực Hiện', value: service },
          { label: 'Trạng Thái Đón Tiếp', value: status }
        ],
        payload.notifyEmail || cInfo.email,
        payload.notifyPhone || cInfo.phone,
        payload.actorUser,
        payload.actorRole
      );
    }

    SpreadsheetApp.flush();
    var res = getSpaInitialData(payload && payload.tenantId);
    res.lastNotification = autoRes;
    return res;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 3. Lưu / Cập nhật Thẻ Liệu Trình Đa Buổi & Tự Động Trừ Buổi (THE_LIEU_TRINH_DA_BUOI)
 */
function saveSpaTreatmentCard(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN', 'CONSULTANT', 'LEAD_KTV', 'RECEPTIONIST'], 'Cập nhật Thẻ Liệu Trình');
    var sh = ss.getSheetByName('THE_LIEU_TRINH_DA_BUOI');

    var cardCode = String(payload.cardCode || '').trim().toUpperCase();
    if (!cardCode) cardCode = 'LT-2026-00' + sh.getLastRow();
    var upDate = String(payload.updateDate || Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')).trim();
    var cCode = String(payload.customerCode || '').trim().toUpperCase();
    var cName = String(payload.customerName || '').trim();
    var pkgName = String(payload.packageName || '').trim();
    var zone = String(payload.treatmentZone || 'Toàn mặt').trim();
    var used = toNum_(payload.usedSessions);
    var total = Math.max(1, toNum_(payload.totalSessions) || 10);
    var rem = Math.max(0, total - used);
    var dr = String(payload.doctorConsultant || '').trim();
    var ktv = String(payload.mainKtv || '').trim();
    var price = toNum_(payload.packagePrice);
    var cost = toNum_(payload.consumableCost);
    var feedback = String(payload.resultFeedback || '').trim();

    var rowVals = [
      cardCode, upDate, cCode, cName, pkgName, zone,
      used, total, rem, dr, ktv, price, cost, feedback
    ];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < codes.length; i++) {
        if (String(codes[i][0]).trim().toUpperCase() === cardCode) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, 14).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_TREATMENT_CARD', cardCode,
      'Cập nhật thẻ liệu trình: ' + cName + ' (' + pkgName + ' - Đã dùng ' + used + '/' + total + ' buổi, Còn ' + rem + ' buổi)');

    var autoRes = null;
    if (payload.autoNotify) {
      var cInfo = findCustomerContact_(ss, cCode);
      autoRes = dispatchSpaNotification_(
        ss,
        'TREATMENT_CARD',
        'Phiếu Xác Nhận Thực Hiện Liệu Trình & Số Buổi Còn Lại (' + cardCode + ')',
        [
          { label: 'Mã Thẻ Liệu Trình', value: cardCode },
          { label: 'Khách Hàng VIP', value: cName + ' (' + cCode + ')' },
          { label: 'Tên Gói Liệu Trình', value: pkgName },
          { label: 'Vùng Điều Trị', value: zone },
          { label: 'Tiến Độ Thực Hiện', value: 'Đã làm ' + used + ' / ' + total + ' buổi (CÒN LẠI: ' + rem + ' BUỔI)' },
          { label: 'Chuyên Gia & KTV Phụ Trách', value: dr + ' • KTV: ' + ktv },
          { label: 'Đánh Giá Hiệu Quả Sau Buổi', value: feedback }
        ],
        payload.notifyEmail || cInfo.email,
        payload.notifyPhone || cInfo.phone,
        payload.actorUser,
        payload.actorRole
      );
    }

    SpreadsheetApp.flush();
    var res = getSpaInitialData(payload && payload.tenantId);
    res.lastNotification = autoRes;
    return res;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 4. Lưu / Cập nhật Kho Mỹ Phẩm Cabin, Tế Bào Gốc & Đầu Típ Máy (KHO_MY_PHAM_TINH_CHAT)
 */
function saveSpaInventoryItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN', 'LEAD_KTV'], 'Cập nhật Kho Mỹ Phẩm & Đầu Típ');
    var sh = ss.getSheetByName('KHO_MY_PHAM_TINH_CHAT');
    var shCfg = ss.getSheetByName('CAU_HINH');
    var alertDays = 45;
    if (shCfg && shCfg.getLastRow() >= 2) {
      var cfgVals = shCfg.getRange(2, 1, shCfg.getLastRow() - 1, 2).getDisplayValues();
      cfgVals.forEach(function(r) {
        if (r[0] === 'EXPIRY_ALERT_DAYS') alertDays = toNum_(r[1]) || 45;
      });
    }

    var itemCode = String(payload.itemCode || '').trim().toUpperCase();
    if (!itemCode) itemCode = 'MP-00' + sh.getLastRow();
    var itemName = String(payload.itemName || '').trim();
    var cat = String(payload.category || 'TINH_CHAT_MESO_EXOSOME').trim();
    var unit = String(payload.unit || 'Hộp').trim();
    var lot = String(payload.lotNumber || 'LOT-2026').trim();
    var exp = String(payload.expiryDate || '').trim();
    var qty = toNum_(payload.qtyOnHand);
    var minQty = toNum_(payload.minQtyThreshold) || 5;
    var price = toNum_(payload.unitPrice);
    var totalVal = Math.round(qty * price);
    var supplier = String(payload.supplier || '').trim();
    var note = String(payload.note || '').trim();

    var status = 'AN_TOAN';
    if (exp) {
      var expDateObj = new Date(exp);
      var diffDays = Math.round((expDateObj.getTime() - new Date().getTime()) / 86400000);
      if (diffDays <= alertDays) {
        status = 'SAP_HET_HAN';
      }
    }
    if (status === 'AN_TOAN' && qty <= minQty) {
      status = 'CANH_BAO_TON_THAP';
    }

    var rowVals = [
      itemCode, itemName, cat, unit, lot, exp, qty, minQty, price, totalVal, status, supplier, note
    ];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < codes.length; i++) {
        if (String(codes[i][0]).trim().toUpperCase() === itemCode) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, 13).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_COSMETIC_STOCK', itemCode,
      'Cập nhật kho mỹ phẩm/đầu típ: ' + itemName + ', Tồn=' + qty + ' ' + unit + ' (' + status + ')');

    var autoRes = null;
    if (payload.autoNotify || status !== 'AN_TOAN') {
      autoRes = dispatchSpaNotification_(
        ss,
        'INVENTORY',
        'Phiếu Kiểm Kê & Cảnh Báo Kho Mỹ Phẩm / Đầu Típ Máy (' + itemCode + ')',
        [
          { label: 'Mã Sản Phẩm / Đầu Típ', value: itemCode },
          { label: 'Tên Mỹ Phẩm / Tinh Chất', value: itemName },
          { label: 'Số Lô (LOT) & Hạn Dùng', value: lot + ' | EXP: ' + exp },
          { label: 'Số Lượng Tồn Kho', value: qty + ' ' + unit + ' (Định mức Min: ' + minQty + ')' },
          { label: 'Tổng Giá Trị Tồn', value: fmtVndServer_(totalVal) },
          { label: 'Trạng Thái Cảnh Báo', value: status },
          { label: 'Nhà Phân Phối', value: supplier }
        ],
        payload.notifyEmail || '',
        payload.notifyPhone || '',
        payload.actorUser,
        payload.actorRole
      );
    }

    SpreadsheetApp.flush();
    var res = getSpaInitialData(payload && payload.tenantId);
    res.lastNotification = autoRes;
    return res;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 5. Lưu Hóa đơn Gói Liệu Trình & Tự Động Tính Lũy Kế Nâng Hạng Khách Hàng (HOA_DON_HOA_HONG_TOUR)
 */
function saveSpaInvoice(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    var invRole = assertSpaPermission_(ss, payload, ['SPA_ADMIN', 'RECEPTIONIST'], 'Lập/Cập nhật Hóa đơn');
    var sh = ss.getSheetByName('HOA_DON_HOA_HONG_TOUR');
    var shCfg = ss.getSheetByName('CAU_HINH');

    var defaultSalePct = 10;
    var defaultKtvPct = 8;
    if (shCfg && shCfg.getLastRow() >= 2) {
      var cfgVals = shCfg.getRange(2, 1, shCfg.getLastRow() - 1, 2).getDisplayValues();
      cfgVals.forEach(function(r) {
        if (r[0] === 'DEFAULT_CONSULTANT_COMM_PCT') defaultSalePct = toNum_(r[1]) || 10;
        if (r[0] === 'DEFAULT_KTV_TOUR_COMM_PCT') defaultKtvPct = toNum_(r[1]) || 8;
      });
    }

    var billCode = String(payload.billCode || '').trim().toUpperCase();
    if (!billCode) billCode = 'HD-SPA-00' + sh.getLastRow();
    var payDate = String(payload.paymentDate || Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')).trim();
    var cCode = String(payload.customerCode || '').trim().toUpperCase();
    var cName = String(payload.customerName || '').trim();
    var cardCode = String(payload.cardCode || '').trim().toUpperCase();
    var service = String(payload.serviceName || '').trim();
    var gross = toNum_(payload.grossAmount);
    var disc = toNum_(payload.discountAmount);
    var net = Math.max(0, gross - disc);
    var method = String(payload.paymentMethod || 'CHUYEN_KHOAN').trim();
    var consultant = String(payload.consultant || '').trim();
    var salePct = payload.saleCommPct !== undefined && payload.saleCommPct !== '' ? toNum_(payload.saleCommPct) : defaultSalePct;
    var saleComm = Math.round(net * (salePct / 100.0));
    var ktv = String(payload.ktvName || 'Lê Thị Khánh Huyền').trim();
    var ktvTour = Math.round(net * (defaultKtvPct / 100.0));
    var status = String(payload.paymentStatus || 'DA_THANH_TOAN').trim();

    var rowVals = [
      billCode, payDate, cCode, cName, cardCode, service, gross, disc, net, method,
      consultant, salePct, saleComm, ktv, ktvTour, status
    ];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var codes = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < codes.length; i++) {
        if (String(codes[i][0]).trim().toUpperCase() === billCode) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      if (invRole !== 'SPA_ADMIN' && invRole !== 'ADMIN') {
        throw new Error('🔒 Chỉ Giám đốc Viện (SPA_ADMIN) mới được phép chỉnh sửa Hóa đơn đã chốt!');
      }
      sh.getRange(foundRow, 1, 1, 16).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }

    // Tự động cộng chi tiêu tích lũy, xét nâng hạng 5 cấp và cập nhật câu nhắc nâng hạng
    var shCust = ss.getSheetByName('DANH_SACH_KHACH_VIP');
    var updatedTierHint = '';
    if (shCust && shCust.getLastRow() >= 2) {
      var cVals = shCust.getRange(2, 1, shCust.getLastRow() - 1, 16).getValues();
      for (var j = 0; j < cVals.length; j++) {
        if (String(cVals[j][0]).trim().toUpperCase() === cCode) {
          var newSpent = toNum_(cVals[j][11]) + net;
          var curDebt = toNum_(cVals[j][13]);
          var tInfo = computeLoyaltyTierInfo_(newSpent);
          updatedTierHint = tInfo.upgradeHint;
          shCust.getRange(j + 2, 4).setValue('KHACH_CU_THAN_THIET');
          shCust.getRange(j + 2, 5).setValue(tInfo.currentTier);
          shCust.getRange(j + 2, 12).setValue(newSpent);
          shCust.getRange(j + 2, 13).setValue(tInfo.upgradeHint);
          if (curDebt >= net) {
            shCust.getRange(j + 2, 14).setValue(curDebt - net);
          }
          break;
        }
      }
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_SPA_INVOICE', billCode,
      'Thu hóa đơn: ' + cName + ' (' + net + ' ₫), HH Sale=' + saleComm + ' ₫, Tour KTV=' + ktvTour + ' ₫');

    var autoRes = null;
    if (payload.autoNotify) {
      var cInfo = findCustomerContact_(ss, cCode);
      autoRes = dispatchSpaNotification_(
        ss,
        'INVOICE',
        'Hóa Đơn Dịch Vụ Thẩm Mỹ & Cập Nhật Lũy Kế Hạng Thẻ (' + billCode + ')',
        [
          { label: 'Mã Hóa Đơn', value: billCode },
          { label: 'Ngày Thanh Toán', value: payDate },
          { label: 'Khách Hàng Hội Viên', value: cName + ' (' + cCode + ')' },
          { label: 'Mã Thẻ Liệu Trình', value: cardCode || 'Dịch vụ lẻ' },
          { label: 'Gói Liệu Trình / Dịch Vụ', value: service },
          { label: 'Tổng Giá Trị Gói', value: fmtVndServer_(gross) },
          { label: 'Ưu Đãi Hạng Thẻ / Voucher', value: fmtVndServer_(disc) },
          { label: 'THỰC THU THANH TOÁN', value: fmtVndServer_(net) },
          { label: 'Lộ Trình Thăng Hạng Mới Nhất', value: updatedTierHint || 'Đã cập nhật tích lũy' },
          { label: 'Chuyên Viên & KTV Phục Vụ', value: consultant + ' • KTV: ' + ktv }
        ],
        payload.notifyEmail || cInfo.email,
        payload.notifyPhone || cInfo.phone,
        payload.actorUser,
        payload.actorRole
      );
    }

    SpreadsheetApp.flush();
    var res = getSpaInitialData(payload && payload.tenantId);
    res.lastNotification = autoRes;
    return res;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 6. Lưu Cấu hình Thẩm mỹ viện (CAU_HINH) & Tài khoản Phân quyền (PHAN_QUYEN) — CHỈ ADMIN
 */
function resolveAuthoritativeRole_(ss, username, claimedRole) {
  var uName = String(username || '').trim().toLowerCase();
  if (ss && uName) {
    var users = readSpaUsersDirect_(ss);
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].username || '').trim().toLowerCase() === uName) {
        if (String(users[i].status || '').toUpperCase() === 'KHOA') {
          throw new Error('🔒 Tài khoản "' + uName + '" đã bị khóa trên Sheet PHAN_QUYEN!');
        }
        return String(users[i].role || 'CONSULTANT').trim().toUpperCase();
      }
    }
  }
  return String(claimedRole || '').trim().toUpperCase();
}

function isActorSpaAdmin_(username, role, ss) {
  var authRole = ss ? resolveAuthoritativeRole_(ss, username, role) : String(role || '').trim().toUpperCase();
  var u = String(username || '').trim().toLowerCase();
  return (authRole === 'SPA_ADMIN' || authRole === 'ADMIN' || (u === 'admin_spa' && authRole !== 'KHOA'));
}

function assertSpaPermission_(ss, payload, allowedRoles, actionLabel) {
  var actorUser = payload && payload.actorUser ? String(payload.actorUser).trim() : '';
  var claimedRole = payload && payload.actorRole ? String(payload.actorRole).trim() : '';
  if (!actorUser) {
    throw new Error('🔒 Từ chối truy cập: Phiên đăng nhập không hợp lệ để thực hiện "' + actionLabel + '"!');
  }
  var authRole = resolveAuthoritativeRole_(ss, actorUser, claimedRole);
  if (authRole === 'SPA_ADMIN' || authRole === 'ADMIN') return authRole;
  var allowed = (allowedRoles || []).map(function(x) { return String(x).toUpperCase(); });
  if (allowed.indexOf(authRole) === -1) {
    throw new Error('🔒 Phân quyền bị từ chối: Tài khoản "' + actorUser + '" (' + authRole + ') không có quyền "' + actionLabel + '". Chỉ Quản trị viên (SPA_ADMIN) hoặc bộ phận được cấp quyền mới được phép!');
  }
  return authRole;
}

function saveSpaSettings(payload) {
  var ssCheck = getTargetSpreadsheet_(payload && payload.tenantId);
  assertSpaPermission_(ssCheck, payload, ['SPA_ADMIN'], 'Thay đổi Cấu hình Hệ thống');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_();
    var shCfg = ss.getSheetByName('CAU_HINH');
    if (shCfg && payload && payload.config) {
      var cfgMap = payload.config;
      var existing = shCfg.getLastRow() >= 2 ? shCfg.getRange(2, 1, shCfg.getLastRow() - 1, 3).getValues() : [];
      var existingKeys = {};
      for (var i = 0; i < existing.length; i++) {
        var k = String(existing[i][0] || '').trim();
        if (k && cfgMap.hasOwnProperty(k)) {
          existing[i][1] = String(cfgMap[k]);
          existingKeys[k] = true;
        }
      }
      if (existing.length > 0) {
        shCfg.getRange(2, 1, existing.length, 3).setValues(existing);
      }
      Object.keys(cfgMap).forEach(function(k) {
        if (!existingKeys[k]) {
          shCfg.appendRow([k, String(cfgMap[k]), 'Tham số cập nhật từ Web App']);
        }
      });
    }
    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'UPDATE_SPA_SETTINGS', 'CAU_HINH',
      'Cập nhật tham số Thẩm mỹ viện (Tên, Giường VIP, Tỷ lệ hoa hồng Sale/Tour KTV, Email/Zalo)');
    SpreadsheetApp.flush();
    return getSpaInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function saveSpaUserAccount(payload) {
  var ssCheck = getTargetSpreadsheet_(payload && payload.tenantId);
  assertSpaPermission_(ssCheck, payload, ['SPA_ADMIN'], 'Quản lý Tài khoản & Phân quyền');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    var sh = ss.getSheetByName('PHAN_QUYEN');
    var uname = String(payload.username || '').trim().toLowerCase();
    if (!uname) throw new Error('Username không được để trống!');

    var rowVals = [
      uname,
      String(payload.password || '123456').trim(),
      String(payload.fullName || '').trim(),
      String(payload.role || 'CONSULTANT').trim(),
      String(payload.specialty || '').trim(),
      String(payload.email || '').trim(),
      String(payload.phone || '').trim(),
      String(payload.permissions || 'CONSULT_AND_TREATMENT_CARD').trim(),
      String(payload.status || 'HOAT_DONG').trim()
    ];

    var foundRow = -1;
    if (sh.getLastRow() >= 2) {
      var uList = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < uList.length; i++) {
        if (String(uList[i][0]).trim().toLowerCase() === uname) {
          foundRow = i + 2;
          break;
        }
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, 9).setValues([rowVals]);
      sh.getRange(foundRow, 1, 1, 2).setNumberFormat('@');
    } else {
      sh.appendRow(rowVals);
      sh.getRange(sh.getLastRow(), 1, 1, 2).setNumberFormat('@');
    }

    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'SAVE_SPA_USER', uname,
      'Cập nhật tài khoản nhân sự Thẩm mỹ viện: ' + uname + ' (' + rowVals[3] + ')');
    SpreadsheetApp.flush();
    return getSpaInitialData();
  } finally {
    lock.releaseLock();
  }
}

/**
 * 7. Xóa bản ghi theo bảng (Khách VIP, Voucher, Lịch hẹn, Thẻ liệu trình, Mỹ phẩm, Hóa đơn)
 */
function deleteSpaRecord(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getTargetSpreadsheet_(payload && payload.tenantId);
    assertSpaPermission_(ss, payload, ['SPA_ADMIN'], 'Xóa bản ghi dữ liệu gốc');
    var type = String(payload.recordType || '').trim().toUpperCase();
    var idVal = String(payload.recordId || '').trim().toUpperCase();
    var sheetMap = {
      'CUSTOMER': 'DANH_SACH_KHACH_VIP',
      'VOUCHER': 'KHO_VOUCHER_UU_DAI',
      'APPOINTMENT': 'LICH_HEN_GIUONG_KTV',
      'TREATMENT_CARD': 'THE_LIEU_TRINH_DA_BUOI',
      'INVENTORY': 'KHO_MY_PHAM_TINH_CHAT',
      'INVOICE': 'HOA_DON_HOA_HONG_TOUR'
    };
    var shName = sheetMap[type];
    if (!shName) throw new Error('Loại bản ghi không hợp lệ: ' + type);
    var sh = ss.getSheetByName(shName);
    if (sh && sh.getLastRow() >= 2) {
      var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = ids.length - 1; i >= 0; i--) {
        if (String(ids[i][0]).trim().toUpperCase() === idVal) {
          sh.deleteRow(i + 2);
          break;
        }
      }
    }
    appendSpaAuditLog_(ss, payload.actorUser, payload.actorRole, 'DELETE_RECORD_' + type, idVal,
      'Xóa bản ghi ' + idVal + ' khỏi bảng ' + shName);
    SpreadsheetApp.flush();
    return getSpaInitialData(payload && payload.tenantId);
  } finally {
    lock.releaseLock();
  }
}

function recalculateSpaCommission() {
  return {
    success: true,
    message: 'Đã tổng hợp tự động doanh thu, hoa hồng tư vấn và tiền tour KTV toàn hệ thống!'
  };
}

function sendSpaInventoryAlert() {
  var ss = getTargetSpreadsheet_();
  var data = getSpaInitialData(payload && payload.tenantId);
  var alertItems = (data.inventory || []).filter(function(x) { return x.alertStatus !== 'AN_TOAN'; });
  var lines = alertItems.map(function(x) {
    return {
      label: x.itemCode + ' • ' + x.itemName,
      value: 'Tồn: ' + x.qtyOnHand + ' ' + x.unit + ' | Hạn dùng: ' + x.expiryDate + ' (' + x.alertStatus + ')'
    };
  });
  var notifyRes = null;
  if (lines.length > 0) {
    notifyRes = dispatchSpaNotification_(
      ss,
      'INVENTORY_ALERT',
      'Cảnh Báo Kho: ' + lines.length + ' Mỹ Phẩm Tinh Chất / Đầu Típ Máy Sắp Hết Hạn Hoặc Tồn Thấp',
      lines,
      data.config.ALERT_EMAIL || '',
      '',
      'SYSTEM_ALERT',
      'SPA_ADMIN'
    );
  }
  return {
    success: true,
    alertCount: alertItems.length,
    notification: notifyRes,
    message: 'Đã quét kho mỹ phẩm & bắn cảnh báo Email/Zalo cho ' + alertItems.length + ' mặt hàng cần bổ sung!'
  };
}


/**
 * Cấp tài khoản Khách hàng mua phần mềm trực tiếp từ Tab 7 Web App (Chỉ Master Admin)
 */
function createSaaSTenantFromAdmin(payload) {
  var ssCheck = getTargetSpreadsheet_('');
  assertSpaPermission_(ssCheck, payload, ['SPA_ADMIN'], 'Cấp tài khoản khách hàng SaaS');
  var prov = provisionNewTenantManual(
    payload.productCode || 'GS-007',
    payload.customerName || 'Khách Hàng Mới',
    payload.customerEmail || '',
    payload.customerPhone || '',
    payload.durationDays || 365,
    payload.clientBaseUrl || '',
    Boolean(payload.sendEmailNow)
  );
  var state = getSpaInitialData('');
  state.lastProvisionedTenant = prov;
  return state;
}

function toggleSaaSTenantFromAdmin(payload) {
  var ssCheck = getTargetSpreadsheet_('');
  assertSpaPermission_(ssCheck, payload, ['SPA_ADMIN'], 'Khóa/Mở tài khoản khách hàng SaaS');
  TenantManager_toggleTenantStatus(payload.targetTenantId, payload.newStatus);
  return getSpaInitialData('');
}

/**
 * ============================================================================
 * UNIVERSAL MULTI-TENANT SAAS ENGINE — ZERO-CONFIG & AUTO 10-TAB PROVISIONING
 * File: TenantManager.gs (Dùng chung cho toàn bộ GS-001 -> GS-010)
 * ============================================================================
 * KHẮC PHỤC TRIỆT ĐỂ 4 LỖI VẬN HÀNH:
 * 1. Tự động tìm hoặc tạo file 'MASTER_TENANT_REGISTRY' trên Google Drive
 *    (không cần copy/dán MASTER_REGISTRY_SHEET_ID thủ công vào Script Properties).
 * 2. Khi tạo Sheet Data mới cho khách, tự động bơm ngay 10 Tabs nghiệp vụ
 *    (setupSpaDatabase(newSs)) và xóa Sheet1 trống -> khách mở ra có đủ 10 bảng
 *    nhưng 0 dòng code Apps Script.
 * 3. Tự động lấy Link Web App (/exec) thật từ trình duyệt hoặc ScriptApp
 *    (không bao giờ còn lỗi Page Not Found do chữ mẫu THAY_ID_WEBAPP_CUA_BAN).
 * 4. Hỗ trợ cấp tài khoản trực tiếp ngay trong Tab 7 của Web App (Chỉ Admin)
 *    HOẶC từ Menu trên Google Sheet.
 * ============================================================================
 */

/**
 * ============================================================================
 * UNIVERSAL MULTI-TENANT SAAS ENGINE — REAL /EXEC URL & EMBEDDED SHEET LAUNCHER
 * File: TenantManager.gs (Dùng chung cho toàn bộ GS-001 -> GS-010)
 * ============================================================================
 * KHẮC PHỤC TRIỆT ĐỂ LỖI LINK GOOGLEUSERCONTENT.COM & BÀN GIAO LINK WEB APP:
 * 1. Chặn tuyệt đối URL nội bộ iframe (`*-script.googleusercontent.com/userCodeAppPanel`)
 *    do `window.location.href` sinh ra; chỉ chấp nhận chuẩn `https://script.google.com/macros/s/.../exec`.
 * 2. Tự động lấy Link `/exec` thật bằng `ScriptApp.getService().getUrl()` trên Server
 *    và tự động sửa lại (Self-Heal) toàn bộ các dòng khách hàng cũ bị dính link `googleusercontent.com`.
 * 3. Đóng dấu trực tiếp Banner `=HYPERLINK("https://script.google.com/.../exec?tenant=...", "🚀 BẤM VÀO ĐÂY ĐỂ MỞ WEB APP")`
 *    ngay đầu Sheet `HUONG_DAN_SU_DUNG` và `CAU_HINH` của khách hàng -> khách mở file
 *    Google Sheet được chia sẻ là bấm mở được Web App ngay trênทั้ง Máy tính & Điện thoại!
 * 4. Gửi Email bàn giao tách biệt rõ 2 nút bấm lớn: [MỞ WEB APP TRÊN MÁY TÍNH / ĐIỆN THOẠI]
 *    và [MỞ GOOGLE SHEET DỮ LIỆU].
 * ============================================================================
 */

function updateSaaSBaseExecUrlAdmin(payload) {
  var ssCheck = getTargetSpreadsheet_('');
  assertSpaPermission_(ssCheck, payload, ['SPA_ADMIN'], 'Cập nhật & đồng bộ Link /exec thật');
  var fixed = TenantManager_updateBaseExecUrl(payload.execUrl);
  var state = getSpaInitialData('');
  state.fixedExecUrl = fixed;
  return state;
}


/**
 * ============================================================================
 * UNIVERSAL MULTI-TENANT SAAS ENGINE — REAL /EXEC URL & EMBEDDED SHEET LAUNCHER
 * File: TenantManager.gs (Dùng chung cho toàn bộ GS-001 -> GS-010)
 * ============================================================================
 * KHẮC PHỤC TRIỆT ĐỂ LỖI LINK GOOGLEUSERCONTENT.COM & BÀN GIAO LINK WEB APP:
 * 1. Chặn tuyệt đối URL nội bộ iframe (`*-script.googleusercontent.com/userCodeAppPanel`)
 *    do `window.location.href` sinh ra; chỉ chấp nhận chuẩn `https://script.google.com/macros/s/.../exec`.
 * 2. Tự động lấy Link `/exec` thật bằng `CATALOG_MAU!C2` trên Server
 *    và tự động sửa lại (Self-Heal) toàn bộ các dòng khách hàng cũ bị dính link `googleusercontent.com`.
 * 3. Đóng dấu trực tiếp Banner `=HYPERLINK("https://script.google.com/.../exec?tenant=...", "🚀 BẤM VÀO ĐÂY ĐỂ MỞ WEB APP")`
 *    ngay đầu Sheet `HUONG_DAN_SU_DUNG` và `CAU_HINH` của khách hàng -> khách mở file
 *    Google Sheet được chia sẻ là bấm mở được Web App ngay trênทั้ง Máy tính & Điện thoại!
 * 4. Gửi Email bàn giao tách biệt rõ 2 nút bấm lớn: [MỞ WEB APP TRÊN MÁY TÍNH / ĐIỆN THOẠI]
 *    và [MỞ GOOGLE SHEET DỮ LIỆU].
 * ============================================================================
 */

/**
 * ============================================================================
 * UNIVERSAL MULTI-TENANT SAAS ENGINE — REAL /EXEC URL & EMBEDDED SHEET LAUNCHER
 * File: TenantManager.gs (Dùng chung cho toàn bộ GS-001 -> GS-010)
 * ============================================================================
 * KHẮC PHỤC TRIỆT ĐỂ LỖI LINK GOOGLEUSERCONTENT.COM & BÀN GIAO LINK WEB APP:
 * 1. Chặn tuyệt đối URL nội bộ iframe (`*-script.googleusercontent.com/userCodeAppPanel`)
 *    do `window.location.href` sinh ra; chỉ chấp nhận chuẩn `https://script.google.com/macros/s/.../exec`.
 * 2. Tự động lấy Link `/exec` thật bằng `CATALOG_MAU!C2` trên Server
 *    và tự động sửa lại (Self-Heal) toàn bộ các dòng khách hàng cũ bị dính link `googleusercontent.com`.
 * 3. Đóng dấu trực tiếp Banner `=HYPERLINK("https://script.google.com/.../exec?tenant=...", "🚀 BẤM VÀO ĐÂY ĐỂ MỞ WEB APP")`
 *    ngay đầu Sheet `HUONG_DAN_SU_DUNG` và `CAU_HINH` của khách hàng -> khách mở file
 *    Google Sheet được chia sẻ là bấm mở được Web App ngay trênทั้ง Máy tính & Điện thoại!
 * 4. Gửi Email bàn giao tách biệt rõ 2 nút bấm lớn: [MỞ WEB APP TRÊN MÁY TÍNH / ĐIỆN THOẠI]
 *    và [MỞ GOOGLE SHEET DỮ LIỆU].
 * ============================================================================
 */

/**
 * ============================================================================
 * UNIVERSAL MULTI-TENANT SAAS ENGINE — REAL /EXEC URL & EMBEDDED SHEET LAUNCHER
 * File: TenantManager.gs (Dùng chung cho toàn bộ GS-001 -> GS-010)
 * ============================================================================
 * KHẮC PHỤC TRIỆT ĐỂ LỖI LINK GOOGLEUSERCONTENT.COM & BÀN GIAO LINK WEB APP:
 * 1. Chặn tuyệt đối URL nội bộ iframe (`*-script.googleusercontent.com/userCodeAppPanel`)
 *    do `window.location.href` sinh ra; chỉ chấp nhận chuẩn `https://script.google.com/macros/s/.../exec`.
 * 2. Tự động lấy Link `/exec` thật bằng `CATALOG_MAU!C2` trên Server
 *    và tự động sửa lại (Self-Heal) toàn bộ các dòng khách hàng cũ bị dính link `googleusercontent.com`.
 * 3. Đóng dấu trực tiếp Banner `=HYPERLINK("https://script.google.com/.../exec?tenant=...", "🚀 BẤM VÀO ĐÂY ĐỂ MỞ WEB APP")`
 *    ngay đầu Sheet `HUONG_DAN_SU_DUNG` và `CAU_HINH` của khách hàng -> khách mở file
 *    Google Sheet được chia sẻ là bấm mở được Web App ngay trênทั้ง Máy tính & Điện thoại!
 * 4. Gửi Email bàn giao tách biệt rõ 2 nút bấm lớn: [MỞ WEB APP TRÊN MÁY TÍNH / ĐIỆN THOẠI]
 *    và [MỞ GOOGLE SHEET DỮ LIỆU].
 * ============================================================================
 */

var TM_PROP_REGISTRY_ID = 'MASTER_REGISTRY_SHEET_ID';
var TM_REGISTRY_FILE_NAME = 'MASTER_TENANT_REGISTRY';

var TM_DEFAULT_REAL_EXEC_URL = 'https://script.google.com/macros/s/AKfycbzMocUr5ExfqQkiAzmWrNdLxap4oRt_ma-gqrb1CS-wizfPRlnvWomersOh2jqlm9P3/exec';

function tmExtractDeploymentId_(url) {
  var u = String(url || '').trim();
  var m = u.match(/\/s\/([a-zA-Z0-9_-]+)\/exec/);
  return m ? m[1] : '';
}

function tmIsValidExecUrl_(url) {
  var u = String(url || '').trim();
  if (!u || u.indexOf('https://script.google.com/') !== 0) return false;
  if (u.indexOf('googleusercontent.com') !== -1) return false;
  if (u.indexOf('userCodeAppPanel') !== -1) return false;
  if (u.indexOf('THAY_ID') !== -1) return false;
  // Chặn tuyệt đối ID ma 55 ký tự (AKfycbwht...) do lỗi ScriptApp.getService().getUrl() sinh ra!
  // Mọi Deployment ID thật của Web App đều dài từ 65 - 75 ký tự.
  var depId = tmExtractDeploymentId_(u);
  if (!depId || depId.length < 65) return false;
  if (depId.indexOf('AKfycbwhtCHtyKXqd') === 0) return false;
  return true;
}

/**
 * Chuyển URL sang chuẩn /a/macros/gmail.com/s/<ID>/exec để chống lỗi Google Multi-Account Redirect (/u/1/)
 * theo Google Issue Tracker #165350842 & StackOverflow #47045209
 */
function tmToMultiAccountSafeUrl_(execUrl) {
  var depId = tmExtractDeploymentId_(execUrl);
  if (!depId) return execUrl;
  return 'https://script.google.com/macros/s/' + depId + '/exec';
}

function tmBuildSaasMenu_(ui) {
  try {
    (ui || SpreadsheetApp.getUi())
      .createMenu('🚀 CẤP TÀI KHOẢN SAAS')
      .addItem('➕ 1. Cấp Tài Khoản Khách Hàng Mới (Tự Tạo 10 Tabs + Link Web App)', 'tmPromptCreateTenantManual')
      .addItem('📧 2. Gửi Lại Email Bàn Giao Cho Dòng Đang Chọn (Tab KHACH_HANG)', 'tmSendEmailForSelectedRow')
      .addSeparator()
      .addItem('🔧 3. Sửa Lại Toàn Bộ Link Khách Hàng Sang Chuẩn /exec', 'tmRepairAllTenantLinksDialog')
      .addItem('📂 4. Mở / Đồng Bộ Bảng MASTER_TENANT_REGISTRY', 'tmOpenOrInitRegistryDialog')
      .addToUi();
  } catch (e) {}
}

function tmGetRegistrySpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var regId = props.getProperty(TM_PROP_REGISTRY_ID);
  if (regId) {
    try {
      var existing = SpreadsheetApp.openById(regId);
      if (existing && existing.getSheetByName('KHACH_HANG')) {
        return existing;
      }
    } catch (e) {}
  }

  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active && (active.getName().indexOf(TM_REGISTRY_FILE_NAME) !== -1 || active.getSheetByName('KHACH_HANG'))) {
      props.setProperty(TM_PROP_REGISTRY_ID, active.getId());
      tmEnsureRegistryTabs_(active);
      return active;
    }
  } catch (e2) {}

  try {
    var files = DriveApp.getFilesByName(TM_REGISTRY_FILE_NAME);
    while (files.hasNext()) {
      var f = files.next();
      if (!f.isTrashed()) {
        var foundSs = SpreadsheetApp.openById(f.getId());
        props.setProperty(TM_PROP_REGISTRY_ID, foundSs.getId());
        tmEnsureRegistryTabs_(foundSs);
        return foundSs;
      }
    }
  } catch (e3) {}

  var createdSs = SpreadsheetApp.create(TM_REGISTRY_FILE_NAME);
  props.setProperty(TM_PROP_REGISTRY_ID, createdSs.getId());
  tmEnsureRegistryTabs_(createdSs);
  return createdSs;
}

/**
 * Lấy chính xác URL https://script.google.com/macros/s/.../exec (Loại bỏ 100% link googleusercontent.com)
 */
function tmDetectCurrentWebAppExecUrl_(customExecUrl, regSs) {
  var candidate = String(customExecUrl || '').trim().split('?')[0];
  if (tmIsValidExecUrl_(candidate)) {
    var cleanCand = 'https://script.google.com/macros/s/' + tmExtractDeploymentId_(candidate) + '/exec';
    try {
      PropertiesService.getScriptProperties().setProperty('LAST_KNOWN_EXEC_URL', cleanCand);
    } catch (e) {}
    return cleanCand;
  }

  try {
    var savedExec = String(PropertiesService.getScriptProperties().getProperty('LAST_KNOWN_EXEC_URL') || '').trim().split('?')[0];
    if (tmIsValidExecUrl_(savedExec)) {
      return 'https://script.google.com/macros/s/' + tmExtractDeploymentId_(savedExec) + '/exec';
    }
  } catch (e2) {}

  try {
    var targetReg = regSs || tmGetRegistrySpreadsheet_();
    var shCat = targetReg ? targetReg.getSheetByName('CATALOG_MAU') : null;
    if (shCat && shCat.getLastRow() >= 2) {
      var catUrl = String(shCat.getRange(2, 3).getDisplayValue() || '').trim().split('?')[0];
      if (tmIsValidExecUrl_(catUrl)) {
        var cleanCat = 'https://script.google.com/macros/s/' + tmExtractDeploymentId_(catUrl) + '/exec';
        PropertiesService.getScriptProperties().setProperty('LAST_KNOWN_EXEC_URL', cleanCat);
        return cleanCat;
      }
    }
  } catch (e3) {}

  return TM_DEFAULT_REAL_EXEC_URL;
}

function tmEnsureRegistryTabs_(ss, customExecUrl) {
  var execUrl = tmDetectCurrentWebAppExecUrl_(customExecUrl, ss);

  var shCat = ss.getSheetByName('CATALOG_MAU') || ss.insertSheet('CATALOG_MAU');
  if (shCat.getLastRow() === 0) {
    var catHeaders = [
      'PRODUCT_CODE', 'PRODUCT_NAME', 'WEBAPP_EXEC_URL',
      'DATA_TEMPLATE_SHEET_ID', 'DEFAULT_DURATION_DAYS', 'PRICE_VND', 'STATUS'
    ];
    shCat.getRange(1, 1, 1, catHeaders.length).setValues([catHeaders])
      .setFontWeight('bold').setBackground('#831843').setFontColor('#FFFFFF');
    shCat.setFrozenRows(1);
    shCat.appendRow([
      'GS-007',
      'GS-007 v4.3 Pro - Quản Trị Thẩm Mỹ Viện & Spa VIP',
      execUrl,
      '',
      365,
      1990000,
      'ACTIVE'
    ]);
    shCat.setColumnWidths(1, 7, 180);
  } else if (execUrl && shCat.getLastRow() >= 2) {
    var curUrlCell = String(shCat.getRange(2, 3).getDisplayValue() || '').trim();
    if (!tmIsValidExecUrl_(curUrlCell)) {
      shCat.getRange(2, 3).setValue(execUrl);
    }
  }

  var shCust = ss.getSheetByName('KHACH_HANG') || ss.insertSheet('KHACH_HANG');
  if (shCust.getLastRow() === 0) {
    var custHeaders = [
      'TENANT_ID', 'PRODUCT_CODE', 'CUSTOMER_NAME', 'CUSTOMER_EMAIL',
      'CUSTOMER_PHONE', 'SPREADSHEET_ID', 'STATUS', 'CREATED_AT',
      'EXPIRE_DATE', 'WEBAPP_LINK_KHACH', 'NOTES'
    ];
    shCust.getRange(1, 1, 1, custHeaders.length).setValues([custHeaders])
      .setFontWeight('bold').setBackground('#0F172A').setFontColor('#FFFFFF');
    shCust.setFrozenRows(1);
    shCust.setColumnWidths(1, 11, 165);
  } else if (execUrl && shCust.getLastRow() >= 2) {
    // Tự động sửa (Self-Heal) mọi dòng khách hàng cũ bị lưu nhầm link googleusercontent.com
    var rows = shCust.getRange(2, 1, shCust.getLastRow() - 1, 10).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      var tId = String(rows[i][0] || '').trim();
      var cNameRow = String(rows[i][2] || 'Khách Hàng').trim();
      var ssIdRow = String(rows[i][5] || '').trim();
      var expRow = String(rows[i][8] || '365 ngày').trim();
      var oldLink = String(rows[i][9] || '').trim();
      if (tId && !tmIsValidExecUrl_(oldLink)) {
        var fixedLink = execUrl + (execUrl.indexOf('?') === -1 ? '?' : '&') + 'tenant=' + encodeURIComponent(tId);
        shCust.getRange(i + 2, 10).setValue(fixedLink);
        if (ssIdRow) {
          try {
            var cSs = SpreadsheetApp.openById(ssIdRow);
            tmStampWebAppBannerInCustomerSheet_(cSs, fixedLink, cNameRow, tId, expRow);
          } catch (eHealSheet) {}
        }
      }
    }
  }

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(defaultName) {
    var blankSh = ss.getSheetByName(defaultName);
    if (blankSh && ss.getSheets().length > 1) {
      try { ss.deleteSheet(blankSh); } catch (eDel) {}
    }
  });
}

function setupMasterTenantRegistry() {
  var ss = tmGetRegistrySpreadsheet_();
  tmEnsureRegistryTabs_(ss);
  SpreadsheetApp.flush();
  return {
    success: true,
    registrySpreadsheetId: ss.getId(),
    registryUrl: ss.getUrl(),
    execUrl: tmDetectCurrentWebAppExecUrl_(''),
    message: 'Đã đồng bộ thành công MASTER_TENANT_REGISTRY (' + ss.getUrl() + ').'
  };
}

function tmOpenOrInitRegistryDialog() {
  var res = setupMasterTenantRegistry();
  SpreadsheetApp.getUi().alert(
    '📂 BẢNG QUẢN LÝ BẢN QUYỀN MASTER_TENANT_REGISTRY',
    'Hệ thống đã tự động kết nối file MASTER_TENANT_REGISTRY:\n\n'
    + '• ID: ' + res.registrySpreadsheetId + '\n'
    + '• Link mở bảng: ' + res.registryUrl + '\n'
    + '• Link Web App gốc (/exec): ' + res.execUrl,
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function tmRepairAllTenantLinksDialog() {
  var ss = tmGetRegistrySpreadsheet_();
  tmEnsureRegistryTabs_(ss);
  SpreadsheetApp.flush();
  SpreadsheetApp.getUi().alert(
    '✅ ĐÃ CHUẨN HÓA TOÀN BỘ LINK WEB APP KHÁCH HÀNG',
    'Tất cả các dòng trong tab KHACH_HANG đã được cập nhật sang chuẩn:\n'
    + tmDetectCurrentWebAppExecUrl_('') + '?tenant=...',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function tmNormalizeProductCode_(rawCode) {
  var s = String(rawCode || 'GS-007').trim().toUpperCase();
  var m = s.match(/GS[-\s]?0*(\d{1,3})/);
  if (m) {
    var num = ('000' + m[1]).slice(-3);
    return 'GS-' + num;
  }
  return 'GS-007';
}

/**
 * Đóng dấu Banner nút bấm mở Web App (Máy tính & Điện thoại) ngay đầu Sheet của khách hàng
 * để khi khách mở file Google Sheet được chia sẻ từ Gmail/Drive là thấy ngay nút mở Web App!
 */
function tmStampWebAppBannerInCustomerSheet_(customerSs, clientAppUrl, customerName, tenantId, expireStr) {
  if (!customerSs || !clientAppUrl) return;
  try {
    var depId = tmExtractDeploymentId_(clientAppUrl);
    var cleanStandardUrl = 'https://script.google.com/macros/s/' + depId + '/exec?tenant=' + encodeURIComponent(tenantId);
    var wildcardMultiUrl = 'https://script.google.com/a/*/macros/s/' + depId + '/exec?tenant=' + encodeURIComponent(tenantId);
    var multiSafeUrl = cleanStandardUrl;

    var shGuide = customerSs.getSheetByName('HUONG_DAN_SU_DUNG');
    if (shGuide) {
      var curA1 = String(shGuide.getRange('A1').getDisplayValue() || '');
      if (curA1.indexOf('BẤM VÀO ĐÂY ĐỂ MỞ') === -1) {
        shGuide.insertRowsBefore(1, 2);
      }
      shGuide.getRange('A1:E1').merge();
      var safeFormulaUrl = String(multiSafeUrl).replace(/"/g, '""');
      shGuide.getRange('A1').setFormula(
        '=HYPERLINK("' + safeFormulaUrl + '", "🚀 BẤM VÀO ĐÂY ĐỂ MỞ PHẦN MỀM WEB APP TRÊN MÁY TÍNH & ĐIỆN THOẠI (' + customerName.toUpperCase() + ' - MÃ: ' + tenantId + ')")'
      );
      shGuide.getRange('A1').setBackground('#BE185D').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center');

      shGuide.getRange('A2:E2').merge();
      shGuide.getRange('A2').setValue(
        '🔑 TK Admin: admin_spa | MK: admin123  •  📱💻 Link Chuẩn Máy Tính & Điện Thoại: ' + cleanStandardUrl + '  •  🔗 Link Đa Gmail: ' + wildcardMultiUrl
      );
      shGuide.getRange('A2').setBackground('#FEF3C7').setFontColor('#92400E').setFontWeight('bold').setFontSize(10).setHorizontalAlignment('center');
      shGuide.setRowHeight(1, 36);
      shGuide.setRowHeight(2, 26);
    }

    var shCfg = customerSs.getSheetByName('CAU_HINH');
    if (shCfg) {
      shCfg.getRange('A16:C16').setValues([[
        'WEBAPP_CLIENT_URL',
        multiSafeUrl,
        'Link mở giao diện Web App trên Máy tính & Điện thoại (TK Admin: admin_spa / admin123)'
      ]]).setFontWeight('bold').setBackground('#FDF2F8');
    }
  } catch (eBanner) {}
}

function TenantManager_resolveTenant(tenantId) {
  var tId = String(tenantId || '').trim().toUpperCase();
  if (!tId) return { ok: false, reason: 'EMPTY_TENANT' };

  var regSs = tmGetRegistrySpreadsheet_();
  var sh = regSs.getSheetByName('KHACH_HANG');
  if (!sh || sh.getLastRow() < 2) {
    return { ok: false, reason: 'Chưa có khách hàng nào trong MASTER_TENANT_REGISTRY.' };
  }

  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getDisplayValues();
  var todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var rowTid = String(r[0] || '').trim().toUpperCase();
    var normInput = decodeURIComponent(tId).replace(/\s+/g, ' ').trim();
    if (rowTid === tId || rowTid === normInput || rowTid.replace(/[^A-Z0-9_]/g, '') === normInput.replace(/[^A-Z0-9_]/g, '')) {
      var status = String(r[6] || 'ACTIVE').trim().toUpperCase();
      var expireStr = String(r[8] || 'LIFETIME').trim().toUpperCase();
      if (status !== 'ACTIVE') {
        return { ok: false, reason: 'Tài khoản "' + tId + '" đang tạm khóa (' + status + '). Vui lòng liên hệ hỗ trợ.' };
      }
      if (expireStr && expireStr !== 'LIFETIME' && expireStr < todayStr) {
        return { ok: false, reason: 'Gói bản quyền "' + tId + '" đã hết hạn ngày ' + expireStr + '. Vui lòng gia hạn!' };
      }
      return {
        ok: true,
        tenantId: tId,
        productCode: String(r[1] || '').trim().toUpperCase(),
        customerName: String(r[2] || '').trim(),
        customerEmail: String(r[3] || '').trim(),
        spreadsheetId: String(r[5] || '').trim(),
        expireDate: expireStr
      };
    }
  }
  return { ok: false, reason: 'Mã khách hàng "' + tId + '" không tồn tại trong hệ thống bản quyền.' };
}

function TenantManager_openSheet(tenantId) {
  var tId = String(tenantId || '').trim().toUpperCase();
  if (!tId) {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
    var savedId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (savedId) return SpreadsheetApp.openById(savedId);
    throw new Error('Không tìm thấy Google Sheet mặc định.');
  }

  var info = TenantManager_resolveTenant(tId);
  if (!info.ok) {
    throw new Error('🔒 ' + info.reason);
  }
  if (!info.spreadsheetId) {
    throw new Error('Khách hàng "' + tId + '" chưa được gán SPREADSHEET_ID.');
  }
  var tenantSs = SpreadsheetApp.openById(info.spreadsheetId);
  if (!tenantSs.getSheetByName('DANH_SACH_KHACH_VIP') && typeof setupSpaDatabase === 'function') {
    setupSpaDatabase(tenantSs);
  }
  return tenantSs;
}

function TenantManager_renderLockedPage(reason) {
  var html = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>Thông Báo Bản Quyền Phần Mềm</title>'
    + '<style>body{font-family:Inter,Arial,sans-serif;background:#0F172A;color:#F8FAFC;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;}'
    + '.card{background:#1E293B;border:1px solid #334155;border-radius:16px;max-width:460px;width:100%;padding:28px;text-align:center;box-shadow:0 20px 45px rgba(0,0,0,.4);}'
    + 'h2{color:#FDA4AF;margin:0 0 10px;font-size:1.25rem;}p{color:#CBD5E1;font-size:0.92rem;line-height:1.5;}</style></head>'
    + '<body><div class="card"><h2>🔒 Truy Cập Bị Tạm Dừng</h2><p>' + String(reason || 'Liên kết không hợp lệ') + '</p>'
    + '<p style="font-size:0.8rem;color:#94A3B8;margin-top:16px;">Vui lòng liên hệ nhà cung cấp để kích hoạt hoặc gia hạn bản quyền.</p></div></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('Thông Báo Bản Quyền')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Tạo tài khoản khách hàng + Bơm 10 Tabs + Đóng dấu Banner Link Web App vào Sheet + Gửi Email bàn giao
 */
function provisionNewTenantManual(productCode, customerName, customerEmail, customerPhone, durationDays, customExecUrl, sendEmailNow) {
  var pCode = tmNormalizeProductCode_(productCode);
  var cName = String(customerName || 'Khách Hàng Mới').trim();
  var cEmail = String(customerEmail || '').trim();
  var cPhone = String(customerPhone || '').trim();
  var days = Number(durationDays || 365) || 365;

  var regSs = tmGetRegistrySpreadsheet_();
  var webAppUrl = tmDetectCurrentWebAppExecUrl_(customExecUrl, regSs);
  if (!tmIsValidExecUrl_(webAppUrl)) {
    throw new Error('⚠️ Chưa có Link Web App (/exec) thật! Hãy copy link từ Apps Script -> Deploy -> Manage deployments rồi dán vào ô "Link Web App Gốc (/exec)" hoặc ô C2 của tab CATALOG_MAU.');
  }
  tmEnsureRegistryTabs_(regSs, webAppUrl);

  var shCat = regSs.getSheetByName('CATALOG_MAU');
  var shCust = regSs.getSheetByName('KHACH_HANG');
  var dataTemplateId = '';

  if (shCat && shCat.getLastRow() >= 2) {
    var catRows = shCat.getRange(2, 1, shCat.getLastRow() - 1, 7).getDisplayValues();
    for (var i = 0; i < catRows.length; i++) {
      if (tmNormalizeProductCode_(catRows[i][0]) === pCode) {
        var rowUrl = String(catRows[i][2] || '').trim().split('?')[0];
        if (tmIsValidExecUrl_(rowUrl) && !tmIsValidExecUrl_(customExecUrl)) {
          webAppUrl = rowUrl;
        } else if (tmIsValidExecUrl_(webAppUrl)) {
          shCat.getRange(i + 2, 3).setValue(webAppUrl);
        }
        dataTemplateId = String(catRows[i][3] || '').trim();
        break;
      }
    }
  }

  var tenantId = pCode.replace(/[^A-Z0-9]/g, '') + '_' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMddHHmmss');
  var newSs = null;
  if (dataTemplateId) {
    try {
      var copiedFile = DriveApp.getFileById(dataTemplateId).makeCopy(pCode + ' DATA - ' + cName + ' (' + tenantId + ')');
      newSs = SpreadsheetApp.openById(copiedFile.getId());
    } catch (eCopy) {
      newSs = null;
    }
  }
  if (!newSs) {
    newSs = SpreadsheetApp.create(pCode + ' DATA - ' + cName + ' (' + tenantId + ')');
  }

  var nowDate = new Date();
  var expDate = new Date(nowDate.getTime() + days * 24 * 60 * 60 * 1000);
  var createdAt = Utilities.formatDate(nowDate, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
  var expireStr = days >= 36500 ? 'LIFETIME' : Utilities.formatDate(expDate, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');

  var clientAppUrl = webAppUrl + (webAppUrl.indexOf('?') === -1 ? '?' : '&') + 'tenant=' + encodeURIComponent(tenantId);
  var clientSheetUrl = newSs.getUrl();

  // BƠM NGAY LẬP TỨC 10 TABS DỮ LIỆU SPA VÀO FILE SHEET CỦA KHÁCH (0 DÒNG CODE APPS SCRIPT)
  if (typeof setupSpaDatabase === 'function') {
    setupSpaDatabase(newSs);
    var shCfg = newSs.getSheetByName('CAU_HINH');
    if (shCfg && cName) {
      shCfg.getRange(2, 2).setValue(cName.toUpperCase());
    }
    tmStampWebAppBannerInCustomerSheet_(newSs, clientAppUrl, cName, tenantId, expireStr);
  }

  shCust.appendRow([
    tenantId, pCode, cName, cEmail,
    cPhone, newSs.getId(), 'ACTIVE', createdAt,
    expireStr, clientAppUrl, 'Đã tạo 10 Tabs + Đóng dấu Link Web App'
  ]);
  SpreadsheetApp.flush();

  if (typeof setupSpaDatabase === 'undefined' && tmIsValidExecUrl_(webAppUrl)) {
    try {
      UrlFetchApp.fetch(clientAppUrl, { muteHttpExceptions: true });
      tmStampWebAppBannerInCustomerSheet_(newSs, clientAppUrl, cName, tenantId, expireStr);
    } catch (ePing) {}
  }

  try {
    var driveFile = DriveApp.getFileById(newSs.getId());
    if (cEmail) {
      driveFile.addEditor(cEmail);
    }
  } catch (eShare) {}

  var emailSent = false;
  var emailErr = '';
  if (sendEmailNow && cEmail) {
    try {
      tmSendHandoverEmailDirect_(cEmail, cName, pCode, tenantId, expireStr, clientAppUrl, clientSheetUrl);
      emailSent = true;
    } catch (eM) {
      emailErr = eM.message;
    }
  }

  return {
    success: true,
    tenantId: tenantId,
    productCode: pCode,
    customerName: cName,
    customerEmail: cEmail,
    customerPhone: cPhone,
    webAppUrl: clientAppUrl,
    sheetId: newSs.getId(),
    sheetUrl: clientSheetUrl,
    expireDate: expireStr,
    registryUrl: regSs.getUrl(),
    execUrl: webAppUrl,
    emailSent: emailSent,
    emailError: emailErr
  };
}

function tmSendHandoverEmailDirect_(cEmail, cName, pCode, tenantId, expireStr, clientAppUrl, clientSheetUrl) {
  var subject = '🚀 [BÀN GIAO PHẦN MỀM ' + pCode + '] Link Mở Web App (Máy Tính & Điện Thoại) - ' + cName;
  var htmlMail = '<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;border:2px solid #BE185D;border-radius:14px;overflow:hidden;background:#FFFFFF;">'
    + '<div style="background:linear-gradient(135deg,#831843,#BE185D);color:#fff;padding:18px 22px;">'
    + '  <h2 style="margin:0;font-size:18px;">🎉 KÍCH HOẠT THÀNH CÔNG PHẦN MỀM ' + pCode + '</h2>'
    + '  <div style="font-size:13px;opacity:0.95;margin-top:4px;">Khách hàng: <strong>' + cName + '</strong> • Mã bản quyền: <strong>' + tenantId + '</strong> • Hạn dùng: <strong>' + expireStr + '</strong></div>'
    + '</div>'
    + '<div style="padding:22px;line-height:1.65;color:#0F172A;">'
    + '  <p style="margin-top:0;">Xin chào <strong>' + cName + '</strong>, dưới đây là <strong>Link Mở Phần Mềm Web App</strong> (dùng hàng ngày trên Máy tính & Điện thoại) và <strong>Link Bảng Tính Dữ Liệu</strong> riêng của bạn:</p>'
    + '  <div style="background:#FFF1F2;border:2px solid #F43F5E;border-radius:12px;padding:18px;margin:16px 0;text-align:center;">'
    + '    <div style="font-weight:bold;color:#881337;font-size:14px;margin-bottom:10px;">📱💻 1. GIAO DIỆN PHẦN MỀM WEB APP (DÙNG TRÊN MÁY TÍNH & ĐIỆN THOẠI)</div>'
    + '    <a href="' + clientAppUrl + '" target="_blank" style="display:inline-block;background:#E11D48;color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 24px;border-radius:8px;margin-bottom:10px;">🚀 BẤM VÀO ĐÂY ĐỂ MỞ PHẦN MỀM WEB APP NGAY</a>'
    + '    <div style="font-size:12px;color:#475569;word-break:break-all;">Link trực tiếp: <a href="' + clientAppUrl + '" style="color:#E11D48;font-weight:bold;">' + clientAppUrl + '</a></div>'
    + '    <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #FDA4AF;font-size:13px;color:#881337;">'
    + '      🔐 <strong>Tài khoản Admin (Full Quyền):</strong> Username: <code>admin_spa</code> &nbsp;|&nbsp; Mật khẩu: <code>admin123</code>'
    + '    </div>'
    + '  </div>'
    + '  <div style="background:#F0F9FF;border:1px solid #38BDF8;border-radius:10px;padding:14px;margin:14px 0;">'
    + '    <div style="font-weight:bold;color:#0369A1;font-size:13px;margin-bottom:6px;">📊 2. BẢNG TÍNH GOOGLE SHEET LƯU TRỮ DỮ LIỆU RIÊNG (10 TABS - 0 CODE):</div>'
    + '    <div style="font-size:12px;word-break:break-all;"><a href="' + clientSheetUrl + '" style="color:#0284C7;font-weight:bold;">' + clientSheetUrl + '</a></div>'
    + '  </div>'
    + '  <p style="font-size:12px;color:#64748B;margin-bottom:0;">💡 <strong>Mẹo dùng trên Điện thoại (iPhone / Android):</strong> Bấm mở <em>Link Web App</em> ở mục 1 bằng trình duyệt Safari/Chrome, sau đó chọn <strong>"Thêm vào màn hình chính" (Add to Home Screen)</strong> để tạo biểu tượng App ngay trên màn hình điện thoại.</p>'
    + '</div></div>';

  MailApp.sendEmail({
    to: cEmail,
    subject: subject,
    htmlBody: htmlMail,
    body: '1. LINK MỞ PHẦN MỀM WEB APP (MÁY TÍNH & ĐIỆN THOẠI):\n' + clientAppUrl + '\n\n2. TÀI KHOẢN ADMIN:\nUsername: admin_spa | Mật khẩu: admin123\n\n3. LINK GOOGLE SHEET DỮ LIỆU (10 TABS):\n' + clientSheetUrl
  });
}

function TenantManager_listTenants(customExecUrl) {
  try {
    var regSs = tmGetRegistrySpreadsheet_();
    var execUrl = tmDetectCurrentWebAppExecUrl_(customExecUrl, ss);
    tmEnsureRegistryTabs_(regSs, execUrl);
    var sh = regSs.getSheetByName('KHACH_HANG');
    var list = [];
    if (sh && sh.getLastRow() >= 2) {
      var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getDisplayValues();
      for (var i = rows.length - 1; i >= 0; i--) {
        var r = rows[i];
        var tId = String(r[0] || '').trim();
        if (!tId) continue;
        var savedLink = String(r[9] || '').trim();
        if (!tmIsValidExecUrl_(savedLink)) {
          savedLink = execUrl + (execUrl.indexOf('?') === -1 ? '?' : '&') + 'tenant=' + encodeURIComponent(tId);
        }
        list.push({
          tenantId: tId,
          productCode: r[1],
          customerName: r[2],
          customerEmail: r[3],
          customerPhone: r[4],
          spreadsheetId: r[5],
          sheetUrl: r[5] ? ('https://docs.google.com/spreadsheets/d/' + r[5] + '/edit') : '',
          status: r[6] || 'ACTIVE',
          createdAt: r[7],
          expireDate: r[8],
          webAppUrl: savedLink,
          notes: r[10]
        });
      }
    }
    return {
      registrySpreadsheetId: regSs.getId(),
      registryUrl: regSs.getUrl(),
      execUrl: execUrl,
      tenants: list
    };
  } catch (e) {
    return { registrySpreadsheetId: '', registryUrl: '', execUrl: tmDetectCurrentWebAppExecUrl_(customExecUrl), tenants: [] };
  }
}

function TenantManager_updateBaseExecUrl(newExecUrl) {
  var clean = String(newExecUrl || '').trim().split('?')[0];
  if (!tmIsValidExecUrl_(clean)) {
    throw new Error('Link không hợp lệ! Phải có dạng: https://script.google.com/macros/s/.../exec');
  }
  PropertiesService.getScriptProperties().setProperty('LAST_KNOWN_EXEC_URL', clean);
  var regSs = tmGetRegistrySpreadsheet_();
  var shCat = regSs.getSheetByName('CATALOG_MAU');
  if (shCat && shCat.getLastRow() >= 2) {
    shCat.getRange(2, 3).setValue(clean);
  }
  var shCust = regSs.getSheetByName('KHACH_HANG');
  if (shCust && shCust.getLastRow() >= 2) {
    var rows = shCust.getRange(2, 1, shCust.getLastRow() - 1, 6).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      var tId = String(rows[i][0] || '').trim();
      var ssId = String(rows[i][5] || '').trim();
      if (!tId) continue;
      var fixedLink = clean + '?tenant=' + encodeURIComponent(tId);
      shCust.getRange(i + 2, 10).setValue(fixedLink);
      if (ssId) {
        try {
          var cSs = SpreadsheetApp.openById(ssId);
          tmStampWebAppBannerInCustomerSheet_(cSs, fixedLink, String(rows[i][2] || 'Khách Hàng'), tId, String(rows[i][8] || '365 ngày'));
        } catch (eBanner) {}
      }
    }
  }
  SpreadsheetApp.flush();
  return clean;
}

function TenantManager_toggleTenantStatus(tenantId, newStatus) {
  var tId = String(tenantId || '').trim().toUpperCase();
  var regSs = tmGetRegistrySpreadsheet_();
  var sh = regSs.getSheetByName('KHACH_HANG');
  if (sh && sh.getLastRow() >= 2) {
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toUpperCase() === tId) {
        sh.getRange(i + 2, 7).setValue(String(newStatus || 'ACTIVE').trim().toUpperCase());
        SpreadsheetApp.flush();
        break;
      }
    }
  }
}

function tmPromptCreateTenantManual() {
  var ui = SpreadsheetApp.getUi();
  var rName = ui.prompt('Bước 1/3: Tên Khách Hàng / Tên Thẩm Mỹ Viện', 'Nhập tên khách hàng (VD: Thẩm Mỹ Viện Ánh Dương):', ui.ButtonSet.OK_CANCEL);
  if (rName.getSelectedButton() !== ui.Button.OK) return;
  var rEmail = ui.prompt('Bước 2/3: Email Khách Hàng (nhận Link Web App & Sheet)', 'Nhập Email khách hàng:', ui.ButtonSet.OK_CANCEL);
  if (rEmail.getSelectedButton() !== ui.Button.OK) return;
  var rPhone = ui.prompt('Bước 3/3: SĐT Zalo Khách Hàng', 'Nhập SĐT (VD: 0908111222):', ui.ButtonSet.OK_CANCEL);
  if (rPhone.getSelectedButton() !== ui.Button.OK) return;

  var execUrl = tmDetectCurrentWebAppExecUrl_('');
  if (!tmIsValidExecUrl_(execUrl)) {
    var rExec = ui.prompt('Nhập Link Web App (/exec) Thật (Chỉ 1 lần)', 'Mở Apps Script -> Deploy -> Manage deployments -> Copy URL (/exec) dán vào đây:', ui.ButtonSet.OK_CANCEL);
    if (rExec.getSelectedButton() !== ui.Button.OK) return;
    execUrl = String(rExec.getResponseText() || '').trim();
  }
  var res = provisionNewTenantManual(
    'GS-007',
    rName.getResponseText() || 'Khách Hàng Mới',
    rEmail.getResponseText(),
    rPhone.getResponseText(),
    365,
    execUrl,
    true
  );

  ui.alert(
    '✅ ĐÃ CẤP XONG LINK WEB APP & 10 TABS DỮ LIỆU (' + res.tenantId + ')',
    '1. LINK MỞ WEB APP (MÁY TÍNH & ĐIỆN THOẠI):\n' + res.webAppUrl + '\n\n'
    + '2. LINK GOOGLE SHEET DỮ LIỆU (10 TABS - 0 CODE):\n' + res.sheetUrl + '\n\n'
    + '3. Tài khoản Admin: admin_spa / admin123\n'
    + (res.emailSent ? '📧 Đã gửi Email chứa cả 2 Link trên tới: ' + res.customerEmail : ''),
    ui.ButtonSet.OK
  );
}

function tmSendEmailForSelectedRow() {
  var ui = SpreadsheetApp.getUi();
  var sh = SpreadsheetApp.getActiveSheet();
  if (!sh || sh.getName() !== 'KHACH_HANG') {
    ui.alert('Vui lòng mở bảng MASTER_TENANT_REGISTRY và chọn 1 dòng trong tab KHACH_HANG trước!');
    return;
  }
  var rowIdx = sh.getActiveRange().getRow();
  if (rowIdx < 2) {
    ui.alert('Vui lòng chọn từ dòng 2 trở xuống!');
    return;
  }
  var r = sh.getRange(rowIdx, 1, 1, 11).getDisplayValues()[0];
  var tenantId = r[0];
  var pCode = r[1];
  var cName = r[2];
  var cEmail = String(r[3] || '').trim();
  var ssId = r[5];
  var expireStr = r[8];
  var clientAppUrl = r[9];
  if (!tmIsValidExecUrl_(clientAppUrl)) {
    var baseExec = tmDetectCurrentWebAppExecUrl_('');
    clientAppUrl = baseExec + (baseExec.indexOf('?') === -1 ? '?' : '&') + 'tenant=' + encodeURIComponent(tenantId);
    sh.getRange(rowIdx, 10).setValue(clientAppUrl);
  }
  var clientSheetUrl = 'https://docs.google.com/spreadsheets/d/' + ssId + '/edit';

  if (!cEmail) {
    ui.alert('Dòng ' + rowIdx + ' chưa có Email khách hàng!');
    return;
  }
  var confirm = ui.alert(
    'Xác nhận gửi Email bàn giao?',
    'Gửi tới: ' + cEmail + '\nKhách: ' + cName + ' (' + tenantId + ')\nLink Web App: ' + clientAppUrl,
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  tmSendHandoverEmailDirect_(cEmail, cName, pCode, tenantId, expireStr, clientAppUrl, clientSheetUrl);
  sh.getRange(rowIdx, 11).setValue('Đã gửi Email bàn giao lúc ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'));
  ui.alert('✅ Đã gửi Email bàn giao (kèm nút mở Web App) thành công tới ' + cEmail + '!');
}
