/**
 * GS-009 v4.3 COMMERCIAL PRO - QUẢN TRỊ SẢN XUẤT, ĐỊNH MỨC BOM & GIÁ THÀNH XƯỞNG
 * File: installer.gs (Tự động khởi tạo 9 Sheets chuẩn sản xuất & định mức BOM)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏭 GS-009 Sản Xuất & BOM')
    .addItem('🚀 Khởi Tạo / Đồng Bộ 9 Sheets Nhà Máy', 'setupManufacturingDatabase')
    .addToUi();
}

function fmtDateOffsetMfg_(days) {
  var d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function ensureMfgSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (headers && headers.length && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  }
  return sh;
}

function setupManufacturingDatabase(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đích.');
  var today = new Date();

  var sheetNames = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'KHO_NGUYEN_VAT_LIEU',
    'DINH_MUC_BOM',
    'KHACH_HANG_DAT_HANG',
    'LENH_SAN_XUAT',
    'NHAP_XUAT_KHO_SX',
    'KIEM_DINH_CHAT_LUONG_QC',
    'MAY_MOC_BAO_TRI_OEE',
    'NHAT_KY_HE_THONG'
  ];
  sheetNames.forEach(function(n) {
    if (!ss.getSheetByName(n)) ss.insertSheet(n);
  });

  // 1. HUONG_DAN_SU_DUNG
  var shGuide = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shGuide.clear();
  shGuide.getRange('A1:E1').merge()
    .setValue('🏭 CẨM NANG VẬN HÀNH SẢN XUẤT, ĐỊNH MỨC BOM & TÍNH GIÁ THÀNH — GS-009 v4.3 PRO')
    .setBackground('#9A3412').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shGuide.getRange('A2:E2').setValues([[
    'PHÂN NHÓM NGHIỆP VỤ', 'TÍNH NĂNG TRÊN APP', 'GIẢI THÍCH DỄ HIỂU', 'CÔNG THỨC & QUY CHUẨN', 'VÍ DỤ THỰC TẾ'
  ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var guideRows = [
    ['1. Định mức BOM & Hao hụt', 'Tính giá thành chuẩn theo BOM', 'Khai báo danh sách nguyên vật liệu (NVL) cần để sản xuất 1 đơn vị thành phẩm kèm % hao hụt.', 'Chi phí NVL/SP = Σ (Định mức × (1 + Hao hụt%) × Đơn giá NVL)', '1 Tủ điện cần 12kg thép (hao hụt 3%) + 1 Bộ CB + Sơn tĩnh điện'],
    ['2. CRM Đơn Hàng Kanban', 'Kanban 4 cột + Import Excel/Drive', 'Theo dõi khách đặt gia công/sản xuất từ Mới tiếp nhận → Báo giá BOM → Chốt đơn SX → Đã giao.', 'Tự động gửi Email Giám đốc khi đơn lên Báo giá hoặc Chốt SX', 'Đơn hàng Công ty Minh Phát chốt 50 tủ điện -> Tự tạo Lệnh SX'],
    ['3. Lệnh Sản Xuất & Trừ Kho', 'Lập LSX & Xuất NVL tự động', 'Khi lập hoặc hoàn thành Lệnh sản xuất, hệ thống tính tổng NVL cần dùng và cảnh báo nếu dưới tồn tối thiểu.', 'Giá thành SX = Tổng NVL + Nhân công trực tiếp + Chi phí SXC', 'LSX-001 sản xuất 50 cái -> Xuất kho tự động 618kg thép tấm'],
    ['4. In Chứng Từ A4 / K80', 'In LSX, Phiếu Giá Thành, Phiếu Xuất', 'Xuất bản in A4/K80 đầy đủ chữ ký Giám đốc, Quản đốc, Thủ kho và QR thanh toán.', 'Hỗ trợ in trực tiếp hoặc gửi Email/Zalo cho khách & quản lý', 'In Lệnh Sản Xuất LSX-001 giao xuống chuyền lắp ráp']
  ];
  shGuide.getRange(3, 1, guideRows.length, 5).setValues(guideRows).setWrap(true);
  shGuide.setColumnWidths(1, 5, 230);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.clear();
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA_NGHIEP_VU']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var cfgRows = [
    ['FACTORY_NAME', 'NHÀ MÁY CƠ KHÍ & SẢN XUẤT CÔNG NGHIỆP ĐẠI PHÁT PRO', 'Tên Nhà máy / Xưởng hiển thị trên App & Phiếu in'],
    ['HOTLINE', '1900 8899 - 0908 666 999', 'Hotline điều phối sản xuất & kinh doanh B2B'],
    ['ADDRESS', 'Lô B4, KCN Amata, TP. Biên Hòa, Đồng Nai', 'Địa chỉ nhà máy sản xuất'],
    ['DEFAULT_WASTE_PCT', '3.0', 'Tỷ lệ hao hụt NVL mặc định (%)'],
    ['DEFAULT_OVERHEAD_PCT', '12', 'Tỷ lệ chi phí sản xuất chung mặc định (% trên NVL)'],
    ['ALERT_EMAIL', 'giamdoc@daiphatmfg.vn', 'Email Giám đốc nhận cảnh báo đơn chốt & tồn kho thấp'],
    ['ZALO_WEBHOOK_URL', '', 'Webhook Zalo OA / Bot (nếu để trống dùng Copy & Mở Zalo)'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email cảnh báo cho Quản lý (ON/OFF)'],
    ['BANK_INFO_QR', 'ACB • STK: 188999666 • CTK: CONG TY SAN XUAT DAI PHAT', 'Tài khoản nhận thanh toán đơn hàng gia công']
  ];
  shCfg.getRange(2, 1, cfgRows.length, 3).setValues(cfgRows);
  shCfg.setColumnWidths(1, 3, 270);

  // 3. PHAN_QUYEN
  var shUsers = ss.getSheetByName('PHAN_QUYEN');
  shUsers.clear();
  shUsers.getRange('A1:I1').setValues([[
    'USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI'
  ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var userRows = [
    ['admin_sx', 'admin123', 'Nguyễn Văn Hùng (Giám Đốc Nhà Máy)', 'MFG_ADMIN', 'Ban Giám Đốc', 'hung.nv@daiphatmfg.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['kehoach_bom', 'kh123', 'Trần Minh Tuấn (Kế Hoạch & BOM)', 'MFG_PLANNER', 'Phòng Kỹ Thuật - BOM', 'tuan.tm@daiphatmfg.vn', '0902223344', 'PLANNER_BOM_CRM', 'HOAT_DONG'],
    ['quandoc_xuong', 'qd123', 'Lê Quốc Bảo (Quản Đốc Phân Xưởng)', 'MFG_SUPERVISOR', 'Phân Xưởng Sản Xuất', 'bao.lq@daiphatmfg.vn', '0903334455', 'PRODUCTION_FLOOR', 'HOAT_DONG'],
    ['ketoan_kho', 'kt123', 'Phạm Ngọc Lan (Kế Toán Kho & Giá Thành)', 'MFG_ACCOUNTANT', 'Kho NVL & Giá Thành', 'lan.pn@daiphatmfg.vn', '0904445566', 'WAREHOUSE_COSTING', 'HOAT_DONG']
  ];
  shUsers.getRange(2, 1, userRows.length, 9).setValues(userRows);
  shUsers.setColumnWidths(1, 9, 170);

  // 4. KHO_NGUYEN_VAT_LIEU
  var shMat = ss.getSheetByName('KHO_NGUYEN_VAT_LIEU');
  shMat.clear();
  shMat.getRange('A1:I1').setValues([[
    'MA_NVL', 'TEN_NGUYEN_VAT_LIEU', 'NHOM_NVL', 'DON_VI_TINH', 'TON_KHO_HIEN_TAI',
    'TON_TOI_THIEU', 'DON_GIA_BINH_QUAN', 'NHA_CUNG_CAP', 'TAI_LIEU_COA_JSON'
  ]]).setBackground('#9A3412').setFontColor('#FFFFFF').setFontWeight('bold');
  var matRows = [
    ['NVL-001', 'Thép tấm SS400 dày 1.5mm', 'KIM_LOAI', 'Kg', 2500, 500, 22500, 'Thép Hòa Phát', '[{"name":"COA_Thep_SS400.pdf","type":"PDF","url":"https://drive.google.com"}]'],
    ['NVL-002', 'Bột sơn tĩnh điện Xám Công Nghiệp', 'HOA_CHAT', 'Kg', 180, 50, 145000, 'Jotun Việt Nam', '[]'],
    ['NVL-003', 'Bộ khóa & bản lề Inox 304', 'PHU_KIEN', 'Bộ', 420, 100, 85000, 'Cơ khí Tân Tiến', '[]'],
    ['NVL-004', 'Dây đồng bọc PVC 2.5mm2', 'DIEN_TU', 'Mét', 480, 600, 18500, 'CFT Vina Copper', '[]']
  ];
  shMat.getRange(2, 1, matRows.length, 9).setValues(matRows);
  shMat.getRange(2, 5, matRows.length, 3).setNumberFormat('#,##0');
  shMat.setColumnWidths(1, 9, 175);

  // 5. DINH_MUC_BOM
  var shBom = ss.getSheetByName('DINH_MUC_BOM');
  shBom.clear();
  shBom.getRange('A1:J1').setValues([[
    'MA_BOM', 'MA_THANH_PHAM', 'TEN_THANH_PHAM', 'MA_NVL', 'TEN_NVL',
    'DINH_MUC_1_SP', 'HAO_HUT_PCT', 'DON_GIA_NVL', 'THANH_TIEN_SP', 'GHI_CHU_KY_THUAT'
  ]]).setBackground('#9A3412').setFontColor('#FFFFFF').setFontWeight('bold');
  var bomRows = [
    ['BOM-001', 'TP-TU-01', 'Tủ Điện Công Nghiệp 800x600x250', 'NVL-001', 'Thép tấm SS400 dày 1.5mm', 18.5, 3, 22500, 428738, 'Cắt laser CNC + Chấn gấp'],
    ['BOM-002', 'TP-TU-01', 'Tủ Điện Công Nghiệp 800x600x250', 'NVL-002', 'Bột sơn tĩnh điện Xám Công Nghiệp', 0.8, 5, 145000, 121800, 'Phun sơn 2 lớp sấy 190 độ'],
    ['BOM-003', 'TP-TU-01', 'Tủ Điện Công Nghiệp 800x600x250', 'NVL-003', 'Bộ khóa & bản lề Inox 304', 2.0, 0, 85000, 170000, 'Lắp hoàn thiện cánh tủ'],
    ['BOM-004', 'TP-THANG-01', 'Thang Cáp Mạ Kẽm 200x100 (2.5m)', 'NVL-001', 'Thép tấm SS400 dày 1.5mm', 11.2, 2, 22500, 257040, 'Đột lỗ tiêu chuẩn']
  ];
  shBom.getRange(2, 1, bomRows.length, 10).setValues(bomRows);
  shBom.getRange(2, 8, bomRows.length, 2).setNumberFormat('#,##0');
  shBom.setColumnWidths(1, 10, 175);

  // 6. KHACH_HANG_DAT_HANG (CRM + Kanban)
  var shCust = ss.getSheetByName('KHACH_HANG_DAT_HANG');
  shCust.clear();
  shCust.getRange('A1:J1').setValues([[
    'MA_KH', 'TEN_KHACH_HANG_DOANH_NGHIEP', 'SO_DIEN_THOAI', 'EMAIL', 'SAN_PHAM_QUAN_TAM',
    'GIA_TRI_DU_KIEN', 'SO_LUONG_DAT', 'TRANG_THAI_KANBAN', 'NV_PHU_TRACH', 'GHI_CHU_DON_HANG'
  ]]).setBackground('#9A3412').setFontColor('#FFFFFF').setFontWeight('bold');
  var custRows = [
    ['KH-SX-01', 'Công ty TNHH Cơ Điện Minh Phát', '0908111222', 'minhphat@gmail.com', 'Tủ Điện Công Nghiệp 800x600x250', 75000000, 50, 'CHOT_DON_SX', 'Trần Minh Tuấn', 'Đã cọc 40%, yêu cầu giao trong 10 ngày'],
    ['KH-SX-02', 'Nhà Thầu Xây Dựng An Gia', '0912333444', 'angia.cons@gmail.com', 'Thang Cáp Mạ Kẽm 200x100 (2.5m)', 42000000, 120, 'BAO_GIA_BOM', 'Trần Minh Tuấn', 'Đang duyệt bản vẽ kỹ thuật & báo giá BOM'],
    ['KH-SX-03', 'Xưởng Lắp Ráp Tân Bình', '0988555666', 'tanbinh.ind@gmail.com', 'Tủ Điện Công Nghiệp 800x600x250', 30000000, 20, 'MOI_TIEP_NHAN', 'Lê Quốc Bảo', 'Mới gửi yêu cầu qua Zalo']
  ];
  shCust.getRange(2, 1, custRows.length, 10).setValues(custRows);
  shCust.getRange(2, 6, custRows.length, 1).setNumberFormat('#,##0');
  shCust.setColumnWidths(1, 10, 180);

  // 7. LENH_SAN_XUAT
  var shOrd = ss.getSheetByName('LENH_SAN_XUAT');
  shOrd.clear();
  shOrd.getRange('A1:L1').setValues([[
    'MA_LSX', 'NGAY_LAP', 'MA_KH', 'TEN_KHACH_HANG', 'MA_THANH_PHAM', 'TEN_THANH_PHAM',
    'SO_LUONG_SX', 'NGAY_GIAO_HAN', 'TO_CHUYEN_SX', 'CHI_PHI_NVL_BOM', 'CHI_PHI_NC_SXC', 'TRANG_THAI'
  ]]).setBackground('#9A3412').setFontColor('#FFFFFF').setFontWeight('bold');
  var ordRows = [
    ['LSX-001', fmtDateOffsetMfg_(-2), 'KH-SX-01', 'Công ty TNHH Cơ Điện Minh Phát', 'TP-TU-01', 'Tủ Điện Công Nghiệp 800x600x250', 50, fmtDateOffsetMfg_(7), 'Chuyền Cơ Khí A1', 36026900, 8500000, 'DANG_SX'],
    ['LSX-002', fmtDateOffsetMfg_(-5), 'KH-SX-02', 'Nhà Thầu Xây Dựng An Gia', 'TP-THANG-01', 'Thang Cáp Mạ Kẽm 200x100 (2.5m)', 40, fmtDateOffsetMfg_(2), 'Chuyền Đột Dập B2', 10281600, 2400000, 'QC_KIEM_DINH']
  ];
  shOrd.getRange(2, 1, ordRows.length, 12).setValues(ordRows);
  shOrd.getRange(2, 10, ordRows.length, 2).setNumberFormat('#,##0');
  shOrd.setColumnWidths(1, 12, 170);

  // 8. NHAP_XUAT_KHO_SX
  var shMove = ss.getSheetByName('NHAP_XUAT_KHO_SX');
  shMove.clear();
  shMove.getRange('A1:H1').setValues([[
    'MA_PHIEU', 'NGAY_CHUNG_TU', 'LOAI_PHIEU', 'MA_LSX', 'MA_VT_TP', 'TEN_VAT_TU_TP', 'SO_LUONG', 'NGUOI_LAP'
  ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shMove.appendRow(['XK-001', fmtDateOffsetMfg_(-2), 'XUAT_NVL_SX', 'LSX-001', 'NVL-001', 'Thép tấm SS400 dày 1.5mm', 953, 'Phạm Ngọc Lan']);
  shMove.setColumnWidths(1, 8, 175);

  // 9. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.clear();
  shLog.getRange('A1:F1').setValues([[
    'THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG_TAC_DONG', 'CHI_TIET_THAY_DOI'
  ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([
    Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'),
    'SYSTEM_INSTALLER', 'MFG_ADMIN', 'INIT_MFG_BOM_V43_DB', 'ALL_9_SHEETS',
    'Khởi tạo hoàn tất 9 Sheets Quản Trị Sản Xuất & BOM GS-009 v4.3 Commercial Pro'
  ]);
  shLog.setColumnWidths(1, 6, 195);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(dn) {
    var b = ss.getSheetByName(dn);
    if (b && ss.getSheets().length > 1) {
      try { ss.deleteSheet(b); } catch (e) {}
    }
  });
  SpreadsheetApp.flush();
}
