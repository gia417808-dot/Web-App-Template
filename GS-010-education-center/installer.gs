/**
 * GS-010 v4.3 COMMERCIAL PRO - QUẢN TRỊ TRUNG TÂM ĐÀO TẠO, TUYỂN SINH CRM & LỚP HỌC
 * File: installer.gs (Tự động khởi tạo 11 Sheets chuẩn EdTech & Trung tâm)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🎓 GS-010 Đào Tạo Pro')
    .addItem('🚀 Khởi Tạo / Đồng Bộ 11 Sheets Trung Tâm', 'setupEducationDatabase')
    .addToUi();
}

function fmtEduDate_(days) {
  var d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function ensureEduSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (headers && headers.length && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  }
  return sh;
}

function setupEducationDatabase(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đích.');
  var today = new Date();

  var sheetNames = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'KHOA_HOC_CHUONG_TRINH',
    'LOP_HOC_LICH_GIANG',
    'CRM_TUYEN_SINH_KANBAN',
    'HO_SO_HOC_VIEN',
    'DIEM_DANH_CHUYEN_CAN',
    'BANG_DIEM_DANH_GIA',
    'HOC_PHI_CONG_NO',
    'NHAT_KY_HE_THONG'
  ];
  sheetNames.forEach(function(n) {
    if (!ss.getSheetByName(n)) ss.insertSheet(n);
  });

  // 1. HUONG_DAN_SU_DUNG
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shG.clear();
  shG.getRange('A1:E1').merge()
    .setValue('🎓 CẨM NANG VẬN HÀNH TRUNG TÂM ĐÀO TẠO & TUYỂN SINH — GS-010 v4.3 PRO')
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shG.getRange('A2:E2').setValues([['PHÂN NHÓM', 'TÍNH NĂNG', 'GIẢI THÍCH', 'QUY CHUẨN', 'VÍ DỤ THỰC TẾ']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var gRows = [
    ['1. Tuyển sinh CRM Kanban', 'Kanban 4 cột + Import Excel/Drive', 'Theo dõi học viên từ Mới đăng ký → Đã test → Chờ đóng học phí → Đã nhập học.', 'Tự động gửi Email Giám đốc khi lên Chờ đóng phí / Nhập học', 'Import 50 lead từ Excel chiến dịch Facebook Ads'],
    ['2. Lớp học & Điểm danh', 'Điểm danh 1 chạm + Cảnh báo vắng', 'Giảng viên điểm danh nhanh theo lớp; nếu Vắng không phép tự báo Email quản lý/phụ huynh.', 'CO_MAT / VANG_CO_PHEP / VANG_KHONG_PHEP', 'Lớp IELTS-K12 vắng 1 học viên không phép -> Tự gửi Email'],
    ['3. Bảng điểm & Chứng nhận', 'Chấm điểm & In Chứng Nhận A4', 'Tính điểm TB tự động từ Đầu vào, Giữa kỳ, Cuối kỳ; in bảng điểm/chứng nhận hoàn thành.', 'TB = (GK*0.3 + CK*0.7) | >=8.5 Xuất sắc', 'Học viên Minh Anh đạt 8.8 -> In Chứng nhận A4'],
    ['4. Học phí & Công nợ', 'Biên lai A4/K80 + Nhắc nợ tự động', 'Quản lý học phí, học bổng, công nợ từng đợt; in biên lai QR ngân hàng và lịch báo cáo 08:00 sáng.', 'Còn nợ = Học phí - Giảm giá - Đã đóng', 'Thu đợt 1 5.000.000đ -> In biên lai K80']
  ];
  shG.getRange(3, 1, gRows.length, 5).setValues(gRows).setWrap(true);
  shG.setColumnWidths(1, 5, 225);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.clear();
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var cfgRows = [
    ['CENTER_NAME', 'HỌC VIỆN ĐÀO TẠO QUỐC TẾ EDUPRO ACADEMY', 'Tên Trung tâm hiển thị trên Web App & Biên lai'],
    ['HOTLINE', '1900 9988 - 0909 555 777', 'Hotline Tuyển sinh & CSKH Học viên'],
    ['ADDRESS', 'Số 88 Nguyễn Thị Minh Khai, Quận 3, TP.HCM', 'Địa chỉ cơ sở chính'],
    ['ALERT_EMAIL', 'giamdoc@edupro.vn', 'Email Giám đốc nhận báo cáo tuyển sinh & công nợ'],
    ['ZALO_WEBHOOK_URL', '', 'Webhook Zalo OA / Bot'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email cảnh báo (ON/OFF)'],
    ['BANK_INFO_QR', 'Techcombank • STK: 1903666888999 • CTK: HOC VIEN EDUPRO', 'Tài khoản nhận học phí hiển thị trên biên lai A4/K80']
  ];
  shCfg.getRange(2, 1, cfgRows.length, 3).setValues(cfgRows);
  shCfg.setColumnWidths(1, 3, 270);

  // 3. PHAN_QUYEN
  var shU = ss.getSheetByName('PHAN_QUYEN');
  shU.clear();
  shU.getRange('A1:I1').setValues([['USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  var uRows = [
    ['admin_edu', 'admin123', 'TS. Nguyễn Minh Đức (Giám Đốc)', 'EDU_ADMIN', 'Ban Giám Đốc', 'duc.nm@edupro.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['tuyensinh', 'ts123', 'Lê Thị Hồng Nhung (Tư Vấn Tuyển Sinh)', 'EDU_ADMISSION', 'Phòng Tuyển Sinh', 'nhung.lth@edupro.vn', '0902223344', 'CRM_ENROLLMENT', 'HOAT_DONG'],
    ['giangvien', 'gv123', 'ThS. Trần Quốc Việt (Giảng Viên)', 'EDU_TEACHER', 'Khối Chuyên Môn', 'viet.tq@edupro.vn', '0903334455', 'CLASS_ATTENDANCE_GRADE', 'HOAT_DONG'],
    ['ketoan_edu', 'kt123', 'Phạm Thảo Vy (Kế Toán Học Phí)', 'EDU_ACCOUNTANT', 'Tài Chính - Học Phí', 'vy.pt@edupro.vn', '0904445566', 'TUITION_RECEIPT', 'HOAT_DONG']
  ];
  shU.getRange(2, 1, uRows.length, 9).setValues(uRows);
  shU.setColumnWidths(1, 9, 170);

  // 4. KHOA_HOC_CHUONG_TRINH
  var shC = ss.getSheetByName('KHOA_HOC_CHUONG_TRINH');
  shC.clear();
  shC.getRange('A1:G1').setValues([['MA_KHOA', 'TEN_KHOA_HOC', 'DANH_MUC', 'SO_BUOI', 'HOC_PHI_CHUAN', 'TRANG_THAI', 'GIAO_TRINH_DRIVE_JSON']])
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');
  shC.getRange(2, 1, 3, 7).setValues([
    ['KH-IELTS-65', 'Luyện Thi IELTS Master 6.5+ (Cam kết đầu ra)', 'NGOAI_NGU', 36, 12500000, 'DANG_TUYEN', '[{"name":"De_Cuong_IELTS_65.pdf","type":"PDF","url":"https://drive.google.com"}]'],
    ['KH-DATA-PY', 'Phân Tích Dữ Liệu Python & AI Thực Chiến', 'CONG_NGHE', 24, 9800000, 'DANG_TUYEN', '[]'],
    ['KH-KIDS-ENG', 'Tiếng Anh Giao Tiếp Thiếu Nhi Starters', 'THIEU_NHI', 30, 6500000, 'DANG_TUYEN', '[]']
  ]);
  shC.getRange(2, 5, 3, 1).setNumberFormat('#,##0');
  shC.setColumnWidths(1, 7, 185);

  // 5. LOP_HOC_LICH_GIANG
  var shCl = ss.getSheetByName('LOP_HOC_LICH_GIANG');
  shCl.clear();
  shCl.getRange('A1:I1').setValues([['MA_LOP', 'TEN_LOP', 'MA_KHOA', 'GIANG_VIEN', 'LICH_HOC', 'PHONG_ZOOM', 'SI_SO_TOI_DA', 'TRANG_THAI', 'TAI_LIEU_LOP_JSON']])
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');
  shCl.getRange(2, 1, 2, 9).setValues([
    ['LOP-IELTS-K12', 'IELTS 6.5 Tối 2-4-6', 'KH-IELTS-65', 'ThS. Trần Quốc Việt', 'T2-T4-T6 (19:00-21:00)', 'Phòng 302 / Zoom 8812', 15, 'DANG_HOC', '[]'],
    ['LOP-PY-K05', 'Python Data Cuối Tuần', 'KH-DATA-PY', 'TS. Nguyễn Minh Đức', 'T7-CN (09:00-11:30)', 'Lab AI 201', 20, 'DANG_MO', '[]']
  ]);
  shCl.setColumnWidths(1, 8, 175);

  // 6. CRM_TUYEN_SINH_KANBAN
  var shCrm = ss.getSheetByName('CRM_TUYEN_SINH_KANBAN');
  shCrm.clear();
  shCrm.getRange('A1:J1').setValues([['MA_LEAD', 'HO_TEN', 'SO_DIEN_THOAI', 'EMAIL', 'KHOA_QUAN_TAM', 'HOC_PHI_DU_KIEN', 'NGUON_KHACH', 'KANBAN_STAGE', 'TU_VAN_VIEN', 'GHI_CHU']])
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');
  shCrm.getRange(2, 1, 3, 10).setValues([
    ['LD-001', 'Nguyễn Thảo My', '0908111333', 'my.nt@gmail.com', 'KH-IELTS-65', 12500000, 'Facebook Ads', 'CHO_DONG_HOC_PHI', 'Lê Thị Hồng Nhung', 'Đã test đạt 5.0, hẹn đóng phí tuần này'],
    ['LD-002', 'Trần Hoàng Nam', '0912444555', 'nam.th@gmail.com', 'KH-DATA-PY', 9800000, 'TikTok', 'DA_TEST_TRINH_DO', 'Lê Thị Hồng Nhung', 'Xin học thử 1 buổi tối thứ 7'],
    ['LD-003', 'Bé Bảo Hân (PH: Chị Lan)', '0988777666', 'lan.ph@gmail.com', 'KH-KIDS-ENG', 6500000, 'Giới thiệu', 'MOI_DANG_KY', 'Lê Thị Hồng Nhung', 'Cần tư vấn lịch học cuối tuần']
  ]);
  shCrm.getRange(2, 6, 3, 1).setNumberFormat('#,##0');
  shCrm.setColumnWidths(1, 10, 175);

  // 7. HO_SO_HOC_VIEN
  var shSt = ss.getSheetByName('HO_SO_HOC_VIEN');
  shSt.clear();
  shSt.getRange('A1:I1').setValues([['MA_HV', 'HO_TEN_HV', 'SO_DIEN_THOAI', 'EMAIL', 'MA_LOP', 'NGAY_NHAP_HOC', 'TRANG_THAI', 'GHI_CHU', 'TAI_LIEU_HO_SO_JSON']])
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');
  shSt.getRange(2, 1, 2, 9).setValues([
    ['HV-001', 'Phạm Gia Bảo', '0909222111', 'bao.pg@gmail.com', 'LOP-IELTS-K12', fmtEduDate_(-15), 'DANG_HOC', 'Mục tiêu 7.0 IELTS', '[]'],
    ['HV-002', 'Lê Minh Anh', '0933444555', 'anh.lm@gmail.com', 'LOP-IELTS-K12', fmtEduDate_(-15), 'DANG_HOC', 'Học bổng 10%', '[]']
  ]);
  shSt.setColumnWidths(1, 8, 175);

  // 8. DIEM_DANH_CHUYEN_CAN
  var shAtt = ss.getSheetByName('DIEM_DANH_CHUYEN_CAN');
  shAtt.clear();
  shAtt.getRange('A1:G1').setValues([['MA_DD', 'NGAY_HOC', 'MA_LOP', 'MA_HV', 'TEN_HV', 'TRANG_THAI_DD', 'GHI_CHU']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shAtt.getRange(2, 1, 2, 7).setValues([
    ['DD-001', fmtEduDate_(0), 'LOP-IELTS-K12', 'HV-001', 'Phạm Gia Bảo', 'CO_MAT', 'Đúng giờ'],
    ['DD-002', fmtEduDate_(0), 'LOP-IELTS-K12', 'HV-002', 'Lê Minh Anh', 'CO_MAT', 'Hoàn thành bài tập']
  ]);
  shAtt.setColumnWidths(1, 7, 170);

  // 9. BANG_DIEM_DANH_GIA
  var shGr = ss.getSheetByName('BANG_DIEM_DANH_GIA');
  shGr.clear();
  shGr.getRange('A1:I1').setValues([['MA_DIEM', 'MA_HV', 'TEN_HV', 'MA_LOP', 'DIEM_DAU_VAO', 'DIEM_GIUA_KY', 'DIEM_CUOI_KY', 'DIEM_TRUNG_BINH', 'XEP_LOAI']])
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');
  shGr.getRange(2, 1, 2, 9).setValues([
    ['BD-001', 'HV-001', 'Phạm Gia Bảo', 'LOP-IELTS-K12', 5.5, 6.5, 7.0, 6.9, 'KHA'],
    ['BD-002', 'HV-002', 'Lê Minh Anh', 'LOP-IELTS-K12', 6.0, 8.0, 8.5, 8.4, 'GIOI']
  ]);
  shGr.setColumnWidths(1, 9, 165);

  // 10. HOC_PHI_CONG_NO
  var shFee = ss.getSheetByName('HOC_PHI_CONG_NO');
  shFee.clear();
  shFee.getRange('A1:J1').setValues([['MA_PHIEU', 'NGAY_THU', 'MA_HV', 'TEN_HV', 'MA_KHOA', 'HOC_PHI_GOC', 'GIAM_GIA', 'DA_DONG', 'CON_NO', 'TRANG_THAI']])
    .setBackground('#4338CA').setFontColor('#FFFFFF').setFontWeight('bold');
  shFee.getRange(2, 1, 2, 10).setValues([
    ['HP-001', fmtEduDate_(-15), 'HV-001', 'Phạm Gia Bảo', 'KH-IELTS-65', 12500000, 0, 12500000, 0, 'HOAN_TAT'],
    ['HP-002', fmtEduDate_(-15), 'HV-002', 'Lê Minh Anh', 'KH-IELTS-65', 12500000, 1250000, 6000000, 5250000, 'CON_NO']
  ]);
  shFee.getRange(2, 6, 2, 4).setNumberFormat('#,##0');
  shFee.setColumnWidths(1, 10, 165);

  // 11. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.clear();
  shLog.getRange('A1:F1').setValues([['THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG', 'CHI_TIET']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), 'SYSTEM_INSTALLER', 'EDU_ADMIN', 'INIT_EDU_V43_DB', 'ALL_11_SHEETS', 'Khởi tạo hoàn tất 11 Sheets Trung Tâm Đào Tạo GS-010 v4.3']);
  shLog.setColumnWidths(1, 6, 190);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(dn) {
    var b = ss.getSheetByName(dn);
    if (b && ss.getSheets().length > 1) { try { ss.deleteSheet(b); } catch (e) {} }
  });
  SpreadsheetApp.flush();
}
