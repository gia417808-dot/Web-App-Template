/**
 * GS-013 v4.3 COMMERCIAL PRO - QUẢN TRỊ PET SHOP, SPA THÚ CƯNG & PHÒNG KHÁM THÚ Y
 * File: installer.gs (Tự động khởi tạo 10 Sheets chuyên sâu Thú y, Kho hàng & Công nợ)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🐾 GS-013 Pet & Vet Pro')
    .addItem('🚀 Khởi Tạo / Đồng Bộ 10 Sheets Pet Shop & Thú Y', 'setupPetVetDatabase')
    .addToUi();
}

function fmtPetDate_(days) {
  var d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function setupPetVetDatabase(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đích.');
  var today = new Date();

  var sheetNames = [
    'HUONG_DAN_SU_DUNG',
    'CAU_HINH',
    'PHAN_QUYEN',
    'CHU_NUOI_KHACH_HANG',
    'HO_SO_THU_CUNG',
    'LICH_KHAM_SPA_KANBAN',
    'BENH_AN_TIEM_PHONG_VET',
    'KHO_HANG_PET_SHOP',
    'HOA_DON_CONG_NO_PET',
    'NHAT_KY_HE_THONG'
  ];
  sheetNames.forEach(function(n) { if (!ss.getSheetByName(n)) ss.insertSheet(n); });

  // 1. HUONG_DAN_SU_DUNG
  var shG = ss.getSheetByName('HUONG_DAN_SU_DUNG');
  shG.clear();
  shG.getRange('A1:E1').merge()
    .setValue('🐾 CẨM NANG VẬN HÀNH PET SHOP, SPA THÚ CƯNG & PHÒNG KHÁM THÚ Y — GS-013 v4.3 PRO')
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
  shG.getRange('A2:E2').setValues([['PHÂN NHÓM', 'TÍNH NĂNG', 'GIẢI THÍCH', 'QUY CHUẨN', 'VÍ DỤ THỰC TẾ']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shG.getRange(3, 1, 4, 5).setValues([
    ['1. Hồ Sơ Thú Cưng & Sổ Tiêm Drive', 'Quản lý giống, cân nặng & Upload sổ tiêm', 'Lưu thông tin chi tiết từng bé (Chó/Mèo), tiền sử dị ứng thuốc và upload ảnh/phiếu xét nghiệm lên Google Drive.', 'Tự nhắc lịch tiêm phòng / tẩy giun qua Email 08:00 sáng', 'Bé Mochi (Poodle 4.2kg) sắp đến hạn tiêm 7 bệnh'],
    ['2. Kanban Khám, Spa & Pet Hotel', 'Kanban 4 cột điều phối Bác sĩ & Chuồng', 'Theo dõi luồng: Đặt lịch → Đang khám/Spa → Lưu trú chuồng → Hoàn thành trả bé.', 'Gắn trực tiếp Bác sĩ Thú y hoặc Groomer phụ trách', 'BS. Hoàng khám da liễu cho bé Milo tại Phòng khám 1'],
    ['3. Kho Hàng Hóa Pet Shop & Thuốc Thú Y', 'Quản lý hạn sử dụng & Sửa nhanh List', 'Theo dõi tồn kho thức ăn hạt, pate, phụ kiện, vắc-xin kèm hạn dùng và cảnh báo tồn tối thiểu.', 'Hỗ trợ Import Excel / Sync Drive & File mẫu chuẩn', 'Royal Canin Mini Adult còn 4 túi -> Cảnh báo nhập hàng'],
    ['4. Kế Toán Thu Chi & Công Nợ', 'Hóa đơn A4/K80 + Theo dõi Công nợ', 'Lập hóa đơn dịch vụ thú y/Spa/bán hàng, trừ tiền đã trả ra công nợ còn lại, in A4/K80 kèm QR.', 'Tự động gửi Email khi phát sinh công nợ hoặc thu tiền', 'Tổng bill 2.500.000đ, cọc 1.000.000đ -> Còn nợ 1.500.000đ']
  ]).setWrap(true);
  shG.setColumnWidths(1, 5, 225);

  // 2. CAU_HINH
  var shCfg = ss.getSheetByName('CAU_HINH');
  shCfg.clear();
  shCfg.getRange('A1:C1').setValues([['THAM_SO', 'GIA_TRI', 'MO_TA']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shCfg.getRange(2, 1, 7, 3).setValues([
    ['CLINIC_NAME', 'BỆNH VIỆN THÚ Y & PET SHOP PAW CARE PRO', 'Tên Phòng khám / Pet Shop hiển thị trên App & Hóa đơn'],
    ['HOTLINE', '1900 5566 - 0909 222 888', 'Hotline cấp cứu thú y & đặt lịch Spa'],
    ['ADDRESS', 'Số 128 Phan Xích Long, Quận Phú Nhuận, TP.HCM', 'Địa chỉ cơ sở'],
    ['ALERT_EMAIL', 'giamdoc@pawcare.vn', 'Email Quản lý nhận báo cáo tiêm phòng, tồn kho & công nợ'],
    ['ZALO_WEBHOOK_URL', '', 'Webhook Zalo OA / Bot'],
    ['AUTO_NOTIFY_EMAIL_ZALO', 'ON', 'Tự động gửi Email cảnh báo (ON/OFF)'],
    ['BANK_INFO_QR', 'Vietcombank • STK: 0071000666888 • CTK: PHONG KHAM THU Y PAW CARE', 'Tài khoản nhận thanh toán QR']
  ]);
  shCfg.setColumnWidths(1, 3, 270);

  // 3. PHAN_QUYEN
  var shU = ss.getSheetByName('PHAN_QUYEN');
  shU.clear();
  shU.getRange('A1:I1').setValues([['USERNAME', 'MAT_KHAU', 'HO_TEN', 'VAI_TRO', 'BO_PHAN', 'EMAIL', 'SO_DIEN_THOAI', 'QUYEN_HAN', 'TRANG_THAI']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shU.getRange(2, 1, 4, 9).setValues([
    ['admin_pet', 'admin123', 'BS.CKI Trần Hoàng Nam (Giám Đốc)', 'PET_ADMIN', 'Ban Giám Đốc', 'nam.th@pawcare.vn', '0901112233', 'FULL_ACCESS', 'HOAT_DONG'],
    ['bacsi_vet', 'bs123', 'BSTY. Lê Thảo Vy (Bác Sĩ Điều Trị)', 'PET_VET', 'Khối Thú Y & Phẫu Thuật', 'vy.lt@pawcare.vn', '0902223344', 'VET_MEDICAL_KANBAN', 'HOAT_DONG'],
    ['letan_spa', 'lt123', 'Nguyễn Minh Thư (Lễ Tân & Grooming)', 'PET_RECEPTION', 'Lễ Tân & Spa Pet', 'thu.nm@pawcare.vn', '0903334455', 'BOOKING_PET_CRM', 'HOAT_DONG'],
    ['ketoan_pet', 'kt123', 'Phạm Quốc Khánh (Kế Toán Kho & Nợ)', 'PET_ACCOUNTANT', 'Kế Toán & Kho Hàng', 'khanh.pq@pawcare.vn', '0904445566', 'INVENTORY_AR_AP', 'HOAT_DONG']
  ]);
  shU.setColumnWidths(1, 9, 170);

  // 4. CHU_NUOI_KHACH_HANG
  var shOwn = ss.getSheetByName('CHU_NUOI_KHACH_HANG');
  shOwn.clear();
  shOwn.getRange('A1:H1').setValues([['MA_CHU', 'TEN_CHU_NUOI', 'SO_DIEN_THOAI', 'EMAIL', 'DIA_CHI', 'HANG_THE', 'TONG_CHI_TIEU', 'CONG_NO_HIEN_TAI']])
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
  shOwn.getRange(2, 1, 3, 8).setValues([
    ['CN-001', 'Chị Nguyễn Bảo Trâm', '0908111222', 'tram.nb@gmail.com', 'Phú Nhuận, TP.HCM', 'VIP_GOLD', 8500000, 0],
    ['CN-002', 'Anh Lê Hoàng Phúc', '0912333444', 'phuc.lh@gmail.com', 'Bình Thạnh, TP.HCM', 'SILVER', 3200000, 1200000],
    ['CN-003', 'Bạn Trần Ngọc Hân', '0988555666', 'han.tn@gmail.com', 'Quận 3, TP.HCM', 'MEMBER', 950000, 0]
  ]);
  shOwn.getRange(2, 7, 3, 2).setNumberFormat('#,##0');
  shOwn.setColumnWidths(1, 8, 175);

  // 5. HO_SO_THU_CUNG
  var shPet = ss.getSheetByName('HO_SO_THU_CUNG');
  shPet.clear();
  shPet.getRange('A1:I1').setValues([['MA_PET', 'TEN_BE', 'LOAI_GIONG', 'CAN_NANG_KG', 'MA_CHU', 'TEN_CHU_NUOI', 'TIEN_SU_BENH_DI_UNG', 'BAC_SI_PHU_TRACH', 'SO_TIEM_FILE_JSON']])
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
  shPet.getRange(2, 1, 3, 9).setValues([
    ['PET-001', 'Mochi', 'Chó Poodle Toy (Nâu)', 4.2, 'CN-001', 'Chị Nguyễn Bảo Trâm', 'Nhạy cảm kháng sinh nhóm Sulfa', 'BSTY. Lê Thảo Vy', '[]'],
    ['PET-002', 'Milo', 'Mèo Anh Lông Ngắn', 5.1, 'CN-002', 'Anh Lê Hoàng Phúc', 'Bình thường', 'BS.CKI Trần Hoàng Nam', '[]'],
    ['PET-003', 'Bơ', 'Chó Corgi Pembroke', 11.5, 'CN-003', 'Bạn Trần Ngọc Hân', 'Cần cắt tỉa lông 1 tháng/lần', 'BSTY. Lê Thảo Vy', '[]']
  ]);
  shPet.setColumnWidths(1, 9, 175);

  // 6. LICH_KHAM_SPA_KANBAN
  var shKb = ss.getSheetByName('LICH_KHAM_SPA_KANBAN');
  shKb.clear();
  shKb.getRange('A1:J1').setValues([['MA_LICH', 'NGAY_HEN', 'MA_PET', 'TEN_BE', 'TEN_CHU_NUOI', 'LOAI_DICH_VU', 'CHUONG_PHONG', 'BAC_SI_GROOMER', 'KANBAN_STAGE', 'PHI_DU_KIEN']])
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
  shKb.getRange(2, 1, 3, 10).setValues([
    ['LK-001', fmtPetDate_(0), 'PET-001', 'Mochi', 'Chị Nguyễn Bảo Trâm', 'KHAM_DA_LIEU_SPA', 'Phòng Khám 01', 'BSTY. Lê Thảo Vy', 'DANG_KHAM_SPA', 650000],
    ['LK-002', fmtPetDate_(0), 'PET-002', 'Milo', 'Anh Lê Hoàng Phúc', 'LUU_TRU_PET_HOTEL', 'Chuồng VIP C-03', 'BS.CKI Trần Hoàng Nam', 'CHO_LUU_TRU', 1200000],
    ['LK-003', fmtPetDate_(1), 'PET-003', 'Bơ', 'Bạn Trần Ngọc Hân', 'TIEM_VAC_XIN_7_BENH', 'Phòng Tiêm 02', 'BSTY. Lê Thảo Vy', 'DAT_LICH', 350000]
  ]);
  shKb.getRange(2, 10, 3, 1).setNumberFormat('#,##0');
  shKb.setColumnWidths(1, 10, 170);

  // 7. BENH_AN_TIEM_PHONG_VET
  var shMed = ss.getSheetByName('BENH_AN_TIEM_PHONG_VET');
  shMed.clear();
  shMed.getRange('A1:I1').setValues([['MA_BA', 'NGAY_KHAM', 'MA_PET', 'TEN_BE', 'CHAN_DOAN_VAC_XIN', 'DON_THUOC_LIEU_LUONG', 'BAC_SI_DIEU_TRI', 'NGAY_TAI_KHAM_TIEM', 'FILE_XET_NGHIEM_JSON']])
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
  shMed.getRange(2, 1, 2, 9).setValues([
    ['BA-001', fmtPetDate_(-1), 'PET-001', 'Mochi', 'Viêm da dị ứng nhẹ', 'Sữa tắm Ketoconazole + Thuốc bôi 7 ngày', 'BSTY. Lê Thảo Vy', fmtPetDate_(6), '[]'],
    ['BA-002', fmtPetDate_(-30), 'PET-002', 'Milo', 'Tiêm phòng 4 bệnh Mèo (Mũi 2)', 'Vacxin Nobivac Tricat Trio 1ml', 'BS.CKI Trần Hoàng Nam', fmtPetDate_(2), '[]']
  ]);
  shMed.setColumnWidths(1, 9, 175);

  // 8. KHO_HANG_PET_SHOP
  var shInvt = ss.getSheetByName('KHO_HANG_PET_SHOP');
  shInvt.clear();
  shInvt.getRange('A1:I1').setValues([['MA_SP', 'TEN_HANG_HOA_THUOC', 'NHOM_HANG', 'DON_VI', 'TON_KHO', 'TON_TOI_THIEU', 'GIA_NHAP', 'GIA_BAN', 'HAN_SU_DUNG']])
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
  shInvt.getRange(2, 1, 4, 9).setValues([
    ['SP-001', 'Hạt Royal Canin Poodle Adult 3Kg', 'THUC_AN', 'Túi', 18, 5, 420000, 560000, fmtPetDate_(240)],
    ['SP-002', 'Vắc-xin 7 Bệnh Chó (Nobivac DHPPi+RL)', 'THUOC_VAC_XIN', 'Liều', 6, 10, 140000, 280000, fmtPetDate_(90)],
    ['SP-003', 'Nhỏ Gáy Trị Ve Rận NexGard Spectra (3.5-7.5kg)', 'THUOC_VAC_XIN', 'Viên', 24, 8, 165000, 250000, fmtPetDate_(180)],
    ['SP-004', 'Sữa Tắm Khử Mùi SOS 530ml', 'PHU_KIEN_SPA', 'Chai', 12, 4, 95000, 165000, fmtPetDate_(365)]
  ]);
  shInvt.getRange(2, 7, 4, 2).setNumberFormat('#,##0');
  shInvt.setColumnWidths(1, 9, 175);

  // 9. HOA_DON_CONG_NO_PET
  var shBill = ss.getSheetByName('HOA_DON_CONG_NO_PET');
  shBill.clear();
  shBill.getRange('A1:J1').setValues([['MA_HD', 'NGAY_LAP', 'MA_CHU', 'TEN_CHU_NUOI', 'CHI_TIET_DICH_VU_HANG', 'TONG_TIEN', 'DA_THANH_TOAN', 'CON_NO', 'TRANG_THAI', 'NGUOI_LAP']])
    .setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
  shBill.getRange(2, 1, 2, 10).setValues([
    ['HD-PET-001', fmtPetDate_(-1), 'CN-001', 'Chị Nguyễn Bảo Trâm', 'Khám da liễu + Hạt Royal Canin 3Kg', 1210000, 1210000, 0, 'DA_THANH_TOAN', 'Phạm Quốc Khánh'],
    ['HD-PET-002', fmtPetDate_(0), 'CN-002', 'Anh Lê Hoàng Phúc', 'Lưu trú VIP C-03 (4 ngày) + Tiêm 4 bệnh', 2200000, 1000000, 1200000, 'CON_NO', 'Phạm Quốc Khánh']
  ]);
  shBill.getRange(2, 6, 2, 3).setNumberFormat('#,##0');
  shBill.setColumnWidths(1, 10, 175);

  // 10. NHAT_KY_HE_THONG
  var shLog = ss.getSheetByName('NHAT_KY_HE_THONG');
  shLog.clear();
  shLog.getRange('A1:F1').setValues([['THOI_GIAN', 'NGUOI_THUC_HIEN', 'VAI_TRO', 'HANH_DONG', 'DOI_TUONG', 'CHI_TIET']])
    .setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  shLog.appendRow([Utilities.formatDate(today, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), 'SYSTEM_INSTALLER', 'PET_ADMIN', 'INIT_PET_VET_V43_DB', 'ALL_10_SHEETS', 'Khởi tạo hoàn tất 10 Sheets Pet Shop & Thú Y GS-013 v4.3']);
  shLog.setColumnWidths(1, 6, 190);

  ['Sheet1', 'Trang tính1', 'Trang tính 1'].forEach(function(dn) {
    var b = ss.getSheetByName(dn);
    if (b && ss.getSheets().length > 1) { try { ss.deleteSheet(b); } catch (e) {} }
  });
  SpreadsheetApp.flush();
}
