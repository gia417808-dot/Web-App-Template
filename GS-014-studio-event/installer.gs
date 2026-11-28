/**
 * GS-014 v4.3 COMMERCIAL PRO - QUẢN TRỊ STUDIO ẢNH CƯỚI, SỰ KIỆN & CREATIVE AGENCY
 * File: installer.gs (Khởi tạo 10 Sheets đầy đủ dữ liệu mẫu thực tế)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📸 GS-014 Studio & Event Pro')
    .addItem('🚀 Khởi Tạo / Đồng Bộ 10 Sheets Studio', 'setupStudioEventDatabase')
    .addToUi();
}

function fmtStDate_(days) {
  var d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function setupStudioEventDatabase(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đích.');
  var today = new Date();

  var sheetNames = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'GOI_DICH_VU_BANG_GIA',
    'HOP_DONG_KHACH_HANG',
    'LICH_CHUP_EKIP_SU_KIEN',
    'KHO_VAY_TRANG_PHUC_DAO_CU',
    'TIEN_DO_HAU_KY_FILE',
    'THANH_TOAN_THEO_DOT',
    'NHAT_KY_HE_THONG'
  ];
  sheetNames.forEach(function(n) { if (!ss.getSheetByName(n)) ss.insertSheet(n); });

  // 1. HUONG_DAN_SU_DUNG
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shG.clear();
  shG.getRange('A1:E1').merge()
    .setValue('📸 CẨM NANG VẬN HÀNH STUDIO ẢNH CƯỚI, SỰ KIỆN & AGENCY — GS-014 v4.3 PRO')
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shG.getRange('A2:E2').setValues([['PHÂN NHÓM', 'TÍNH NĂNG', 'GIẢI THÍCH', 'QUY CHUẨN', 'VÍ DỤ THỰC TẾ']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shG.getRange(3, 1, 4, 5).setValues([
    ['1. Kanban Hợp Đồng & Lịch Ekip', 'Kanban 4 cột + Điều phối Ekip', 'Theo dõi khách từ Tư vấn → Cọc chốt lịch → Đang hậu kỳ → Bàn giao hoàn tất; phân công Photographer, Makeup, Quay phim.', 'Tự gửi Email Giám đốc khi chốt cọc hoặc bàn giao file', 'Cặp đôi Minh & Thảo chốt gói Pre-Wedding Đà Lạt 28Tr'],
    ['2. Thanh Toán Theo 3 Đợt', 'Cọc (30%) → Ngày chụp (40%) → Giao file (30%)', 'Quản lý công nợ theo từng mốc sự kiện; in Hợp đồng & Biên lai A4/K80 kèm QR chuyển khoản.', 'Còn nợ = Tổng HĐ - Đã thu các đợt', 'Thu đợt 2 ngày chụp 11.200.000đ -> In biên lai K80'],
    ['3. Kho Váy Cưới & Đạo Cụ', 'Cho thuê, Giữ đồ & Giặt ủi bảo trì', 'Kiểm soát lịch thuê váy/vest/thiết bị tránh trùng ngày cưới; tự tính tiền cọc thế chấp.', 'SAN_SANG / DANG_THUE / GIAT_BAO_TRI', 'Váy Luxury Vera #04 đang cho thuê 20-22/11'],
    ['4. Hậu Kỳ & Link Drive Thành Phẩm', 'Theo dõi deadline Blend màu / Dựng phim', 'Lưu trực tiếp link Google Drive ảnh gốc, album chọn và video thành phẩm để khách tải nhanh.', 'Nhắc deadline giao ảnh qua Email 08:00 sáng', 'Job HK-001 giao album trước ngày cưới 5 ngày']
  ]).setWrap(true);
  shG.setColumnWidths(1, 5, 225);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.clear();
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shCfg.getRange(2, 1, 7, 3).setValues([
    ['STUDIO_NAME', 'LUMIÈRE BRIDAL & EVENT AGENCY PRO', 'Tên Studio / Agency hiển thị trên Web App & Hợp đồng'],
    ['HOTLINE', '1900 6868 - 0909 777 888', 'Hotline đặt lịch chụp & tư vấn sự kiện'],
    ['ADDRESS', '128 Pasteur, Phường Bến Nghé, Quận 1, TP.HCM', 'Địa chỉ Studio'],
    ['ALERT_EMAIL', 'giamdoc@lumierebridal.vn', 'Email Giám đốc nhận thông báo chốt HĐ & deadline hậu kỳ'],
    ['ZALO_WEBHOOK_URL', '', 'Webhook Zalo OA / Bot'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email cảnh báo (ON/OFF)'],
    ['BANK_INFO_QR', 'Vietcombank • STK: 0071000999888 • CTK: LUMIERE STUDIO', 'Tài khoản nhận thanh toán trên biên lai']
  ]);
  shCfg.setColumnWidths(1, 3, 270);

  // 3. PHAN_QUYEN
  var shU = ss.getSheetByName('PHAN_QUYEN');
  shU.clear();
  shU.getRange('A1:I1').setValues([['USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shU.getRange(2, 1, 4, 9).setValues([
    ['admin_st', 'admin123', 'Nguyễn Hoàng Anh (Giám Đốc Studio)', 'ST_ADMIN', 'Ban Giám Đốc', 'anh.nh@lumierebridal.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['tuvan_hd', 'tv123', 'Trần Ngọc Bích (Tư Vấn & Hợp Đồng)', 'ST_SALES', 'Tư Vấn Khách Hàng', 'bich.tn@lumierebridal.vn', '0902223344', 'CRM_BOOKING', 'HOAT_DONG'],
    ['ekip_chup', 'ek123', 'Lê Minh Khang (Lead Photographer & Hậu Kỳ)', 'ST_CREATIVE', 'Ekip Sản Xuất', 'khang.lm@lumierebridal.vn', '0903334455', 'SCHEDULE_POSTPROD', 'HOAT_DONG'],
    ['ketoan_st', 'kt123', 'Phạm Mai Linh (Kế Toán Công Nợ)', 'ST_ACCOUNTANT', 'Tài Chính - Thu Chi', 'linh.pm@lumierebridal.vn', '0904445566', 'PAYMENT_WARDROBE', 'HOAT_DONG']
  ]);
  shU.setColumnWidths(1, 9, 170);

  // 4. GOI_DICH_VU_BANG_GIA
  var shPkg = ss.getSheetByName('GOI_DICH_VU_BANG_GIA');
  shPkg.clear();
  shPkg.getRange('A1:G1').setValues([['MA_GOI', 'TEN_GOI_DICH_VU', 'PHAN_LOAI', 'GIA_TRON_GOI', 'THOI_LUONG_EKIP', 'QUYEN_LOI_CHI_TIET', 'TAI_LIEU_GOI_JSON']])
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');
  shPkg.getRange(2, 1, 5, 7).setValues([
    ['PKG-PRE-DL', 'Pre-Wedding Đà Lạt VIP (2 Ngày)', 'PRE_WEDDING', 28000000, '1 Photo + 1 Makeup + 1 Ánh sáng', '2 Váy Luxury + 2 Vest + Album Photobook 30x30 + Slide HD', '[]'],
    ['PKG-PSC-VIP', 'Phóng Sự Cưới Tiệc Tối (2 Máy + 1 Quay)', 'PHONG_SU_CUOI', 22000000, '2 Photo + 1 Videographer', 'Chụp không giới hạn + Phim highlight 5 phút + Giao ảnh trong 5 ngày', '[]'],
    ['PKG-EVT-CORP', 'Quay Chụp Sự Kiện Doanh Nghiệp Full Day', 'SU_KIEN', 18500000, '2 Photo + 2 Quay + Flycam', 'Aftermovie 4K + 300 ảnh chỉnh màu trả ngay trong 24h', '[]'],
    ['PKG-LOOKBOOK', 'Chụp Lookbook Thời Trang Studio (Nửa Ngày)', 'AGENCY', 9500000, '1 Photo + 1 Stylist + Đèn Profoto', '50 ảnh retouch tạp chí + Thuê studio bối cảnh Châu Âu', '[]'],
    ['PKG-FAMILY', 'Gói Kỷ Niệm Gia Đình & Baby Studio', 'STUDIO', 5500000, '1 Photo + 1 Hỗ trợ bé', '3 Concept + 25 ảnh in ép gỗ + Toàn bộ file gốc', '[]']
  ]);
  shPkg.getRange(2, 4, 5, 1).setNumberFormat('#,##0');
  shPkg.setColumnWidths(1, 7, 190);

  // 5. HOP_DONG_KHACH_HANG (CRM + KANBAN)
  var shC = ss.getSheetByName('HOP_DONG_KHACH_HANG');
  shC.clear();
  shC.getRange('A1:J1').setValues([['MA_HD', 'TEN_KHACH_HANG', 'SO_DIEN_THOAI', 'EMAIL', 'TEN_GOI_DICH_VU', 'TONG_GIA_TRI', 'DA_THANH_TOAN', 'NGAY_SU_KIEN', 'KANBAN_STAGE', 'TAI_LIEU_HD_JSON']])
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');
  shC.getRange(2, 1, 5, 10).setValues([
    ['HD-2601', 'Chú rể Minh & Cô dâu Thảo', '0908111222', 'minhthao@gmail.com', 'Pre-Wedding Đà Lạt VIP (2 Ngày)', 28000000, 19600000, fmtStDate_(4), 'DANG_HAU_KY', '[]'],
    ['HD-2602', 'Công ty BĐS Diamond Land (Gala)', '0912333444', 'mkt@diamondland.vn', 'Quay Chụp Sự Kiện Doanh Nghiệp Full Day', 18500000, 9250000, fmtStDate_(2), 'DA_COC_CHOT_LICH', '[]'],
    ['HD-2603', 'Cặp đôi Hoàng Long & Ngọc Hân', '0988555666', 'longhan@gmail.com', 'Phóng Sự Cưới Tiệc Tối (2 Máy + 1 Quay)', 22000000, 6600000, fmtStDate_(12), 'DA_COC_CHOT_LICH', '[]'],
    ['HD-2604', 'Thương hiệu Thời trang LUNA', '0933777888', 'luna@fashion.vn', 'Chụp Lookbook Thời Trang Studio (Nửa Ngày)', 9500000, 9500000, fmtStDate_(-5), 'BAN_GIAO_HOAN_TAT', '[]'],
    ['HD-2605', 'Gia đình Anh Tuấn & Bé Sóc', '0977999000', 'tuan.fam@gmail.com', 'Gói Kỷ Niệm Gia Đình & Baby Studio', 5500000, 0, fmtStDate_(9), 'TU_VAN_BAO_GIA', '[]']
  ]);
  shC.getRange(2, 6, 5, 2).setNumberFormat('#,##0');
  shC.setColumnWidths(1, 10, 180);

  // 6. LICH_CHUP_EKIP_SU_KIEN
  var shSch = ss.getSheetByName('LICH_CHUP_EKIP_SU_KIEN');
  shSch.clear();
  shSch.getRange('A1:H1').setValues([['MA_LICH', 'NGAY_CHUP', 'GIO_CALL_TIME', 'MA_HD', 'TEN_KHACH_HANG', 'DIA_DIEM', 'EKIP_PHU_TRACH', 'TRANG_THAI']])
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');
  shSch.getRange(2, 1, 4, 8).setValues([
    ['SCH-001', fmtStDate_(2), '07:30', 'HD-2602', 'Công ty BĐS Diamond Land (Gala)', 'Gem Center Q.1', 'Lê Minh Khang + Team Quay 2', 'DA_XEP_LICH'],
    ['SCH-002', fmtStDate_(4), '05:00', 'HD-2601', 'Chú rể Minh & Cô dâu Thảo', 'Đồi Chè Cầu Đất, Đà Lạt', 'Lê Minh Khang + MUA Linh', 'DANG_CHUP'],
    ['SCH-003', fmtStDate_(12), '16:00', 'HD-2603', 'Cặp đôi Hoàng Long & Ngọc Hân', 'White Palace Phạm Văn Đồng', 'Team Phóng Sự VIP', 'DA_XEP_LICH'],
    ['SCH-004', fmtStDate_(-5), '08:30', 'HD-2604', 'Thương hiệu Thời trang LUNA', 'Studio Lumière Tầng 3', 'Lê Minh Khang + Stylist Hà', 'HOAN_THANH']
  ]);
  shSch.setColumnWidths(1, 8, 180);

  // 7. KHO_VAY_TRANG_PHUC_DAO_CU
  var shWr = ss.getSheetByName('KHO_VAY_TRANG_PHUC_DAO_CU');
  shWr.clear();
  shWr.getRange('A1:H1').setValues([['MA_DO', 'TEN_TRANG_PHUC_DAO_CU', 'PHAN_LOAI', 'SIZE', 'GIA_THUE_NGAY', 'TIEN_COC', 'TRANG_THAI', 'KHACH_DANG_GIU']])
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');
  shWr.getRange(2, 1, 4, 8).setValues([
    ['VC-001', 'Váy Cưới Công Chúa Đuôi Cá Vera #04', 'VAY_CUOI', 'M', 4500000, 8000000, 'DANG_THUE', 'HD-2601 (Cô dâu Thảo)'],
    ['VC-002', 'Vest Chú Rể Bespoke Ý Đen Tuyền', 'VEST', 'L', 1800000, 3000000, 'SAN_SANG', ''],
    ['DC-001', 'Combo Đèn Profoto B10X Plus (2 Cây)', 'THIET_BI_CHUP', 'Std', 1200000, 5000000, 'SAN_SANG', ''],
    ['VC-003', 'Áo Dài Cưới Gấm Đỏ Phượng Hoàng', 'AO_DAI', 'S', 2200000, 4000000, 'GIAT_BAO_TRI', '']
  ]);
  shWr.getRange(2, 5, 4, 2).setNumberFormat('#,##0');
  shWr.setColumnWidths(1, 8, 180);

  // 8. TIEN_DO_HAU_KY_FILE
  var shPp = ss.getSheetByName('TIEN_DO_HAU_KY_FILE');
  shPp.clear();
  shPp.getRange('A1:H1').setValues([['MA_JOB', 'MA_HD', 'TEN_KHACH_HANG', 'EDITOR_PHU_TRACH', 'DEADLINE_GIAO', 'LINK_DRIVE_FILE', 'TRANG_THAI', 'GHI_CHU']])
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');
  shPp.getRange(2, 1, 3, 8).setValues([
    ['HK-001', 'HD-2601', 'Chú rể Minh & Cô dâu Thảo', 'Lê Minh Khang', fmtStDate_(3), 'https://drive.google.com', 'DANG_RETOUCH', 'Khách đã chọn 60 tấm làm album'],
    ['HK-002', 'HD-2604', 'Thương hiệu Thời trang LUNA', 'Lê Minh Khang', fmtStDate_(-2), 'https://drive.google.com', 'DA_GIAO_KHACH', 'Đã bàn giao 50 ảnh retouch 4K'],
    ['HK-003', 'HD-2602', 'Công ty BĐS Diamond Land (Gala)', 'Team Video 01', fmtStDate_(5), 'https://drive.google.com', 'CHO_FILE_GOC', 'Chuẩn bị dựng highlight sự kiện']
  ]);
  shPp.setColumnWidths(1, 8, 180);

  // 9. THANH_TOAN_THEO_DOT
  var shPay = ss.getSheetByName('THANH_TOAN_THEO_DOT');
  shPay.clear();
  shPay.getRange('A1:H1').setValues([['MA_PHIEU', 'NGAY_THU', 'MA_HD', 'TEN_KHACH_HANG', 'DOT_THANH_TOAN', 'SO_TIEN_THU', 'HINH_THUC', 'NGUOI_THU']])
    .setBackground('#9D174D').setFontColor('#FFFFFF').setFontWeight('bold');
  shPay.getRange(2, 1, 4, 8).setValues([
    ['PT-001', fmtStDate_(-10), 'HD-2601', 'Chú rể Minh & Cô dâu Thảo', 'Đợt 1 - Cọc Giữ Lịch (30%)', 8400000, 'Chuyển khoản QR', 'Phạm Mai Linh'],
    ['PT-002', fmtStDate_(-2), 'HD-2601', 'Chú rể Minh & Cô dâu Thảo', 'Đợt 2 - Ngày Chụp (40%)', 11200000, 'Chuyển khoản QR', 'Phạm Mai Linh'],
    ['PT-003', fmtStDate_(-6), 'HD-2602', 'Công ty BĐS Diamond Land (Gala)', 'Đợt 1 - Tạm Ứng Sự Kiện (50%)', 9250000, 'Chuyển khoản CTY', 'Phạm Mai Linh'],
    ['PT-004', fmtStDate_(-5), 'HD-2604', 'Thương hiệu Thời trang LUNA', 'Thanh Toán 100% Trọn Gói', 9500000, 'Chuyển khoản QR', 'Phạm Mai Linh']
  ]);
  shPay.getRange(2, 6, 4, 1).setNumberFormat('#,##0');
  shPay.setColumnWidths(1, 8, 180);

  // 10. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.clear();
  shLog.getRange('A1:F1').setValues([['THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG', 'CHI_TIET']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), 'SYSTEM_INSTALLER', 'ST_ADMIN', 'INIT_STUDIO_V43_DB', 'ALL_10_SHEETS', 'Khởi tạo hoàn tất 10 Sheets Studio & Event GS-014 v4.3']);
  shLog.setColumnWidths(1, 6, 190);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(dn) {
    var b = ss.getSheetByName(dn);
    if (b && ss.getSheets().length > 1) { try { ss.deleteSheet(b); } catch (e) {} }
  });
  SpreadsheetApp.flush();
}
