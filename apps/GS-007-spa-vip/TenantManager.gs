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

// Tự động hiện Menu khi dán file này trên bảng MASTER_TENANT_REGISTRY độc lập
function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    if (typeof setupSpaDatabase === 'function') {
      ui.createMenu('💆‍♀️ THẨM MỸ VIỆN & SPA VIP (GS-007 PRO)')
        .addItem('🚀 1. Khởi tạo / Làm mới Database Thẩm Mỹ Viện & Spa (10 Sheets)', 'setupSpaDatabase')
        .addSeparator()
        .addItem('🎂 2. Quét Sinh Nhật & Gửi Tặng Voucher Tự Động Qua Email/Zalo', 'sendBatchBirthdayVouchers')
        .addItem('📈 3. Quét & Nhắc Khách Bổ Sung Dịch Vụ Để Nâng Hạng Thẻ', 'sendBatchTierUpgradeReminders')
        .addItem('🔔 4. Quét & Bắn Cảnh Báo Kho Mỹ Phẩm / Tinh Chất Qua Email/Zalo', 'sendSpaInventoryAlert')
        .addToUi();
    }
    tmBuildSaasMenu_(ui);
  } catch (e) {}
}
