/**
 * GS-012 v4.3 COMMERCIAL PRO - QUẢN TRỊ CHO THUÊ THIẾT BỊ, MÁY CÔNG TRÌNH & XE TỰ LÁI
 * File: installer.gs (Tự động khởi tạo 9 Sheets chuẩn Rental & Fleet Management)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚜 GS-012 Cho Thuê Pro')
    .addItem('🚀 Khởi Tạo / Đồng Bộ 9 Sheets Cho Thuê', 'setupRentalDatabase')
    .addToUi();
}

function fmtRnDate_(days) {
  var d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function setupRentalDatabase(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đích.');
  var today = new Date();

  var sheetNames = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'KHO_THIET_BI_XE',
    'KHACH_HANG_THUE',
    'HOP_DONG_THUE_KANBAN',
    'BAO_DUONG_SUA_CHUA',
    'THANH_TOAN_HOAN_COC',
    'NHAT_KY_HE_THONG'
  ];
  sheetNames.forEach(function(n) { if (!ss.getSheetByName(n)) ss.insertSheet(n); });

  // 1. HUONG_DAN_SU_DUNG
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shG.clear();
  shG.getRange('A1:E1').merge()
    .setValue('🚜 CẨM NANG VẬN HÀNH CHO THUÊ THIẾT BỊ, MÁY CÔNG TRÌNH & XE TỰ LÁI — GS-012 v4.3 PRO')
    .setBackground('#047857').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shG.getRange('A2:E2').setValues([['PHÂN NHÓM', 'TÍNH NĂNG', 'GIẢI THÍCH', 'CÔNG THỨC TÍNH', 'VÍ DỤ THỰC TẾ']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shG.getRange(3, 1, 4, 5).setValues([
    ['1. Chống Trùng Lịch & Kanban', 'Kanban 4 cột + Chặn trùng ngày thuê', 'Theo dõi đơn từ Đặt lịch giữ chỗ → Đang thuê → Quá hạn chưa trả → Đã thanh lý cọc; tự chặn nếu thiết bị đang có đơn trùng ngày.', 'Kiểm tra giao nhau (Start1 <= End2 && End1 >= Start2)', 'Xe Mazda CX-5 đang thuê 18-20/11 -> Chặn đặt trùng'],
    ['2. Cọc Thế Chấp & Phạt Quá Hạn', 'Quyết toán trả cọc tự động', 'Quản lý tiền cọc thế chấp lúc giao, tự cộng phụ thu quá hạn hoặc hư hỏng khi nhận lại và tính số tiền hoàn cọc.', 'Hoàn cọc = Tiền cọc - (Tiền thuê + Phụ thu quá hạn + Bồi thường)', 'Thuê 3 ngày x 1.2Tr + Quá hạn 500k -> Trừ vào cọc 10Tr'],
    ['3. Giao Nhận & Giấy Tờ Drive', 'Upload ảnh xe/máy & CCCD lên Drive', 'KTV chụp ảnh tình trạng lúc giao/lúc trả, CCCD/GPLX khách thuê upload thẳng lên Google Drive tránh tranh cãi.', 'Lưu trực tiếp link Drive vào Hợp đồng & Hồ sơ khách', 'Upload 4 ảnh góc xe + GPLX khách Nguyễn Văn A'],
    ['4. Auto-Email 08:00 & In A4/K80', 'Nhắc đơn quá hạn & Biên bản giao nhận', 'Tự động gửi Email báo Quản lý lúc 08:00 sáng các đơn quá hạn trả, xe sắp đến hạn đăng kiểm và in Hợp đồng A4/K80.', 'Hỗ trợ Import Excel & tải File mẫu 3 sheet', '08:00 sáng gửi danh sách 2 máy xúc quá hạn trả']
  ]).setWrap(true);
  shG.setColumnWidths(1, 5, 225);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.clear();
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shCfg.getRange(2, 1, 8, 3).setValues([
    ['COMPANY_NAME', 'HỆ THỐNG CHO THUÊ XE & THIẾT BỊ ĐẠI NAM PRO', 'Tên đơn vị hiển thị trên Web App & Hợp đồng'],
    ['HOTLINE', '1900 5566 - 0909 777 888', 'Hotline hỗ trợ cứu hộ & đặt thuê 24/7'],
    ['ADDRESS', 'Số 120 Xa Lộ Hà Nội, TP. Thủ Đức, TP.HCM', 'Địa chỉ bãi xe / kho thiết bị'],
    ['LATE_FEE_PCT_PER_DAY', '150', 'Phí phạt quá hạn (% giá thuê ngày)'],
    ['ALERT_EMAIL', 'giamdoc@dainamrental.vn', 'Email Giám đốc nhận cảnh báo quá hạn & thanh lý cọc'],
    ['ZALO_WEBHOOK_URL', '', 'Webhook Zalo OA / Bot'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email cảnh báo (ON/OFF)'],
    ['BANK_INFO_QR', 'VietinBank • STK: 112233445566 • CTK: CONG TY CHO THUE DAI NAM', 'Tài khoản nhận cọc & thanh toán']
  ]);
  shCfg.setColumnWidths(1, 3, 270);

  // 3. PHAN_QUYEN
  var shU = ss.getSheetByName('PHAN_QUYEN');
  shU.clear();
  shU.getRange('A1:I1').setValues([['USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shU.getRange(2, 1, 4, 9).setValues([
    ['admin_thue', 'admin123', 'Trần Quốc Hưng (Giám Đốc)', 'RN_ADMIN', 'Ban Giám Đốc', 'hung.tq@dainamrental.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['dieuphoi_thue', 'dp123', 'Nguyễn Ngọc Anh (Điều Phối Đặt Lịch)', 'RN_BOOKING', 'Phòng Đặt Lịch', 'anh.nn@dainamrental.vn', '0902223344', 'BOOKING_CRM', 'HOAT_DONG'],
    ['giaonhan', 'gn123', 'Lê Hoàng Nam (KTV Giao Nhận)', 'RN_INSPECTOR', 'Tổ Giao Nhận & Kiểm Tra', 'nam.lh@dainamrental.vn', '0903334455', 'HANDOVER_CHECK', 'HOAT_DONG'],
    ['ketoan_thue', 'kt123', 'Phạm Minh Châu (Kế Toán Cọc)', 'RN_ACCOUNTANT', 'Kế Toán Quyết Toán', 'chau.pm@dainamrental.vn', '0904445566', 'DEPOSIT_SETTLE', 'HOAT_DONG']
  ]);
  shU.setColumnWidths(1, 9, 170);

  // 4. KHO_THIET_BI_XE
  var shEq = ss.getSheetByName('KHO_THIET_BI_XE');
  shEq.clear();
  shEq.getRange('A1:I1').setValues([['MA_TB', 'TEN_THIET_BI_XE', 'NHOM_TAI_SAN', 'BIEN_SO_SERIAL', 'GIA_THUE_NGAY', 'TIEN_COC_CHUAN', 'TRANG_THAI', 'HAN_DANG_KIEM', 'TAI_LIEU_DRIVE_JSON']])
    .setBackground('#047857').setFontColor('#FFFFFF').setFontWeight('bold');
  shEq.getRange(2, 1, 4, 9).setValues([
    ['TB-XE-01', 'Xe Mazda CX-5 Premium 2025', 'XE_TU_LAI', '51K-889.12', 1200000, 15000000, 'DANG_THUE', fmtRnDate_(90), '[]'],
    ['TB-MC-02', 'Máy Phát Điện Cummins 100KVA', 'MAY_CONG_TRINH', 'CUM-100K-22', 2500000, 20000000, 'SAN_SANG', fmtRnDate_(120), '[]'],
    ['TB-AT-03', 'Dàn Âm Thanh Line Array JBL Sự Kiện', 'AM_THANH_SU_KIEN', 'JBL-LA-09', 4500000, 10000000, 'DANG_THUE', fmtRnDate_(180), '[]'],
    ['TB-XE-04', 'Xe Bán Tải Ford Ranger Wildtrak', 'XE_TU_LAI', '51C-445.88', 1400000, 15000000, 'BAO_DUONG', fmtRnDate_(5), '[]']
  ]);
  shEq.getRange(2, 5, 4, 2).setNumberFormat('#,##0');
  shEq.setColumnWidths(1, 9, 175);

  // 5. KHACH_HANG_THUE
  var shC = ss.getSheetByName('KHACH_HANG_THUE');
  shC.clear();
  shC.getRange('A1:H1').setValues([['MA_KH', 'TEN_KHACH_HANG', 'SO_DIEN_THOAI', 'CCCD_GPKD', 'EMAIL', 'DIA_CHI', 'GHI_CHU_TIN_NHIEM', 'GIAY_TO_DRIVE_JSON']])
    .setBackground('#047857').setFontColor('#FFFFFF').setFontWeight('bold');
  shC.getRange(2, 1, 2, 8).setValues([
    ['KH-RN-01', 'Công ty Sự Kiện Ánh Sáng Việt', '0908111222', '0315889911', 'event@anhsangviet.vn', 'Q.1, TP.HCM', 'Khách VIP thuê thường xuyên', '[]'],
    ['KH-RN-02', 'Anh Nguyễn Hoàng Sơn', '0912333444', '079092001122', 'son.nh@gmail.com', 'TP. Thủ Đức', 'Đã xác minh CCCD & GPLX B2', '[]']
  ]);
  shC.setColumnWidths(1, 8, 175);

  // 6. HOP_DONG_THUE_KANBAN
  var shOrd = ss.getSheetByName('HOP_DONG_THUE_KANBAN');
  shOrd.clear();
  shOrd.getRange('A1:L1').setValues([['MA_HD', 'MA_TB', 'TEN_THIET_BI_XE', 'MA_KH', 'TEN_KHACH_HANG', 'NGAY_NHAN', 'NGAY_TRA_DU_KIEN', 'GIA_THUE_NGAY', 'TIEN_COC_GIU', 'PHU_THU_QUA_HAN', 'KANBAN_STAGE', 'ANH_GIAO_NHAN_JSON']])
    .setBackground('#047857').setFontColor('#FFFFFF').setFontWeight('bold');
  shOrd.getRange(2, 1, 3, 12).setValues([
    ['HD-RN-001', 'TB-XE-01', 'Xe Mazda CX-5 Premium 2025', 'KH-RN-02', 'Anh Nguyễn Hoàng Sơn', fmtRnDate_(-2), fmtRnDate_(1), 1200000, 15000000, 0, 'DA_GIAO_THIET_BI', '[]'],
    ['HD-RN-002', 'TB-AT-03', 'Dàn Âm Thanh Line Array JBL', 'KH-RN-01', 'Công ty Sự Kiện Ánh Sáng Việt', fmtRnDate_(-5), fmtRnDate_(-1), 4500000, 10000000, 6750000, 'QUA_HAN_CHUA_TRA', '[]'],
    ['HD-RN-003', 'TB-MC-02', 'Máy Phát Điện Cummins 100KVA', 'KH-RN-01', 'Công ty Sự Kiện Ánh Sáng Việt', fmtRnDate_(2), fmtRnDate_(5), 2500000, 20000000, 0, 'DAT_LICH_GIU_CHO', '[]']
  ]);
  shOrd.getRange(2, 8, 3, 3).setNumberFormat('#,##0');
  shOrd.setColumnWidths(1, 12, 170);

  // 7. BAO_DUONG_SUA_CHUA
  var shMt = ss.getSheetByName('BAO_DUONG_SUA_CHUA');
  shMt.clear();
  shMt.getRange('A1:G1').setValues([['MA_BD', 'NGAY_BD', 'MA_TB', 'TEN_THIET_BI_XE', 'NOI_DUNG_BAO_DUONG', 'CHI_PHI', 'TRANG_THAI']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shMt.appendRow(['BD-001', fmtRnDate_(0), 'TB-XE-04', 'Xe Bán Tải Ford Ranger Wildtrak', 'Thay nhớt 10.000km & Kiểm tra phanh', 2800000, 'DANG_LAM']);
  shMt.setColumnWidths(1, 7, 175);

  // 8. THANH_TOAN_HOAN_COC
  var shSet = ss.getSheetByName('THANH_TOAN_HOAN_COC');
  shSet.clear();
  shSet.getRange('A1:I1').setValues([['MA_QT', 'NGAY_QT', 'MA_HD', 'TEN_KHACH_HANG', 'TONG_TIEN_THUE', 'TIEN_COC_DA_THU', 'PHU_THU_BOI_THUONG', 'TIEN_HOAN_TRA_KHACH', 'TRANG_THAI']])
    .setBackground('#047857').setFontColor('#FFFFFF').setFontWeight('bold');
  shSet.appendRow(['QT-001', fmtRnDate_(-3), 'HD-RN-000', 'Anh Trần Văn Bình', 3600000, 15000000, 0, 11400000, 'DA_HOAN_COC']);
  shSet.getRange(2, 5, 1, 4).setNumberFormat('#,##0');
  shSet.setColumnWidths(1, 9, 175);

  // 9. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.clear();
  shLog.getRange('A1:F1').setValues([['THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG', 'CHI_TIET']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), 'SYSTEM_INSTALLER', 'RN_ADMIN', 'INIT_RN_V43_DB', 'ALL_9_SHEETS', 'Khởi tạo hoàn tất 9 Sheets Cho Thuê Thiết Bị & Xe GS-012 v4.3']);
  shLog.setColumnWidths(1, 6, 190);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(dn) {
    var b = ss.getSheetByName(dn);
    if (b && ss.getSheets().length > 1) { try { ss.deleteSheet(b); } catch (e) {} }
  });
  SpreadsheetApp.flush();
}
