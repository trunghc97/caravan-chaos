# 0002 — Bàn đấu là sa bàn 2.5D

Trạng thái: chấp nhận (2026-12-16)

## Bối cảnh

Bàn đấu đầu tiên là lưới phẳng kèm một bảng xếp hạng lớn. Chủ dự án muốn bàn đấu là trọng tâm, trông như game 2.5D có bối cảnh
thật, không mang vẻ ảnh AI; thứ hạng có thể ẩn; sự kiện hiện trên màn hình vài giây.

## Quyết định

- Dựng bằng three.js như Edicts of Empire (ADR 0015 bên đó), tải sau bằng dynamic import. Mô hình và chất liệu đều dựng bằng
  code, không có file tài nguyên.
- Camera nghiêng cố định, không xoay. Đường đua tự chọn cách uốn (3, 4 hoặc 5 ô một hàng) để ô đá to nhất trên màn hình.
- Sa bàn phủ kín màn hình; HUD nổi ở rìa. Các ô vẫn là nút HTML trong suốt đặt theo tọa độ chiếu, nên chạm và trình đọc màn
  hình dùng chung một đường.
- Mỗi đoàn là một xe gỗ mui vải. Nhiều xe cùng ô thì đậu cùng hướng vào chỗ cố định (`parking` trong `layout.ts`), mỗi xe mang số thứ hạng; xe được thúc đẩy các xe đứng trước
  đi cùng. Dữ liệu trong engine không đổi: cuối mảng là đầu hàng. Đã thử rồi bỏ: xe chồng lên nhau, xe nhiều tầng, thảm bay.
- Chỉ hỗ trợ màn hình dọc: app khóa xoay, web trên máy tính nằm trong khung dọc, web trên điện thoại xoay ngang thì nhắc xoay lại.
- Thao tác: chọn đoàn rồi chọn việc; hoặc chạm ô để đặt dấu. Thứ hạng chuyển vào Sổ cái.
- Sự kiện là thông báo tự tắt (`Stage.toasts`).
- Trang chủ dùng chính sa bàn làm nền, bỏ ảnh AI. Ảnh nền và poster chụp từ cùng bộ mô hình bằng
  `client/tools/studio.mjs`; icon giữ bản vẽ ban đầu theo ý chủ dự án.

## Hệ quả

- Cần WebGL 2. Máy không có sẽ thấy thông báo thay cho sa bàn.
- three.js ghim ở 0.180: từ 0.182 bóng đổ dùng so sánh depth texture, trên WebKit của iOS cả bàn bị tối. Chỉ nâng bản khi đã
  xem lại trên iPhone.
- Lúc yên, sa bàn vẽ khoảng 15 khung hình mỗi giây cho cờ bay; không tính lại bóng đổ.
- Không đổi luật, bot hay protocol nên `RELEASE` giữ nguyên.
