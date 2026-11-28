/**
 * ============================================================================
 * GS-008: HỆ THỐNG QUẢN TRỊ SÀN GIAO DỊCH & MÔI GIỚI BẤT ĐỘNG SẢN PRO
 * GIỎ HÀNG BĐS REALTIME, CRM KHÁCH HÀNG HOT/WARM, LỊCH DẪN KHÁCH XEM NHÀ,
 * QUẢN LÝ ĐẶT CỌC / CÔNG CHỨNG, TÍNH HOA HỒNG MÔI GIỚI & IN PHIẾU A4/K80
 * Phiên bản: v4.3 Commercial Pro (9 Sheets • Strict 4-Role RBAC • Mobile & WP API Ready)
 * File: installer.gs — Khởi tạo tự động 9 Sheet Chuẩn Sàn Bất Động Sản
 * ============================================================================
 */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🏢 SÀN BẤT ĐỘNG SẢN PRO (GS-008 v4.3)')
      .addItem('🚀 1. Khởi tạo / Làm mới Database Sàn BĐS (9 Sheets)', 'setupRealEstateDatabase')
      .addSeparator()
      .addItem('🔥 2. Quét Khách Hàng HOT & Bắn Nhắc Lịch Dẫn Xem Nhà (Email/Zalo)', 'sendReHotLeadReminder')
      .addItem('💰 3. Tổng Hợp Hoa Hồng Sale & Quản Lý Theo Giao Dịch', 'recalculateReCommission')
      .addToUi();
  } catch (e) {}
}

function setupRealEstateDatabase(targetSs) {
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

  var requiredTabs = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'GIO_HANG_BDS',
    'KHACH_HANG_BDS',
    'LICH_DAN_KHACH',
    'GIAO_DICH_DAT_COC',
    'HOA_HONG_SAN',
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
  function fmtDateOffset(days) {
    var d = new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
    return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  }

  // 1. HUONG_DAN_SU_DUNG
  var shGuide = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shGuide.getRange('A1:E1').merge()
    .setValue('🏢 CẨM NANG HƯỚNG DẪN SỬ DỤNG & TỪ ĐIỂN NGHIỆP VỤ SÀN BẤT ĐỘNG SẢN — GS-008 v4.3 PRO')
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shGuide.getRange('A2:E2').setValues([[
    'PHÂN NHÓM NGHIỆP VỤ', 'THUẬT NGỮ / TÍNH NĂNG TRÊN APP', 'GIẢI THÍCH DỄ HIỂU CHO NGƯỜI MỚI', 'QUY CHUẨN & CÔNG THỨC TÍNH', 'VÍ DỤ THỰC TẾ TẠI SÀN BĐS'
  ]]).setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  var guideRows = [
    ['1. Giỏ Hàng BĐS Realtime', 'CON_HANG -> DANG_GIU_CHO -> DA_DAT_COC -> DA_BAN', 'Trạng thái khóa căn tự động giúp 2 Sale không bán trùng 1 căn hộ/lô đất cùng lúc.', 'Đơn giá/m2 = Giá Niêm Yết / Diện Tích (m2)', 'Căn S2.05-1208 giá 3,6 Tỷ / 68m2 = 52,94 Tr/m2. Khi Sale lập phiếu cọc, căn tự chuyển DA_DAT_COC.'],
    ['2. CRM Khách Hàng (HOT/WARM)', 'Phân loại nhu cầu & Ngân sách', 'Lưu nhu cầu mua ở thực, đầu tư hay thuê, khu vực quan tâm và Sale phụ trách riêng.', 'HOT: Chốt trong 7 ngày | WARM: 15-30 ngày | COLD: Đang tham khảo', 'Anh Trần Hùng quan tâm Nhà phố Thảo Điền ngân sách 18 Tỷ (HOT) -> Sale Bảo Long chăm sóc.'],
    ['3. Lịch Dẫn Khách Xem Nhà', 'Phiếu dẫn khách & Phản hồi sau xem', 'Điều phối lịch hẹn dẫn khách đi xem thực tế và in/gửi Zalo xác nhận lịch hẹn cho khách.', 'Mỗi lịch dẫn gắn 1 Mã Khách + 1 Mã BĐS + 1 Sale dẫn', '14:00 ngày mai dẫn anh Hùng xem Biệt thự Riviera Cove -> In phiếu xác nhận gửi Zalo.'],
    ['4. Đặt Cọc & Công Chứng', 'Theo dõi tiến độ dòng tiền GD', 'Quản lý tiền giữ chỗ, tiền đặt cọc, ngày công chứng sang tên và tự động khóa căn trên Giỏ hàng.', 'Khi lưu Giao dịch trạng thái DA_DAT_COC / HOAN_TAT -> Giỏ hàng tự khóa căn', 'Khách cọc 200 triệu căn S2.05 -> Tự động trừ trạng thái CON_HANG trên toàn sàn.'],
    ['5. Hoa Hồng Môi Giới Sàn', 'Tính tự động HH Sàn & HH Sale', 'Tự động chia % hoa hồng cho Sale trực tiếp chốt và Trưởng phòng / Sàn theo từng giao dịch.', 'Tiền HH Sàn = Giá Chốt × % Sàn | Tiền HH Sale = Tiền HH Sàn × % Chia Sale', 'Chốt 3,6 Tỷ × 2% HH Sàn = 72 Triệu; Sale hưởng 55% = 39,6 Triệu; Sàn/QL giữ 45%.']
  ];
  shGuide.getRange(3, 1, guideRows.length, 5).setValues(guideRows).setWrap(true).setVerticalAlignment('top');
  shGuide.setColumnWidths(1, 5, 250);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA_NGHIEP_VU']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var cfgRows = [
    ['AGENCY_NAME', 'SÀN GIAO DỊCH BẤT ĐỘNG SẢN DIAMOND LAND PRO', 'Tên Sàn Bất Động Sản hiển thị trên Web App & Phiếu in'],
    ['HOTLINE', '1900 6688 - 0909 888 666', 'Hotline điều phối giỏ hàng & CSKH'],
    ['ADDRESS', 'Tầng 12, Tòa nhà Saigon Centre, Quận 1, TP. Hồ Chí Minh', 'Địa chỉ trụ sở sàn giao dịch'],
    ['DEFAULT_AGENCY_COMM_PCT', '2.0', 'Tỷ lệ hoa hồng Sàn thu mặc định (% giá trị giao dịch)'],
    ['DEFAULT_SALE_SHARE_PCT', '55', 'Tỷ lệ chia hoa hồng cho Sale chốt đơn (% trên tổng HH Sàn)'],
    ['HOLD_HOURS_LIMIT', '24', 'Thời gian giữ chỗ căn mặc định (Giờ)'],
    ['ALERT_EMAIL', 'giamdoc@diamondland.vn', 'Email Giám đốc nhận bản sao phiếu cọc & báo cáo'],
    ['ZALO_WEBHOOK_URL', '', 'Link Webhook Zalo OA / Bot (nếu để trống sẽ dùng Copy & Mở Zalo trực tiếp)'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email/Zalo khi lập phiếu (ON/OFF)'],
    ['BANK_INFO_QR', 'Vietcombank • STK: 0071000888999 • CTK: CONG TY BDS DIAMOND LAND', 'Tài khoản nhận đặt cọc hiển thị trên phiếu in'],
    ['COMM_DU_AN_MOI_SAN', '3.0', 'Hoa hồng Sàn - Dự Án Mới (%)'],
    ['COMM_DU_AN_MOI_SALE', '60', 'Tỷ lệ chia Sale - Dự Án Mới (%)'],
    ['COMM_CHO_THUE_SAN', '8.3', 'Hoa hồng Sàn - Cho Thuê (% giá trị hợp đồng năm / ~1 tháng thuê)'],
    ['COMM_CHO_THUE_SALE', '50', 'Tỷ lệ chia Sale - Cho Thuê (%)'],
    ['COMM_CHUYEN_NHUONG_SAN', '2.0', 'Hoa hồng Sàn - Chuyển Nhượng (%)'],
    ['COMM_CHUYEN_NHUONG_SALE', '55', 'Tỷ lệ chia Sale - Chuyển Nhượng (%)'],
    ['COMM_HOP_DONG_COC_SAN', '1.5', 'Hoa hồng Sàn - Hợp Đồng Cọc (%)'],
    ['COMM_HOP_DONG_COC_SALE', '50', 'Tỷ lệ chia Sale - Hợp Đồng Cọc (%)']
  ];
  shCfg.getRange(2, 1, cfgRows.length, 3).setValues(cfgRows);
  shCfg.setColumnWidths(1, 3, 280);

  // 3. PHAN_QUYEN
  var shUsers = ss.getSheetByName('PHAN_QUYEN');
  shUsers.getRange('A1:I1').setValues([[
    'USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI'
  ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var userRows = [
    ['admin_bds', 'admin123', 'Nguyễn Hoàng Minh (Giám Đốc Sàn)', 'RE_ADMIN', 'Ban Giám Đốc & Điều Hành', 'minh.nh@diamondland.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['truong_phong', 'tp123', 'Lê Thị Thanh Mai (Trưởng Phòng KD)', 'RE_MANAGER', 'Quản Lý Giỏ Hàng & Sale', 'mai.ltt@diamondland.vn', '0902223344', 'MANAGE_LISTING_AND_LEADS', 'HOAT_DONG'],
    ['sale_bds', 'sale123', 'Trần Bảo Long (Chuyên Viên BĐS)', 'RE_SALE', 'Môi Giới & Dẫn Khách', 'long.tb@diamondland.vn', '0903334455', 'VIEW_LISTING_AND_BOOK', 'HOAT_DONG'],
    ['ketoan_bds', 'kt123', 'Phạm Thu Hà (Kế Toán Giao Dịch)', 'RE_ACCOUNTANT', 'Hợp Đồng Cọc & Hoa Hồng', 'ha.pt@diamondland.vn', '0904445566', 'DEPOSIT_AND_COMMISSION', 'HOAT_DONG']
  ];
  shUsers.getRange(2, 1, userRows.length, 9).setValues(userRows);
  shUsers.setColumnWidths(1, 9, 170);

  // 4. GIO_HANG_BDS
  var shProp = ss.getSheetByName('GIO_HANG_BDS');
  shProp.getRange('A1:N1').setValues([[
    'MA_BDS', 'TEN_SAN_PHAM_DU_AN', 'LOAI_HINH', 'KHU_VUC', 'DIEN_TICH_M2',
    'GIA_NIEM_YET', 'DON_GIA_M2', 'PHAP_LY', 'HUONG_NHA', 'TRANG_THAI', 'SALE_GIU_CHO',
    'LOAI_GIAO_DICH', 'CHINH_SACH_VAY', 'TAI_LIEU_DU_AN'
  ]]).setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  var propRows = [
    ['BDS-001', 'Căn hộ Vinhomes Grand Park S2.05-1208 (2PN+)', 'CAN_HO', 'TP. Thủ Đức, TP.HCM', 68, 3600000000, 52941176, 'SO_HONG', 'Đông Nam', 'DA_DAT_COC', 'Trần Bảo Long', 'DU_AN_MOI', 'Techcombank hỗ trợ vay 70%, ân hạn gốc 24 tháng, LS 0% 18T', '[{"name":"Chinh_Sach_Ban_Hang_S205.pdf","type":"PDF","url":"https://drive.google.com"}]'],
    ['BDS-002', 'Nhà phố Thảo Điền Đường Xuân Thủy (1 Trệt 3 Lầu)', 'NHA_PHO', 'Thảo Điền, TP. Thủ Đức', 120, 24500000000, 204166667, 'SO_HONG', 'Nam', 'CON_HANG', '', 'CHUYEN_NHUONG', 'Vietcombank định giá 80%, vay tối đa 70% trong 20 năm', '[{"name":"So_Hong_Xuan_Thuy.pdf","type":"PDF","url":"https://drive.google.com"}]'],
    ['BDS-003', 'Biệt thự Đơn lập Riviera Cove Ven Sông', 'BIET_THU', 'Quận 9, TP. Thủ Đức', 320, 38000000000, 118750000, 'SO_HONG', 'Đông Nam', 'DANG_GIU_CHO', 'Lê Thị Thanh Mai', 'CHUYEN_NHUONG', 'BIDV hỗ trợ vay 65%, LS ưu đãi 6.5%/năm cố định 24T', '[{"name":"Ho_So_Phap_Ly_Riviera.docx","type":"WORD","url":"https://drive.google.com"}]'],
    ['BDS-004', 'Đất nền KDC Long Thành Riverside (Mặt tiền 16m)', 'DAT_NEN', 'Long Thành, Đồng Nai', 150, 2850000000, 19000000, 'SO_HONG', 'Đông Bắc', 'CON_HANG', '', 'HOP_DONG_COC', 'MB Bank cho vay 60% giá trị đất nền sổ riêng', '[{"name":"Bang_Gia_Long_Thanh.xlsx","type":"EXCEL","url":"https://drive.google.com"}]'],
    ['BDS-005', 'Shophouse Sala Sarimi Nguyễn Cơ Thạch', 'SHOPHOUSE', 'Thủ Thiêm, TP. Thủ Đức', 185, 42000000000, 227027027, 'HDMB', 'Tây Nam', 'DA_BAN', 'Trần Bảo Long', 'CHO_THUE', 'Hỗ trợ cọc thuê 3 tháng, thanh toán linh hoạt theo quý', '[{"name":"HD_Mau_Sala_Sarimi.docx","type":"WORD","url":"https://drive.google.com"}]']
  ];
  shProp.getRange(2, 1, propRows.length, 14).setValues(propRows);
  shProp.getRange(2, 6, propRows.length, 2).setNumberFormat('#,##0');
  shProp.setColumnWidths(1, 14, 180);

  // 5. KHACH_HANG_BDS
  var shLead = ss.getSheetByName('KHACH_HANG_BDS');
  shLead.getRange('A1:J1').setValues([[
    'MA_KH', 'HO_TEN_KHACH', 'SO_DIEN_THOAI', 'EMAIL', 'NHU_CAU',
    'NGAN_SACH_TOI_DA', 'KHU_VUC_QUAN_TAM', 'MUC_DO_NONG', 'SALE_PHU_TRACH', 'GHI_CHU_NHU_CAU'
  ]]).setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  var leadRows = [
    ['KH-BDS-01', 'Ông Trần Quốc Hùng', '0908111222', 'hung.tq@gmail.com', 'MUA_O', 26000000000, 'Thảo Điền / Quận 2', 'HOT', 'Trần Bảo Long', 'Cần nhà phố có thang máy, chốt trong tuần'],
    ['KH-BDS-02', 'Bà Nguyễn Lan Phương', '0912333444', 'phuong.nl@gmail.com', 'DAU_TU', 4000000000, 'TP. Thủ Đức / Đồng Nai', 'HOT', 'Trần Bảo Long', 'Đã xem căn S2.05, đang chuẩn bị tiền cọc'],
    ['KH-BDS-03', 'Anh Lê Minh Khôi', '0988555666', 'khoi.lm@gmail.com', 'MUA_O', 40000000000, 'Quận 9 / Ven sông', 'WARM', 'Lê Thị Thanh Mai', 'Quan tâm biệt thự Riviera Cove, đi xem cuối tuần'],
    ['KH-BDS-04', 'Chị Phạm Ngọc Ánh', '0933777888', 'anh.pn@gmail.com', 'DAU_TU', 3200000000, 'Long Thành, Đồng Nai', 'WARM', 'Trần Bảo Long', 'Tìm đất nền sổ đỏ gần sân bay Long Thành']
  ];
  shLead.getRange(2, 1, leadRows.length, 10).setValues(leadRows);
  shLead.getRange(2, 6, leadRows.length, 1).setNumberFormat('#,##0');
  shLead.setColumnWidths(1, 10, 180);

  // 6. LICH_DAN_KHACH
  var shTour = ss.getSheetByName('LICH_DAN_KHACH');
  shTour.getRange('A1:J1').setValues([[
    'MA_LICH', 'NGAY_HEN', 'GIO_HEN', 'MA_KH', 'TEN_KHACH',
    'MA_BDS', 'TEN_BDS', 'SALE_DAN_KHACH', 'TRANG_THAI', 'PHAN_HOI_SAU_XEM'
  ]]).setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  var tourRows = [
    ['TOUR-001', fmtDateOffset(0), '09:30', 'KH-BDS-01', 'Ông Trần Quốc Hùng', 'BDS-002', 'Nhà phố Thảo Điền Đường Xuân Thủy', 'Trần Bảo Long', 'DA_HEN', 'Khách hẹn xem sổ hồng bản chính tại nhà'],
    ['TOUR-002', fmtDateOffset(0), '14:30', 'KH-BDS-03', 'Anh Lê Minh Khôi', 'BDS-003', 'Biệt thự Đơn lập Riviera Cove Ven Sông', 'Lê Thị Thanh Mai', 'DA_HEN', 'Đã xin thẻ ra vào cổng bảo vệ khu biệt thự'],
    ['TOUR-003', fmtDateOffset(-2), '10:00', 'KH-BDS-02', 'Bà Nguyễn Lan Phương', 'BDS-001', 'Căn hộ Vinhomes Grand Park S2.05-1208', 'Trần Bảo Long', 'KHACH_CHOT_COC', 'Khách rất ưng view sông, đã chuyển cọc 100 triệu']
  ];
  shTour.getRange(2, 1, tourRows.length, 10).setValues(tourRows);
  shTour.setColumnWidths(1, 10, 175);

  // 7. GIAO_DICH_DAT_COC
  var shDeal = ss.getSheetByName('GIAO_DICH_DAT_COC');
  shDeal.getRange('A1:L1').setValues([[
    'MA_GD', 'NGAY_COC', 'MA_BDS', 'TEN_BDS', 'KHACH_MUA',
    'SDT_KHACH', 'GIA_CHOT_GD', 'TIEN_DAT_COC', 'NGAY_CONG_CHUNG', 'SALE_CHOT', 'TRANG_THAI', 'LOAI_GIAO_DICH'
  ]]).setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  var dealRows = [
    ['GD-BDS-001', fmtDateOffset(-2), 'BDS-001', 'Căn hộ Vinhomes Grand Park S2.05-1208', 'Bà Nguyễn Lan Phương', '0912333444', 3550000000, 100000000, fmtDateOffset(12), 'Trần Bảo Long', 'DA_DAT_COC', 'DU_AN_MOI'],
    ['GD-BDS-002', fmtDateOffset(-10), 'BDS-005', 'Shophouse Sala Sarimi Nguyễn Cơ Thạch', 'Công ty Minh Phát', '0909998877', 41500000000, 2000000000, fmtDateOffset(-1), 'Trần Bảo Long', 'HOAN_TAT', 'CHUYEN_NHUONG']
  ];
  shDeal.getRange(2, 1, dealRows.length, 12).setValues(dealRows);
  shDeal.getRange(2, 7, dealRows.length, 2).setNumberFormat('#,##0');
  shDeal.setColumnWidths(1, 12, 175);

  // 8. HOA_HONG_SAN
  var shComm = ss.getSheetByName('HOA_HONG_SAN');
  shComm.getRange('A1:L1').setValues([[
    'MA_PHIEU_HH', 'NGAY_CHOT', 'MA_GD', 'TEN_BDS', 'GIA_CHOT_GD',
    'PCT_HH_SAN', 'TIEN_HH_SAN', 'SALE_CHOT', 'PCT_CHIA_SALE', 'TIEN_HH_SALE', 'TRANG_THAI_CHI', 'LOAI_GIAO_DICH'
  ]]).setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  var commRows = [
    ['HH-001', fmtDateOffset(-2), 'GD-BDS-001', 'Căn hộ Vinhomes Grand Park S2.05-1208', 3550000000, 3.0, 106500000, 'Trần Bảo Long', 60, 63900000, 'CHO_CHI', 'DU_AN_MOI'],
    ['HH-002', fmtDateOffset(-10), 'GD-BDS-002', 'Shophouse Sala Sarimi Nguyễn Cơ Thạch', 41500000000, 2.0, 830000000, 'Trần Bảo Long', 55, 456500000, 'DA_CHI', 'CHUYEN_NHUONG']
  ];
  shComm.getRange(2, 1, commRows.length, 12).setValues(commRows);
  shComm.getRange(2, 5, commRows.length, 1).setNumberFormat('#,##0');
  shComm.getRange(2, 7, commRows.length, 1).setNumberFormat('#,##0');
  shComm.getRange(2, 10, commRows.length, 1).setNumberFormat('#,##0');
  shComm.setColumnWidths(1, 12, 175);

  // 9. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.getRange('A1:F1').setValues([[
    'THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG_TAC_DONG', 'CHI_TIET_THAY_DOI'
  ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([
    Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'),
    'SYSTEM_INSTALLER', 'RE_ADMIN', 'INIT_REAL_ESTATE_V43_DB', 'ALL_9_SHEETS',
    'Khởi tạo hoàn tất 9 Sheets Sàn Giao Dịch Bất Động Sản GS-008 v4.3 Commercial Pro'
  ]);
  shLog.setColumnWidths(1, 6, 195);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(defaultName) {
    var blankSh = ss.getSheetByName(defaultName);
    if (blankSh && ss.getSheets().length > 1) {
      try { ss.deleteSheet(blankSh); } catch (eDel) {}
    }
  });
  SpreadsheetApp.flush();

  return {
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    message: 'Đã khởi tạo thành công 9 Sheets Sàn Giao Dịch Bất Động Sản GS-008 v4.3!'
  };
}
