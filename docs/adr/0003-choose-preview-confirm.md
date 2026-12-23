# 0003 — Chọn việc, xem trước, xác nhận; mỗi đoàn một dáng xe

Trạng thái: chấp nhận (2026-12-23). Thay phần thao tác và thông báo của ADR 0002; các phần khác của ADR 0002 giữ nguyên.

## Bối cảnh

Chủ dự án muốn giao diện và hành vi thân thiện hơn, thiết kế lại phần 3D theo cách làm của
[Claude Code Game Studios](https://github.com/donchitos/claude-code-game-studios) (`ux-design`, `ux-review`, `art-bible`). Đối chiếu
với các checklist đó, bản cũ vướng ở chỗ: người mới không thấy mình làm được những việc gì; chạm nút là đi luôn, không biết trước hậu
quả; phải ngồi xem hết lượt bot; hợp đồng của đối thủ nằm trong Sổ cái dù cần cho mọi quyết định; năm xe chỉ khác màu.

## Quyết định

- Bốn việc luôn hiện ở khay dưới. Một lượt là: chọn việc, chọn đoàn hoặc ô, đọc điều sẽ xảy ra, bấm nút vàng. Chi tiết: `docs/UX.md`.
- Chạm thẳng vào xe trên sa bàn cũng chọn được đoàn.
- Phần diễn bỏ qua được (`Stage.skip`), trừ lúc trả hợp đồng. Việc nhỏ kể ở khay dưới; chỉ ngày mới và lúc trả tiền mới hiện trên bàn.
- Ván với bot có nút Gợi ý (nước bot Khó sẽ chọn). Ván online không có, để công bằng giữa bạn bè.
- Mỗi đoàn một dáng xe: mui vòm, rương cắt cạnh, tán lụa, mái vòm đồng, lều chóp. Kích thước chung không đổi nên `parking` giữ nguyên.
- Xúc xắc lăn trên đầu xe được thúc. Trang chủ nhìn sa bàn từ ngang tầm xe; bàn đấu vẫn một góc cố định.
- HUD chuyển từ gỗ tối sang giấy sáng, vàng cho việc cần làm, xanh ngọc cho thứ đang chọn.

Không cài bộ skill vào repo: nó kèm hook và quy trình riêng, chồng lên `AGENTS.md`.

## Hệ quả

- Mỗi nước tốn thêm một lần chạm so với trước.
- Khay dưới cao hơn, nên trên màn 360×640 đường đua uốn năm ô một hàng.
- Không đổi luật, bot hay protocol nên `RELEASE` giữ nguyên.
- Poster và ảnh nền trong `marketing/` còn là xe kiểu cũ cho tới khi chạy lại `pnpm --filter @caravan/client studio`.
