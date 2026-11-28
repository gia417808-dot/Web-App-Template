/**
 * ============================================================================
 * GS-007: HỆ THỐNG QUẢN TRỊ THẨM MỸ VIỆN, SPA & CLINIC LIỆU TRÌNH VIP
 * ĐIỀU PHỐI GIƯỜNG VIP & KTV, THẺ LIỆU TRÌNH ĐA BUỔI (TỰ ĐỘNG TRỪ BUỔI),
 * HỘI VIÊN 5 HẠNG (MEMBER -> BẠC -> VÀNG -> PLATINUM -> DIAMOND), NHẮC NÂNG HẠNG,
 * BÁC SĨ & KTV PHỤ TRÁCH, TẶNG VOUCHER SINH NHẬT / KHÁCH MỚI / KHÁCH CŨ TỰ ĐỘNG
 * Phiên bản: v4.3 Commercial Pro (10 Sheets • Full Loyalty & Voucher Automation)
 * File: installer.gs — Khởi tạo tự động 10 Sheet Chuẩn Thẩm Mỹ Viện & Spa VIP
 * ============================================================================
 */

function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('💆‍♀️ THẨM MỸ VIỆN & SPA VIP (GS-007 PRO)')
      .addItem('🚀 1. Khởi tạo / Làm mới Database Thẩm Mỹ Viện & Spa (10 Sheets)', 'setupSpaDatabase')
      .addSeparator()
      .addItem('🎂 2. Quét Sinh Nhật & Gửi Tặng Voucher Tự Động Qua Email/Zalo', 'sendBatchBirthdayVouchers')
      .addItem('📈 3. Quét & Nhắc Khách Bổ Sung Dịch Vụ Để Nâng Hạng Thẻ', 'sendBatchTierUpgradeReminders')
      .addItem('🔔 4. Quét & Bắn Cảnh Báo Kho Mỹ Phẩm / Tinh Chất Qua Email/Zalo', 'sendSpaInventoryAlert')
      .addToUi();

    if (typeof tmBuildSaasMenu_ === 'function') {
      tmBuildSaasMenu_(ui);
    }
  } catch (e) {}
}

function computeLoyaltyTierInfo_(spentAmount) {
  var spent = Number(spentAmount || 0);
  if (spent >= 100000000) {
    return {
      currentTier: 'DIAMOND VIP',
      nextTier: 'MAX_TIER',
      amountNeeded: 0,
      progressPct: 100,
      upgradeHint: 'Đã đạt hạng cao nhất Kim Cương (Ưu đãi 25% + Phòng VIP riêng)'
    };
  } else if (spent >= 50000000) {
    var needDia = 100000000 - spent;
    var pctDia = Math.min(99, Math.round((spent / 100000000) * 100));
    return {
      currentTier: 'PLATINUM',
      nextTier: 'DIAMOND VIP',
      amountNeeded: needDia,
      progressPct: pctDia,
      upgradeHint: 'Dùng thêm ' + needDia.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫ để thăng hạng DIAMOND VIP (Ưu đãi 25%)'
    };
  } else if (spent >= 20000000) {
    var needPlat = 50000000 - spent;
    var pctPlat = Math.min(99, Math.round((spent / 50000000) * 100));
    return {
      currentTier: 'GOLD',
      nextTier: 'PLATINUM',
      amountNeeded: needPlat,
      progressPct: pctPlat,
      upgradeHint: 'Dùng thêm ' + needPlat.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫ để thăng hạng PLATINUM (Ưu đãi 20%)'
    };
  } else if (spent >= 5000000) {
    var needGold = 20000000 - spent;
    var pctGold = Math.min(99, Math.round((spent / 20000000) * 100));
    return {
      currentTier: 'SILVER',
      nextTier: 'GOLD',
      amountNeeded: needGold,
      progressPct: pctGold,
      upgradeHint: 'Dùng thêm ' + needGold.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫ để thăng hạng VÀNG - GOLD (Ưu đãi 15%)'
    };
  } else {
    var needSil = 5000000 - spent;
    var pctSil = Math.min(99, Math.round((spent / 5000000) * 100));
    return {
      currentTier: 'MEMBER',
      nextTier: 'SILVER',
      amountNeeded: needSil,
      progressPct: pctSil,
      upgradeHint: 'Dùng thêm ' + needSil.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫ để thăng hạng BẠC - SILVER (Ưu đãi 10%)'
    };
  }
}

function setupSpaDatabase(targetSs) {
  var isCustomTarget = Boolean(targetSs && typeof targetSs.getSheetByName === 'function');
  var ss = isCustomTarget ? targetSs : getTargetSpreadsheet_();
  if (!ss) {
    throw new Error('Không tìm thấy Google Spreadsheet!');
  }

  if (!isCustomTarget) {
    try {
      PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
    } catch (e) {}
  }

  Logger.log('⏳ Đang khởi tạo 10 Sheets cho hệ thống Thẩm Mỹ Viện & Spa VIP v4.3 trên file: ' + ss.getName());

  var requiredTabs = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'DANH_SACH_KHACH_VIP',
    'KHO_VOUCHER_UU_DAI',
    'LICH_HEN_GIUONG_KTV',
    'THE_LIEU_TRINH_DA_BUOI',
    'KHO_MY_PHAM_TINH_CHAT',
    'HOA_DON_HOA_HONG_TOUR',
    'NHAT_KY_HE_THONG'
  ];

  requiredTabs.forEach(function(tabName) {
    var sh = ss.getSheetByName(tabName);
    if (!sh) {
      sh = ss.insertSheet(tabName);
    } else {
      sh.clear();
    }
  });

  var today = new Date();
  var curMonthNum = parseInt(Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'MM'), 10);
  var curMonthPadded = curMonthNum < 10 ? ('0' + curMonthNum) : ('' + curMonthNum);
  function fmtDateOffset(days) {
    var d = new Date(today.getTime() + days * 86400000);
    return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  }

  // =========================================================================
  // 1. TAB HUONG_DAN_SU_DUNG (CẨM NANG VẬN HÀNH THẨM MỸ VIỆN & LOYALTY VOUCHER)
  // =========================================================================
  var shGuide = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shGuide.getRange('A1:E1').merge().setValue('📘 CẨM NANG HƯỚNG DẪN SỬ DỤNG & TỪ ĐIỂN NGHIỆP VỤ THẨM MỸ VIỆN, HỘI VIÊN 5 HẠNG (MEMBER ➔ DIAMOND), NHẮC NÂNG HẠNG & VOUCHER SINH NHẬT — GS-007 v4.3 PRO')
    .setBackground('#831843').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center');
  shGuide.setRowHeight(1, 38);

  var guideHeaders = [[
    'PHÂN NHÓM NGHIỆP VỤ', 'THUẬT NGỮ / TÍNH NĂNG TRÊN APP', 'GIẢI THÍCH DỄ HIỂU CHO NGƯỜI MỚI (LỄ TÂN / SALE TƯ VẤN / KTV / QUẢN LÝ)',
    'CÔNG THỨC TÍNH & QUY CHUẨN SPA THẨM MỸ', 'VÍ DỤ THỰC TẾ TẠI THẨM MỸ VIỆN & CLINIC VIP'
  ]];
  shGuide.getRange('A2:E2').setValues(guideHeaders).setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');

  var guideRows = [
    [
      '1. Thang 5 Hạng Thành Viên & Nhắc Nâng Hạng Tự Động',
      'MEMBER (Thường) ➔ SILVER (Bạc) ➔ GOLD (Vàng) ➔ PLATINUM (Bạch Kim) ➔ DIAMOND VIP',
      'Hệ thống tự động cộng dồn tổng tiền khách đã chi tiêu để xếp hạng thẻ và tính chính xác số tiền khách cần dùng thêm dịch vụ để lên hạng tiếp theo, kèm nút bắn tin nhắn nhắc khách nâng hạng.',
      'MEMBER: < 5Tr | SILVER (Bạc): >= 5Tr (Giảm 10%) | GOLD (Vàng): >= 20Tr (Giảm 15%) | PLATINUM: >= 50Tr (Giảm 20%) | DIAMOND VIP: >= 100Tr (Giảm 25%)',
      'Khách hàng Trần Ngọc Bích Vân đã chi tiêu 44,5 triệu (Hạng GOLD). Hệ thống tự báo: "Dùng thêm 5.500.000 ₫ để thăng hạng PLATINUM (Ưu đãi 20%)" và gửi Zalo mời khách đăng ký thêm gói.'
    ],
    [
      '2. Bác Sĩ & KTV Phụ Trách Riêng Từng Khách',
      'Bác Sĩ / Chuyên Gia Phác Đồ & KTV Chăm Sóc Chính',
      'Mỗi khách hàng từ hạng thường đến VIP đều được gắn cố định 1 Bác sĩ/Chuyên gia lên phác đồ da và 1 Kỹ thuật viên (KTV) hiểu rõ cơ địa khách để chăm sóc xuyên suốt.',
      'Hiển thị trực tiếp trên bảng Danh sách Khách hàng, Lịch hẹn và Thẻ liệu trình để Lễ tân xếp đúng người phục vụ.',
      'Khách Nguyễn Minh Châu được phụ trách bởi BS Hoàng Thanh Tâm và KTV Trưởng Lê Thị Khánh Huyền.'
    ],
    [
      '3. Chăm Sóc Sinh Nhật & Tự Động Tặng Voucher',
      'Quét Ngày Tháng Năm Sinh & Gửi Tặng Voucher Sinh Nhật (Email / Zalo)',
      'Hệ thống tự động kiểm tra tháng sinh của toàn bộ khách hàng. Khi khách có sinh nhật trong tháng hiện tại, hệ thống gắn huy hiệu "🎂 Sinh Nhật Tháng Này" và cho phép bắn Voucher quà tặng 1 chạm.',
      'Khách có Tháng Sinh == Tháng Hiện Tại -> Tự động kích hoạt mã Voucher HPBD-1000K (Tặng 1.000.000đ + 1 buổi Điện di Collagen)',
      'Đến tháng sinh nhật của chị Bảo Ngọc, Lễ tân bấm nút "🎂 Tặng Voucher Sinh Nhật", hệ thống tự gửi thiệp chúc mừng kèm mã Voucher HPBD-1000K qua Email và Zalo.'
    ],
    [
      '4. Kho Voucher Cho Khách Mới, Khách Cũ & Theo Hạng Thẻ',
      'Quản Lý Chương Trình Voucher Đa Phân Khúc (Sheet KHO_VOUCHER_UU_DAI)',
      'Quản lý tập trung các mã Voucher dành riêng cho: (1) Khách mới lần đầu đến, (2) Khách cũ quay lại tái khám, (3) Quà sinh nhật, và (4) Đặc quyền riêng cho từng hạng Member, Bạc, Vàng, Platinum, Diamond.',
      'Hỗ trợ In Phiếu Voucher Quà Tặng (Khổ A4 hoặc K80) và Phát Voucher Hàng Loạt qua Email & Zalo cho từng nhóm khách hàng.',
      'Khách mới đăng ký lần đầu nhận ngay mã WELCOME-500K; Khách hạng Platinum nhận mã PLATINUM-20PCT giảm 20% mọi gói công nghệ cao.'
    ],
    [
      '5. Điều Phối 6 Giường VIP & Thẻ Liệu Trình Đa Buổi',
      'Giám Sát Giường Thời Gian Thực & Trừ 1 Buổi Nhanh (-1 Buổi)',
      'Theo dõi trạng thái 6 Giường VIP và quản lý Thẻ liệu trình đa buổi. Khi khách đến làm, bấm nút "⚡ -1 Buổi" để tự động trừ buổi, tính số buổi còn lại và gửi phiếu xác nhận qua Zalo.',
      'Số Buổi Còn Lại = Tổng Số Buổi Gói - Số Buổi Đã Dùng | Hoa Hồng Tư Vấn (10%) & Tiền Tour KTV (8%)',
      'Khách làm buổi 5/10 gói Hifu LinearZ -> Bấm -1 Buổi, hệ thống cập nhật còn 5 buổi, mở bản in K80 và gửi Zalo xác nhận.'
    ]
  ];
  shGuide.getRange(3, 1, guideRows.length, 5).setValues(guideRows);
  shGuide.getRange(3, 1, guideRows.length, 5).setWrap(true).setVerticalAlignment('top').setFontSize(10);
  shGuide.getRange(3, 1, guideRows.length, 2).setFontWeight('bold').setBackground('#FDF2F8');
  shGuide.setColumnWidth(1, 210);
  shGuide.setColumnWidth(2, 230);
  shGuide.setColumnWidth(3, 360);
  shGuide.setColumnWidth(4, 310);
  shGuide.setColumnWidth(5, 340);

  // =========================================================================
  // 2. TAB CAU_HINH (THAM SỐ THẨM MỸ VIỆN, MỐC NÂNG HẠNG & EMAIL / ZALO)
  // =========================================================================
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.getRange('A1:C1').setValues([['KHOA_CAU_HINH', 'GIA_TRI', 'MO_TA_CHI_TIET']])
    .setBackground('#831843').setFontColor('#FFFFFF').setFontWeight('bold');

  var cfgRows = [
    ['SPA_NAME', 'VIỆN THẨM MỸ QUỐC TẾ & CLINIC VIP ROYAL AESTHETICS', 'Tên Thẩm mỹ viện / Spa hiển thị trên Thẻ hội viên, Voucher và Hóa đơn in'],
    ['HOTLINE', '1900 8899 - 0908 666 888', 'Hotline CSKH VIP & Đặt lịch'],
    ['ADDRESS', 'Số 88 Đại Lộ Lê Lợi, Quận 1, TP. Hồ Chí Minh', 'Địa chỉ cơ sở Thẩm mỹ viện in trên tiêu đề phiếu'],
    ['TOTAL_BEDS', '6', 'Tổng số Giường / Phòng dịch vụ VIP đang vận hành'],
    ['OPEN_HOUR', '08:30', 'Giờ mở cửa đón khách buổi sáng'],
    ['CLOSE_HOUR', '20:30', 'Giờ kết thúc ca phục vụ buổi tối'],
    ['TIME_SLOT_MINUTES', '60', 'Thời lượng tiêu chuẩn trung bình 1 ca chăm sóc / chạy máy (Phút)'],
    ['EXPIRY_ALERT_DAYS', '45', 'Số ngày cảnh báo trước khi mỹ phẩm / tinh chất hết hạn sử dụng'],
    ['DEFAULT_CONSULTANT_COMM_PCT', '10', 'Tỷ lệ hoa hồng mặc định cho Chuyên viên Tư vấn chốt gói (%)'],
    ['DEFAULT_KTV_TOUR_COMM_PCT', '8', 'Tỷ lệ tiền Tour mặc định cho Kỹ thuật viên (KTV) thực hiện (%)'],
    ['TIER_SILVER_MIN', '5000000', 'Mốc chi tiêu lũy kế tối thiểu đạt Hạng Bạc - SILVER (VND)'],
    ['TIER_GOLD_MIN', '20000000', 'Mốc chi tiêu lũy kế tối thiểu đạt Hạng Vàng - GOLD (VND)'],
    ['TIER_PLATINUM_MIN', '50000000', 'Mốc chi tiêu lũy kế tối thiểu đạt Hạng Bạch Kim - PLATINUM (VND)'],
    ['TIER_DIAMOND_MIN', '100000000', 'Mốc chi tiêu lũy kế tối thiểu đạt Hạng Kim Cương - DIAMOND VIP (VND)'],
    ['ALERT_EMAIL', 'giamdoc@royal-aesthetics.vn', 'Email Giám đốc nhận tự động bản sao hóa đơn, lịch hẹn & cảnh báo kho'],
    ['ZALO_WEBHOOK_URL', '', 'URL Webhook Zalo OA / Bot Zalo / Make / n8n bắn tin nhắn tự động'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi thông báo Email & Zalo ngay khi Lưu phiếu mới (ON / OFF)'],
    ['BANK_INFO_QR', 'Techcombank • STK: 1903888999666 • CTK: VIEN THAM MY ROYAL', 'Thông tin tài khoản ngân hàng in trên Hóa đơn & Thẻ liệu trình']
  ];
  shCfg.getRange(2, 1, cfgRows.length, 3).setValues(cfgRows);
  shCfg.setColumnWidth(1, 260);
  shCfg.setColumnWidth(2, 340);
  shCfg.setColumnWidth(3, 460);

  // =========================================================================
  // 3. TAB PHAN_QUYEN (RBAC THẨM MỸ VIỆN - XÁC THỰC THỜI GIAN THỰC)
  // =========================================================================
  var shAuth = ss.getSheetByName('PHAN_QUYEN');
  shAuth.getRange('A1:I1').setValues([[
    'USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN_CHUYEN_MON', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI'
  ]]).setBackground('#831843').setFontColor('#FFFFFF').setFontWeight('bold');

  var authRows = [
    ['admin_spa', 'admin123', 'CEO & ThS.BS Hoàng Thanh Tâm (Giám Đốc Viện)', 'SPA_ADMIN', 'Điều Hành & Thẩm Mỹ Nội Khoa', 'tam.ht@royal-aesthetics.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['tuvan_vip', 'sale123', 'Nguyễn Ngọc Bảo Trâm (Trưởng Phòng Tư Vấn VIP)', 'CONSULTANT', 'Tư Vấn Soi Da & Chốt Phác Đồ', 'tram.nnb@royal-aesthetics.vn', '0902223344', 'CONSULT_AND_TREATMENT_CARD', 'HOAT_DONG'],
    ['ktv_truong', 'ktv123', 'Lê Thị Khánh Huyền (KTV Trưởng Công Nghệ Cao)', 'LEAD_KTV', 'Vận Hành Máy Laser / Thermage', 'huyen.ltk@royal-aesthetics.vn', '0903334455', 'PERFORM_SESSION_AND_STOCK', 'HOAT_DONG'],
    ['letan_spa', 'letan123', 'Phạm Phương Thảo (Lễ Tân & Thu Ngân VIP)', 'RECEPTIONIST', 'Đặt Lịch Giường & Thu Ngân', 'thao.pp@royal-aesthetics.vn', '0904445566', 'BOOKING_AND_BILLING', 'HOAT_DONG']
  ];
  shAuth.getRange(2, 1, authRows.length, 9).setValues(authRows);
  shAuth.getRange(2, 1, authRows.length, 2).setNumberFormat('@');
  shAuth.setColumnWidths(1, 9, 165);

  // =========================================================================
  // 4. TAB DANH_SACH_KHACH_VIP (16 CỘT: ĐỦ 5 HẠNG MEMBER -> DIAMOND, BS/KTV PHỤ TRÁCH, NGÀY SINH, LŨY KẾ NÂNG HẠNG & VOUCHER)
  // =========================================================================
  var shCust = ss.getSheetByName('DANH_SACH_KHACH_VIP');
  shCust.getRange('A1:P1').setValues([[
    'MA_KHACH_HANG', 'HO_TEN_KHACH_HANG', 'NGAY_SINH', 'PHAN_LOAI_KHACH', 'HANG_THANH_VIEN',
    'SO_DIEN_THOAI', 'DIA_CHI_EMAIL', 'BAC_SI_PHU_TRACH', 'KTV_PHU_TRACH', 'TINH_TRANG_DA_CO_DIA',
    'NGAY_THAM_GIA', 'TONG_CHI_TIEU_TICHLUY', 'THONG_BAO_NANG_HANG_TU_DONG', 'CONG_NO_GOI_CON_LAI',
    'VOUCHER_DA_TANG', 'GHI_CHU_CHAM_SOC'
  ]]).setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');

  function makeCustRow(code, name, bday, custType, phone, addrEmail, dr, ktv, skin, joinDaysAgo, spent, debt, voucherStr, note) {
    var tInfo = computeLoyaltyTierInfo_(spent);
    return [
      code, name, bday, custType, tInfo.currentTier,
      phone, addrEmail, dr, ktv, skin,
      fmtDateOffset(-joinDaysAgo), spent, tInfo.upgradeHint, debt,
      voucherStr, note
    ];
  }

  var custRows = [
    makeCustRow('KH-001', 'Vũ Thị Thu Hà', '1985-' + curMonthPadded + '-18', 'KHACH_CU_THAN_THIET', '0979555666',
      'Quận 3, TP.HCM (thuha.vu@gmail.com)', 'CEO & ThS.BS Hoàng Thanh Tâm', 'Lê Thị Khánh Huyền',
      'Nâng cơ toàn mặt Thermage FLX & Giảm mỡ bụng Lipo Hifu', 120, 115000000, 0,
      'DIAMOND-25PCT, HPBD-1000K', '🎂 Sinh nhật tháng này! Khách Diamond VIP giới thiệu 3 bạn mới'),
    makeCustRow('KH-002', 'Nguyễn Minh Châu', '1988-' + curMonthPadded + '-24', 'KHACH_CU_THAN_THIET', '0918888999',
      'Khu Biệt Thự Thảo Điền, TP. Thủ Đức (minhchau.vip@gmail.com)', 'CEO & ThS.BS Hoàng Thanh Tâm', 'Lê Thị Khánh Huyền',
      'Da lão hóa nhẹ vùng rãnh cười, nám mảng gò má, không kích ứng', 90, 68000000, 12000000,
      'PLATINUM-20PCT, HPBD-1000K', '🎂 Sinh nhật tháng này! Đang ở hạng PLATINUM, còn 32 triệu lên DIAMOND VIP'),
    makeCustRow('KH-003', 'Trần Ngọc Bích Vân', '1992-10-14', 'KHACH_CU_THAN_THIET', '0909666777',
      'Vinhomes Central Park, Q. Bình Thạnh (bichvan.tran@gmail.com)', 'CEO & ThS.BS Hoàng Thanh Tâm', 'Lê Thị Khánh Huyền',
      'Da hỗn hợp thiên dầu, lỗ chân lông to, sẹo đáy nhọn nhẹ', 60, 44500000, 0,
      'GOLD-15PCT', 'Hạng VÀNG (GOLD) — Chỉ còn thiếu 5.500.000 ₫ là thăng hạng PLATINUM!'),
    makeCustRow('KH-004', 'Lê Hoàng Bảo Ngọc', '1996-03-08', 'KHACH_CU_THAN_THIET', '0938123987',
      'Phú Mỹ Hưng, Quận 7, TP.HCM (baongoc.le@gmail.com)', 'Nguyễn Ngọc Bảo Trâm', 'Lê Thị Khánh Huyền',
      'Da nhạy cảm mỏng đỏ, cần phục hồi hàng rào bảo vệ da B5/Exosome', 45, 24000000, 4000000,
      'GOLD-15PCT, RETURN-20PCT', 'Hạng VÀNG (GOLD) — Dị ứng nhẹ AHA nồng độ cao, chỉ dùng Exosome lạnh'),
    makeCustRow('KH-005', 'Đặng Khánh Linh', '1999-' + curMonthPadded + '-28', 'KHACH_CU_THAN_THIET', '0914222333',
      'Quận Phú Nhuận, TP.HCM (khanhlinh.dang@gmail.com)', 'Nguyễn Ngọc Bảo Trâm', 'Lê Thị Khánh Huyền',
      'Mụn ẩn vùng cằm, thâm sau mụn', 25, 16500000, 0,
      'SILVER-10PCT', '🎂 Sinh nhật tháng này! Hạng BẠC (SILVER) — Chỉ thiếu 3.500.000 ₫ lên hạng VÀNG (GOLD)'),
    makeCustRow('KH-006', 'Phạm Mai Anh', '2001-08-19', 'KHACH_MOI', '0906112288',
      'Quận 1, TP.HCM (maianh.pham@gmail.com)', 'Nguyễn Ngọc Bảo Trâm', 'Phạm Phương Thảo',
      'Da khô thiếu ẩm, mới đến trải nghiệm buổi đầu', 3, 3200000, 0,
      'WELCOME-500K', 'Khách Mới (MEMBER) — Chỉ cần thêm 1.800.000 ₫ để thăng hạng BẠC (SILVER)')
  ];
  shCust.getRange(2, 1, custRows.length, 16).setValues(custRows);
  shCust.getRange(2, 12, custRows.length, 1).setNumberFormat('#,##0');
  shCust.getRange(2, 14, custRows.length, 1).setNumberFormat('#,##0');
  shCust.setColumnWidths(1, 16, 165);

  // =========================================================================
  // 5. TAB KHO_VOUCHER_UU_DAI (CHƯƠNG TRÌNH VOUCHER KHÁCH MỚI, KHÁCH CŨ, SINH NHẬT & 5 HẠNG THẺ)
  // =========================================================================
  var shVc = ss.getSheetByName('KHO_VOUCHER_UU_DAI');
  shVc.getRange('A1:J1').setValues([[
    'MA_VOUCHER', 'TEN_CHUONG_TRINH_VOUCHER', 'DOI_TUONG_AP_DUNG', 'LOAI_UU_DAI', 'GIA_TRI_UU_DAI',
    'DIEU_KIEN_SU_DUNG', 'HAN_SU_DUNG', 'SO_LUONG_PHAT_HANH', 'SO_LUONG_DA_TANG', 'TRANG_THAI'
  ]]).setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');

  var vcRows = [
    ['WELCOME-500K', 'Voucher Chào Bạn Mới — Tặng 500K Trải Nghiệm Dịch Vụ Đầu Tiên', 'KHACH_MOI', 'GIAM_TIEN_MAT', '500.000 ₫ + Soi Da AI Miễn Phí', 'Áp dụng cho Khách hàng mới đăng ký hóa đơn từ 2.000.000 ₫', fmtDateOffset(90), 200, 45, 'DANG_AP_DUNG'],
    ['RETURN-20PCT', 'Voucher Tri Ân Khách Cũ Quay Lại — Ưu Đãi 20% Gói Liệu Trình Thứ 2', 'KHACH_CU_THAN_THIET', 'GIAM_PHAN_TRAM', 'Giảm 20% + Tặng 1 Buổi Điện Di B5', 'Áp dụng cho Khách cũ gia hạn hoặc mua thêm gói liệu trình mới', fmtDateOffset(90), 150, 38, 'DANG_AP_DUNG'],
    ['HPBD-1000K', 'Voucher Quà Tặng Sinh Nhật Hồng Phúc — Tặng 1.000.000 ₫ & 1 Buổi Collagen', 'SINH_NHAT', 'QUA_TANG_SINH_NHAT', '1.000.000 ₫ + 1 Buổi Collagen Tươi', 'Áp dụng trong tháng sinh nhật của khách hàng tất cả các hạng', fmtDateOffset(60), 300, 62, 'DANG_AP_DUNG'],
    ['MEMBER-5PCT', 'Voucher Khởi Đầu Thành Viên (Hạng MEMBER) — Ưu Đãi 5% Mỹ Phẩm & Chăm Sóc Da', 'MEMBER', 'UU_DAI_HANG_THE', 'Giảm 5% Toàn Bộ Dịch Vụ Lẻ', 'Dành cho khách Hạng MEMBER (Chi tiêu dưới 5 triệu)', fmtDateOffset(120), 500, 80, 'DANG_AP_DUNG'],
    ['SILVER-10PCT', 'Voucher Đặc Quyền Hạng Bạc (SILVER) — Ưu Đãi 10% & Tặng Mặt Nạ Sinh Học', 'SILVER', 'UU_DAI_HANG_THE', 'Giảm 10% + Tặng Mặt Nạ B5 Repair', 'Dành cho Hội viên Hạng Bạc (Lũy kế từ 5 triệu - dưới 20 triệu)', fmtDateOffset(120), 300, 54, 'DANG_AP_DUNG'],
    ['GOLD-15PCT', 'Voucher Đặc Quyền Hạng Vàng (GOLD) — Ưu Đãi 15% & Tặng 1 Buổi Cấy HA', 'GOLD', 'UU_DAI_HANG_THE', 'Giảm 15% + Tặng 1 Buổi Meso HA', 'Dành cho Hội viên Hạng Vàng (Lũy kế từ 20 triệu - dưới 50 triệu)', fmtDateOffset(120), 200, 41, 'DANG_AP_DUNG'],
    ['PLATINUM-20PCT', 'Voucher Đặc Quyền Bạch Kim (PLATINUM) — Ưu Đãi 20% & Tặng 1 Buổi Laser Pico', 'PLATINUM', 'UU_DAI_HANG_THE', 'Giảm 20% + 1 Buổi Trẻ Hóa Laser Pico', 'Dành cho Hội viên Hạng Bạch Kim (Lũy kế từ 50 triệu - dưới 100 triệu)', fmtDateOffset(120), 100, 22, 'DANG_AP_DUNG'],
    ['DIAMOND-25PCT', 'Voucher Đặc Quyền Kim Cương (DIAMOND VIP) — Ưu Đãi 25% & Tặng Thermage Mắt', 'DIAMOND VIP', 'UU_DAI_HANG_THE', 'Giảm 25% + Tặng Gói Thermage Mắt VIP', 'Đặc quyền tối cao dành cho Hội viên Hạng Kim Cương (>= 100 triệu)', fmtDateOffset(180), 50, 12, 'DANG_AP_DUNG']
  ];
  shVc.getRange(2, 1, vcRows.length, 10).setValues(vcRows);
  shVc.setColumnWidths(1, 10, 165);

  // =========================================================================
  // 6. TAB LICH_HEN_GIUONG_KTV (ĐIỀU PHỐI 6 GIƯỜNG VIP & KỸ THUẬT VIÊN)
  // =========================================================================
  var shApp = ss.getSheetByName('LICH_HEN_GIUONG_KTV');
  shApp.getRange('A1:L1').setValues([[
    'MA_LICH_HEN', 'NGAY_HEN', 'GIO_BAT_DAU', 'GIO_KET_THUC', 'GIUONG_PHONG_VIP',
    'MA_KHACH_HANG', 'HO_TEN_KHACH_HANG', 'KTV_THUC_HIEN', 'DICH_VU_LIEU_TRINH_HEN',
    'TRANG_THAI_HEN', 'CHUYEN_VIEN_TU_VAN', 'GHI_CHU_PHUC_VU'
  ]]).setBackground('#BE185D').setFontColor('#FFFFFF').setFontWeight('bold');

  var todayStr = Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var appRows = [
    ['LH-SPA-101', todayStr, '09:00', '10:30', 'GIƯỜNG VIP 1 (Phòng Thermage/HIFU)', 'KH-002', 'Nguyễn Minh Châu', 'Lê Thị Khánh Huyền', 'Buổi 4/10: Nâng cơ trẻ hóa Hifu LinearZ & Cấy HA Đa phân tử', 'DANG_THUC_HIEN', 'Nguyễn Ngọc Bảo Trâm', 'Chuẩn bị trà hoa cúc ấm & ủ tê 30 phút'],
    ['LH-SPA-102', todayStr, '10:00', '11:15', 'GIƯỜNG VIP 2 (Phòng Laser Pico)', 'KH-003', 'Trần Ngọc Bích Vân', 'Lê Thị Khánh Huyền', 'Buổi 3/8: Bắn Laser Pico xóa nám tầng sâu & Đắp mặt nạ Tế bào gốc', 'CHO_PHUC_VU', 'Nguyễn Ngọc Bảo Trâm', 'Khách đã đến sảnh VIP'],
    ['LH-SPA-103', todayStr, '14:00', '15:15', 'GIƯỜNG 3 (Phòng Exosome/Meso)', 'KH-004', 'Lê Hoàng Bảo Ngọc', 'Lê Thị Khánh Huyền', 'Buổi 5/6: Điện di lạnh Exosome phục hồi da nhạy cảm', 'DA_DAT_HEN', 'Nguyễn Ngọc Bảo Trâm', 'Đã xác nhận qua Zalo'],
    ['LH-SPA-104', todayStr, '15:30', '17:00', 'GIƯỜNG VIP 1 (Phòng Thermage/HIFU)', 'KH-001', 'Vũ Thị Thu Hà', 'CEO & ThS.BS Hoàng Thanh Tâm', 'Buổi 1/1: Trẻ hóa toàn mặt Thermage FLX 1200 Shots chính hãng', 'DA_DAT_HEN', 'Nguyễn Ngọc Bảo Trâm', 'Kiểm tra tem niêm phong đầu típ Thermage trước mặt khách'],
    ['LH-SPA-105', fmtDateOffset(1), '10:30', '11:45', 'GIƯỜNG 4 (Phòng Điều Trị Da)', 'KH-005', 'Đặng Khánh Linh', 'Lê Thị Khánh Huyền', 'Buổi 3/5: Lấy nhân mụn chuẩn y khoa & Peel tảo vi kim', 'DA_DAT_HEN', 'Phạm Phương Thảo', 'Dặn khách ngưng Retinol 3 ngày trước khi đến'],
    ['LH-SPA-106', fmtDateOffset(-1), '16:00', '17:15', 'GIƯỜNG 5 (Phòng Body & Giảm Béo)', 'KH-001', 'Vũ Thị Thu Hà', 'Lê Thị Khánh Huyền', 'Buổi 2/10: Giảm mỡ bụng công nghệ Đông hủy mỡ Cryolipolysis', 'HOAN_TAT', 'Nguyễn Ngọc Bảo Trâm', 'Vòng eo giảm 2.5cm sau buổi 2']
  ];
  shApp.getRange(2, 1, appRows.length, 12).setValues(appRows);
  shApp.setColumnWidths(1, 12, 160);

  // =========================================================================
  // 7. TAB THE_LIEU_TRINH_DA_BUOI (QUẢN LÝ THẺ LIỆU TRÌNH & TỰ ĐỘNG TRỪ BUỔI)
  // =========================================================================
  var shCard = ss.getSheetByName('THE_LIEU_TRINH_DA_BUOI');
  shCard.getRange('A1:N1').setValues([[
    'MA_THE_LT', 'NGAY_CAP_NHAT', 'MA_KHACH_HANG', 'HO_TEN_KHACH_HANG', 'TEN_GOI_LIEU_TRINH',
    'VUNG_DIEU_TRI', 'SO_BUOI_DA_DUNG', 'TONG_SO_BUOI_GOI', 'SO_BUOI_CON_LAI', 'CHUYEN_GIA_BAC_SI',
    'KTV_CHINH', 'GIA_TRI_TRON_GOI', 'CHI_PHI_TINH_CHAT_TIP', 'KET_QUA_CAM_NHAN_KHACH'
  ]]).setBackground('#6B21A8').setFontColor('#FFFFFF').setFontWeight('bold');

  function makeCardRow(code, daysAgo, cCode, cName, pkgName, zone, used, total, dr, ktv, price, cost, note) {
    var rem = Math.max(0, total - used);
    return [code, fmtDateOffset(-daysAgo), cCode, cName, pkgName, zone, used, total, rem, dr, ktv, price, cost, note];
  }

  var cardRows = [
    makeCardRow('LT-2026-001', 2, 'KH-002', 'Nguyễn Minh Châu', 'Liệu Trình Trẻ Hóa Nâng Cơ Hifu LinearZ & Cấy Meso HA (10 Buổi)', 'Toàn mặt & Nọng cằm', 4, 10, 'CEO & ThS.BS Hoàng Thanh Tâm', 'Lê Thị Khánh Huyền', 38000000, 6500000, 'Cơ mặt săn chắc rõ rệt, rãnh cười đầy lên 60%'),
    makeCardRow('LT-2026-002', 4, 'KH-003', 'Trần Ngọc Bích Vân', 'Phác Đồ Đánh Bay Nám Chân Sâu Laser PicoWay & Tế Bào Gốc (8 Buổi)', 'Hai bên gò má', 3, 8, 'CEO & ThS.BS Hoàng Thanh Tâm', 'Lê Thị Khánh Huyền', 28000000, 4200000, 'Sắc tố melanin mờ 50%, da sáng đều màu không bong tróc'),
    makeCardRow('LT-2026-003', 1, 'KH-004', 'Lê Hoàng Bảo Ngọc', 'Gói Phục Hồi Da Nhạy Cảm Cấy Exosome Tinh Khiết (6 Buổi)', 'Toàn mặt', 5, 6, 'Nguyễn Ngọc Bảo Trâm', 'Lê Thị Khánh Huyền', 24000000, 4800000, 'Chỉ còn 1 buổi cuối, cần tư vấn gia hạn gói duy trì'),
    makeCardRow('LT-2026-004', 6, 'KH-001', 'Vũ Thị Thu Hà', 'Gói Siêu Nâng Cơ Thermage FLX 1200 Shots & Điêu Khắc Body (10 Buổi)', 'Mặt + Vùng Eo Bụng', 2, 10, 'CEO & ThS.BS Hoàng Thanh Tâm', 'Lê Thị Khánh Huyền', 65000000, 18500000, 'Khách cực kỳ hài lòng, form eo giảm 2.5cm'),
    makeCardRow('LT-2026-005', 3, 'KH-005', 'Đặng Khánh Linh', 'Liệu Trình Điều Trị Mụn Chuẩn Y Khoa & Peel Sinh Học (5 Buổi)', 'Vùng trán & Cằm', 3, 5, 'Nguyễn Ngọc Bảo Trâm', 'Lê Thị Khánh Huyền', 9500000, 1400000, 'Nhân mụn khô cồi 85%, thâm mụn giảm rõ')
  ];
  shCard.getRange(2, 1, cardRows.length, 14).setValues(cardRows);
  shCard.getRange(2, 12, cardRows.length, 2).setNumberFormat('#,##0');
  shCard.setColumnWidths(1, 14, 155);

  // =========================================================================
  // 8. TAB KHO_MY_PHAM_TINH_CHAT (MỸ PHẨM CABIN, TẾ BÀO GỐC, ĐẦU TÍP MÁY & HẠN DÙNG)
  // =========================================================================
  var shInv = ss.getSheetByName('KHO_MY_PHAM_TINH_CHAT');
  shInv.getRange('A1:M1').setValues([[
    'MA_SAN_PHAM', 'TEN_MY_PHAM_TINH_CHAT', 'PHAN_LOAI_KHO', 'DON_VI_TINH', 'SO_LO_LOT',
    'HAN_SU_DUNG', 'SO_LUONG_TON', 'DINH_MUC_TOI_THIEU', 'DON_GIA_NHAP', 'THANH_TIEN_TON_KHO',
    'TRANG_THAI_CANH_BAO', 'NHA_PHAN_PHOI', 'GHI_CHU_BAO_QUAN'
  ]]).setBackground('#B45309').setFontColor('#FFFFFF').setFontWeight('bold');

  function makeInvRow(code, name, cat, unit, lot, expDays, qty, minQty, price, supplier) {
    var expDate = fmtDateOffset(expDays);
    var totalVal = qty * price;
    var status = 'AN_TOAN';
    if (expDays <= 45) {
      status = 'SAP_HET_HAN';
    } else if (qty <= minQty) {
      status = 'CANH_BAO_TON_THAP';
    }
    return [code, name, cat, unit, lot, expDate, qty, minQty, price, totalVal, status, supplier, 'Bảo quản tủ mát chuyên dụng 4-8 độ C'];
  }

  var invRows = [
    makeInvRow('MP-001', 'Tinh Chất Cấy Căng Bóng Exosome ASCE+ SRLV Hàn Quốc (Hộp 5 lọ)', 'TINH_CHAT_MESO_EXOSOME', 'Hộp', 'LOT-EXO-2025', 28, 4, 6, 4800000, 'ASCE+ Vietnam Official'),
    makeInvRow('MP-002', 'Đầu Típ Máy Trẻ Hóa Thermage FLX Total Tip 4.0 (1200 Shots)', 'DAU_TIP_CONG_NGHE_CAO', 'Đầu Típ', 'LOT-THM-9921', 420, 3, 5, 14500000, 'Solta Medical Aesthetics'),
    makeInvRow('MP-003', 'Huyết Thanh HA Đa Phân Tử Teosyal Redensity 1 Thụy Sĩ', 'TINH_CHAT_MESO_EXOSOME', 'Hộp', 'LOT-TEO-8812', 210, 12, 5, 3600000, 'Teoxane Laboratories'),
    makeInvRow('MP-004', 'Kem Ủ Tê Chuyên Dụng J-Cain Cream 10.56% Hàn Quốc (Hộp 500g)', 'VAT_TU_TIEU_HAO_SPA', 'Hộp', 'LOT-JCA-3310', 35, 5, 8, 650000, 'INIST Bio Pharm'),
    makeInvRow('MP-005', 'Mặt Nạ Sinh Học Phục Hồi Sau Laser B5 Repair Mask (Hộp 20 miếng)', 'MY_PHAM_CABIN_CHAM_SOC', 'Hộp', 'LOT-B5M-7741', 300, 22, 10, 480000, 'Skinceuticals Distribution'),
    makeInvRow('MP-006', 'Tinh Chất Peel Sinh Học Vi Tảo Biển Christina Rose de Mer', 'MY_PHAM_CABIN_CHAM_SOC', 'Bộ', 'LOT-CHR-5520', 260, 9, 4, 2900000, 'Christina Cosmeceuticals Israel')
  ];
  shInv.getRange(2, 1, invRows.length, 13).setValues(invRows);
  shInv.getRange(2, 9, invRows.length, 2).setNumberFormat('#,##0');
  shInv.setColumnWidths(1, 13, 160);

  // =========================================================================
  // 9. TAB HOA_DON_HOA_HONG_TOUR (HÓA ĐƠN THU TIỀN, HOA HỒNG TƯ VẤN & TOUR KTV)
  // =========================================================================
  var shBill = ss.getSheetByName('HOA_DON_HOA_HONG_TOUR');
  shBill.getRange('A1:P1').setValues([[
    'MA_HOA_DON', 'NGAY_THANH_TOAN', 'MA_KHACH_HANG', 'HO_TEN_KHACH_HANG', 'MA_THE_LT',
    'TEN_DICH_VU_SAN_PHAM', 'TONG_TIEN_GOI', 'UU_DAI_VIP_GIAM_GIA', 'THUC_THU_HOA_DON', 'PHUONG_THUC_TT',
    'CHUYEN_VIEN_TU_VAN', 'TY_LE_HH_SALE_PCT', 'TIEN_HH_TU_VAN', 'KTV_THUC_HIEN_TOUR', 'TIEN_TOUR_KTV',
    'TRANG_THAI_TT'
  ]]).setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');

  function makeBillRow(code, daysAgo, cCode, cName, cardCode, svc, gross, disc, net, method, sale, salePct, ktv, ktvPct, st) {
    var saleComm = Math.round(net * (salePct / 100.0));
    var ktvTour = Math.round(net * (ktvPct / 100.0));
    return [
      code, fmtDateOffset(-daysAgo), cCode, cName, cardCode,
      svc, gross, disc, net, method,
      sale, salePct, saleComm, ktv, ktvTour, st
    ];
  }

  var billRows = [
    makeBillRow('HD-SPA-001', 30, 'KH-002', 'Nguyễn Minh Châu', 'LT-2026-001', 'Thanh toán Đợt 1: Gói Trẻ Hóa Hifu LinearZ & Meso HA (10 Buổi)', 38000000, 2000000, 24000000, 'CHUYEN_KHOAN', 'Nguyễn Ngọc Bảo Trâm', 10, 'Lê Thị Khánh Huyền', 8, 'TRA_GOP_CON_NO'),
    makeBillRow('HD-SPA-002', 15, 'KH-003', 'Trần Ngọc Bích Vân', 'LT-2026-002', 'Trọn gói 8 Buổi Laser PicoWay Đánh Bay Nám & Tế Bào Gốc', 30000000, 2000000, 28000000, 'THE_TIN_DUNG', 'Nguyễn Ngọc Bảo Trâm', 10, 'Lê Thị Khánh Huyền', 8, 'DA_THANH_TOAN'),
    makeBillRow('HD-SPA-003', 10, 'KH-004', 'Lê Hoàng Bảo Ngọc', 'LT-2026-003', 'Thanh toán Đợt 1: Gói Phục Hồi Da Nhạy Cảm Exosome (6 Buổi)', 24000000, 0, 20000000, 'CHUYEN_KHOAN', 'Nguyễn Ngọc Bảo Trâm', 10, 'Lê Thị Khánh Huyền', 8, 'TRA_GOP_CON_NO'),
    makeBillRow('HD-SPA-004', 6, 'KH-001', 'Vũ Thị Thu Hà', 'LT-2026-004', 'Gói Siêu Nâng Cơ Thermage FLX 1200 Shots & Điêu Khắc Body VIP', 70000000, 5000000, 65000000, 'CHUYEN_KHOAN', 'CEO & ThS.BS Hoàng Thanh Tâm', 12, 'Lê Thị Khánh Huyền', 8, 'DA_THANH_TOAN'),
    makeBillRow('HD-SPA-005', 3, 'KH-005', 'Đặng Khánh Linh', 'LT-2026-005', 'Liệu trình 5 Buổi Trị Mụn Y Khoa & Peel Sinh Học Rose de Mer', 10000000, 500000, 9500000, 'TIEN_MAT', 'Nguyễn Ngọc Bảo Trâm', 10, 'Lê Thị Khánh Huyền', 8, 'DA_THANH_TOAN')
  ];
  shBill.getRange(2, 1, billRows.length, 16).setValues(billRows);
  shBill.getRange(2, 7, billRows.length, 3).setNumberFormat('#,##0');
  shBill.getRange(2, 13, billRows.length, 1).setNumberFormat('#,##0');
  shBill.getRange(2, 15, billRows.length, 1).setNumberFormat('#,##0');
  shBill.setColumnWidths(1, 16, 160);

  // =========================================================================
  // 10. TAB NHAT_KY_HE_THONG (SPA AUDIT TRAIL)
  // =========================================================================
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.getRange('A1:F1').setValues([[
    'THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG_TAC_DONG', 'CHI_TIET_THAY_DOI'
  ]]).setBackground('#831843').setFontColor('#FFFFFF').setFontWeight('bold');

  shLog.appendRow([
    Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'),
    'SYSTEM_INSTALLER',
    'SPA_ADMIN',
    'INIT_SPA_VIP_V43_DB',
    'ALL_10_SHEETS',
    'Khởi tạo hoàn tất 10 Sheets Quản trị Thẩm Mỹ Viện & Spa VIP (GS-007 v4.3 Commercial Pro: 5 Hạng Hội Viên, Nhắc Nâng Hạng, BS/KTV Phụ Trách & Kho Voucher Sinh Nhật)'
  ]);
  shLog.setColumnWidths(1, 6, 195);

  // Xóa Sheet1 / Trang tính1 trống mặc định để file Sheet của khách hàng sạch đẹp 100%
  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(defaultName) {
    var blankSh = ss.getSheetByName(defaultName);
    if (blankSh && ss.getSheets().length > 1) {
      try { ss.deleteSheet(blankSh); } catch (eDel) {}
    }
  });
  SpreadsheetApp.flush();
  Logger.log('✅ HOÀN TẤT 100%: Đã khởi tạo xong 10 Sheets chuẩn Thẩm Mỹ Viện & Spa VIP (GS-007 v4.3)!');
  Logger.log('🔗 Đường dẫn Google Sheet: ' + ss.getUrl());
  return {
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    message: 'Đã khởi tạo thành công 10 Sheets chuẩn Thẩm Mỹ Viện & Spa VIP (GS-007 v4.3 Commercial Pro)!'
  };
}
