/**
 * GS-011 v4.3 COMMERCIAL PRO - QUẢN TRỊ DỊCH VỤ KỸ THUẬT, LẮP ĐẶT & BẢO TRÌ HIỆN TRƯỜNG
 * File: installer.gs (Tự động khởi tạo 9 Sheets chuẩn Field Service Management)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🔧 GS-011 Bảo Trì Pro')
    .addItem('🚀 Khởi Tạo / Đồng Bộ 9 Sheets Dịch Vụ Kỹ Thuật', 'setupFieldServiceDatabase')
    .addToUi();
}

function fmtFsDate_(days) {
  var d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function setupFieldServiceDatabase(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đích.');
  var today = new Date();

  var sheetNames = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'KHACH_HANG_HOP_DONG',
    'THIET_BI_TAI_SAN',
    'PHIEU_YEU_CAU_SU_CO',
    'KHO_VAT_TU_LINH_KIEN',
    'BAO_GIA_NGHIEM_THU',
    'NHAT_KY_HE_THONG'
  ];
  sheetNames.forEach(function(n) { if (!ss.getSheetByName(n)) ss.insertSheet(n); });

  // 1. HUONG_DAN_SU_DUNG
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shG.clear();
  shG.getRange('A1:E1').merge()
    .setValue('🔧 CẨM NANG VẬN HÀNH DỊCH VỤ KỸ THUẬT, LẮP ĐẶT & BẢO TRÌ HIỆN TRƯỜNG — GS-011 v4.3 PRO')
    .setBackground('#0369A1').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shG.getRange('A2:E2').setValues([['PHÂN NHÓM', 'TÍNH NĂNG', 'GIẢI THÍCH', 'QUY CHUẨN', 'VÍ DỤ THỰC TẾ']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shG.getRange(3, 1, 4, 5).setValues([
    ['1. Kanban Điều Phối Thợ', 'Kanban 4 cột + Ảnh hiện trường', 'Tiếp nhận sự cố → Điều phối KTV → Đang xử lý → Nghiệm thu xong. Đính kèm ảnh/biên bản lên Drive.', 'Tự gửi Email Quản lý khi có sự cố KHẨN hoặc Nghiệm thu xong', 'Khách báo hư máy lạnh trung tâm -> Điều phối KTV Minh'],
    ['2. Hợp Đồng Bảo Trì Định Kỳ', 'Nhắc hạn bảo trì tự động 08:00', 'Quản lý hợp đồng bảo trì tháng/quý/năm; tự quét thiết bị sắp đến hạn bảo trì để gửi Email nhắc lịch.', 'Cảnh báo trước 7 ngày đến hạn bảo trì', 'Tòa nhà Bitexco đến hạn bảo trì PCCC ngày 25 hàng tháng'],
    ['3. Kho Vật Tư & Báo Giá', 'Sửa nhanh List + In A4/K80', 'Theo dõi tồn kho linh kiện thay thế, cảnh báo dưới định mức; lập phiếu nghiệm thu & thu tiền A4/K80.', 'Tổng tiền = Vật tư + Công KTV', 'Thay block máy lạnh + 2kg Gas R32 -> In phiếu thu K80'],
    ['4. Import Excel & Phân Quyền', 'Import Hàng loạt + RBAC 4 vai trò', 'Hỗ trợ import Excel/Drive danh sách khách hàng, thiết bị, vật tư kèm file mẫu chuẩn.', 'KTV hiện trường không xem được doanh thu tổng', 'Import 100 thiết bị tòa nhà từ file Excel trong 3 giây']
  ]).setWrap(true);
  shG.setColumnWidths(1, 5, 225);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.clear();
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shCfg.getRange(2, 1, 7, 3).setValues([
    ['COMPANY_NAME', 'CÔNG TY KỸ THUẬT CƠ ĐIỆN & BẢO TRÌ AN TÂM PRO', 'Tên đơn vị hiển thị trên App & Biên bản'],
    ['HOTLINE', '1900 7788 - 0908 333 555', 'Hotline tiếp nhận sự cố 24/7'],
    ['ADDRESS', 'Số 45 Điện Biên Phủ, Quận Bình Thạnh, TP.HCM', 'Địa chỉ văn phòng kỹ thuật'],
    ['ALERT_EMAIL', 'giamdoc@antamtech.vn', 'Email Giám đốc nhận cảnh báo sự cố & nhắc bảo trì'],
    ['ZALO_WEBHOOK_URL', '', 'Webhook Zalo OA / Bot'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email cảnh báo (ON/OFF)'],
    ['BANK_INFO_QR', 'MB Bank • STK: 8888999966 • CTK: CONG TY KY THUAT AN TAM', 'Tài khoản nhận thanh toán hiển thị trên phiếu in']
  ]);
  shCfg.setColumnWidths(1, 3, 270);

  // 3. PHAN_QUYEN
  var shU = ss.getSheetByName('PHAN_QUYEN');
  shU.clear();
  shU.getRange('A1:I1').setValues([['USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shU.getRange(2, 1, 4, 9).setValues([
    ['admin_kt', 'admin123', 'Nguyễn Tấn Phát (Giám Đốc Kỹ Thuật)', 'FS_ADMIN', 'Ban Giám Đốc', 'phat.nt@antamtech.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['dieuphoi', 'dp123', 'Trần Ngọc Hân (Điều Phối & CSKH)', 'FS_DISPATCHER', 'Phòng Điều Phối', 'han.tn@antamtech.vn', '0902223344', 'DISPATCH_CRM', 'HOAT_DONG'],
    ['kythuat', 'kt123', 'Lê Minh Quân (KTV Hiện Trường)', 'FS_TECH', 'Tổ Kỹ Thuật', 'quan.lm@antamtech.vn', '0903334455', 'FIELD_TICKET_ONLY', 'HOAT_DONG'],
    ['ketoan_kt', 'kt456', 'Võ Thị Thu Trang (Kế Toán Vật Tư)', 'FS_ACCOUNTANT', 'Kho & Công Nợ', 'trang.vtt@antamtech.vn', '0904445566', 'STOCK_INVOICE', 'HOAT_DONG']
  ]);
  shU.setColumnWidths(1, 9, 170);

  // 4. KHACH_HANG_HOP_DONG
  var shC = ss.getSheetByName('KHACH_HANG_HOP_DONG');
  shC.clear();
  shC.getRange('A1:J1').setValues([['MA_KH', 'TEN_KHACH_HANG', 'SO_DIEN_THOAI', 'EMAIL', 'DIA_CHI_CONG_TRINH', 'LOAI_HOP_DONG', 'GIA_TRI_HD', 'NGAY_HET_HAN', 'TRANG_THAI_KANBAN', 'TAI_LIEU_HD_JSON']])
    .setBackground('#0369A1').setFontColor('#FFFFFF').setFontWeight('bold');
  shC.getRange(2, 1, 3, 10).setValues([
    ['KH-BT-01', 'Tòa Nhà Văn Phòng SkyLight', '0908111222', 'ql@skylight.vn', 'Q.1, TP.HCM', 'BAO_TRI_DINH_KY', 48000000, fmtFsDate_(5), 'DANG_BAO_TRI', '[]'],
    ['KH-BT-02', 'Chuỗi Nha Khoa Nụ Cười (3 CS)', '0912333444', 'info@nucuoidental.vn', 'Q.3 & Phú Nhuận', 'LAP_DAT_MOI', 85000000, fmtFsDate_(45), 'CHO_NGHIEM_THU', '[]'],
    ['KH-BT-03', 'Xưởng May Xuất Khẩu Hòa Bình', '0988555666', 'baotri@hoabinhgarment.vn', 'KCN Tân Bình', 'SUA_CHUA_LE', 12000000, fmtFsDate_(15), 'MOI_TIEP_NHAN', '[]']
  ]);
  shC.getRange(2, 7, 3, 1).setNumberFormat('#,##0');
  shC.setColumnWidths(1, 10, 175);

  // 5. THIET_BI_TAI_SAN
  var shEq = ss.getSheetByName('THIET_BI_TAI_SAN');
  shEq.clear();
  shEq.getRange('A1:I1').setValues([['MA_TB', 'TEN_THIET_BI', 'SERIAL_NO', 'MA_KH', 'TEN_KHACH_HANG', 'VI_TRI_LAP_DAT', 'NGAY_BAO_TRI_KE_TIEP', 'TRANG_THAI', 'TAI_LIEU_TB_JSON']])
    .setBackground('#0369A1').setFontColor('#FFFFFF').setFontWeight('bold');
  shEq.getRange(2, 1, 3, 9).setValues([
    ['TB-001', 'Hệ Thống Điều Hòa Trung Tâm VRV IV', 'VRV-2025-8812', 'KH-BT-01', 'Tòa Nhà Văn Phòng SkyLight', 'Tầng mái & Tầng 1-8', fmtFsDate_(3), 'CAN_BAO_TRI', '[]'],
    ['TB-002', 'Hệ Thống Camera AI 32 Mắt Hikvision', 'HIK-99102-VN', 'KH-BT-02', 'Chuỗi Nha Khoa Nụ Cười (3 CS)', '3 Chi nhánh', fmtFsDate_(28), 'HOAT_DONG_TOT', '[]'],
    ['TB-003', 'Tủ Bơm PCCC Tự Động 45KW', 'PCCC-45K-09', 'KH-BT-03', 'Xưởng May Xuất Khẩu Hòa Bình', 'Phòng Bơm Khu A', fmtFsDate_(-2), 'QUA_HAN_BAO_TRI', '[]']
  ]);
  shEq.setColumnWidths(1, 9, 175);

  // 6. PHIEU_YEU_CAU_SU_CO (KANBAN)
  var shTk = ss.getSheetByName('PHIEU_YEU_CAU_SU_CO');
  shTk.clear();
  shTk.getRange('A1:K1').setValues([['MA_PHIEU', 'NGAY_BAO', 'MA_KH', 'TEN_KHACH_HANG', 'TEN_THIET_BI', 'MUC_DO_UU_TIEN', 'MO_TA_SU_CO', 'KTV_PHU_TRACH', 'KANBAN_STAGE', 'CHI_PHI_DU_KIEN', 'ANH_BIEN_BAN_JSON']])
    .setBackground('#0369A1').setFontColor('#FFFFFF').setFontWeight('bold');
  shTk.getRange(2, 1, 3, 11).setValues([
    ['SC-001', fmtFsDate_(0), 'KH-BT-01', 'Tòa Nhà Văn Phòng SkyLight', 'Hệ Thống Điều Hòa VRV IV', 'KHAN_CAP', 'Báo lỗi áp suất cao E4 tầng 5', 'Lê Minh Quân', 'DANG_XU_LY', 3500000, '[]'],
    ['SC-002', fmtFsDate_(0), 'KH-BT-03', 'Xưởng May Xuất Khẩu Hòa Bình', 'Tủ Bơm PCCC 45KW', 'CAO', 'Bảo trì định kỳ & kiểm tra rơ-le', 'Lê Minh Quân', 'DIEU_PHO_THO', 2800000, '[]'],
    ['SC-003', fmtFsDate_(-1), 'KH-BT-02', 'Chuỗi Nha Khoa Nụ Cười', 'Camera AI 32 Mắt', 'BINH_THUONG', 'Mất tín hiệu 2 mắt sảnh lễ tân', 'Nguyễn Tấn Phát', 'NGHIEM_THU_XONG', 950000, '[]']
  ]);
  shTk.getRange(2, 10, 3, 1).setNumberFormat('#,##0');
  shTk.setColumnWidths(1, 11, 175);

  // 7. KHO_VAT_TU_LINH_KIEN
  var shSt = ss.getSheetByName('KHO_VAT_TU_LINH_KIEN');
  shSt.clear();
  shSt.getRange('A1:H1').setValues([['MA_VT', 'TEN_VAT_TU', 'DON_VI', 'TON_KHO', 'TON_TOI_THIEU', 'DON_GIA_NHAP', 'DON_GIA_BAN', 'NHA_CUNG_CAP']])
    .setBackground('#0369A1').setFontColor('#FFFFFF').setFontWeight('bold');
  shSt.getRange(2, 1, 3, 8).setValues([
    ['VT-001', 'Gas Lạnh R32 (Bình 10Kg)', 'Bình', 14, 5, 1650000, 2400000, 'Daikin VN'],
    ['VT-002', 'Cảm Biến Áp Suất Cao VRV', 'Cái', 3, 5, 850000, 1450000, 'Linh Kiện Lạnh SG'],
    ['VT-003', 'Nguồn Tổng Camera 12V-30A', 'Bộ', 22, 6, 280000, 480000, 'Hikvision Dist']
  ]);
  shSt.getRange(2, 6, 3, 2).setNumberFormat('#,##0');
  shSt.setColumnWidths(1, 8, 175);

  // 8. BAO_GIA_NGHIEM_THU
  var shInv = ss.getSheetByName('BAO_GIA_NGHIEM_THU');
  shInv.clear();
  shInv.getRange('A1:J1').setValues([['MA_HD', 'NGAY_LAP', 'MA_PHIEU_SC', 'TEN_KHACH_HANG', 'NOI_DUNG_CONG_VIEC', 'TIEN_VAT_TU', 'TIEN_CONG_KTV', 'TONG_CONG', 'TRANG_THAI_TT', 'KTV_THUC_HIEN']])
    .setBackground('#0369A1').setFontColor('#FFFFFF').setFontWeight('bold');
  shInv.getRange(2, 1, 2, 10).setValues([
    ['NT-001', fmtFsDate_(-1), 'SC-003', 'Chuỗi Nha Khoa Nụ Cười', 'Thay nguồn tổng Camera + Cân chỉnh góc quay', 480000, 470000, 950000, 'DA_THANH_TOAN', 'Nguyễn Tấn Phát'],
    ['NT-002', fmtFsDate_(0), 'SC-001', 'Tòa Nhà Văn Phòng SkyLight', 'Thay cảm biến áp suất VRV + Nạp bổ sung Gas R32', 2200000, 1300000, 3500000, 'CHUA_THANH_TOAN', 'Lê Minh Quân']
  ]);
  shInv.getRange(2, 6, 2, 3).setNumberFormat('#,##0');
  shInv.setColumnWidths(1, 10, 175);

  // 9. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.clear();
  shLog.getRange('A1:F1').setValues([['THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG', 'CHI_TIET']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), 'SYSTEM_INSTALLER', 'FS_ADMIN', 'INIT_FS_V43_DB', 'ALL_9_SHEETS', 'Khởi tạo hoàn tất 9 Sheets Dịch Vụ Kỹ Thuật & Bảo Trì GS-011 v4.3']);
  shLog.setColumnWidths(1, 6, 190);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(dn) {
    var b = ss.getSheetByName(dn);
    if (b && ss.getSheets().length > 1) { try { ss.deleteSheet(b); } catch (e) {} }
  });
  SpreadsheetApp.flush();
}
