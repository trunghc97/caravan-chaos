# Thiết kế trải nghiệm

Đọc trước khi sửa giao diện. Quyết định và lý do: ADR 0002, 0003.

## Nguyên tắc

- Sa bàn là chính. Một thứ chỉ được nằm trên HUD khi thiếu nó người chơi sẽ quyết định kém đi.
- Chưa bấm nút vàng thì chưa có gì xảy ra. Người chơi được chạm thử thoải mái.
- Nói hậu quả bằng lời trước khi xác nhận, nói lý do khi không làm được. Không để nút mờ mà không giải thích.
- Không thông tin nào chỉ dựa vào màu: đoàn có dáng xe, tên và dấu hiệu; hợp đồng chặng tròn, chung cuộc vuông.
- Chờ đợi thì bỏ qua được. Riêng lúc trả tiền luôn dừng lại cho người chơi thấy.

## Màn chơi, từ trên xuống

| Vùng | Có gì |
| --- | --- |
| Đầu | Quay lại, ngày và lượt của ai (nền vàng khi tới lượt bạn), đồng hồ khi online, luật, Sổ cái |
| Người chơi | Tên, dinar, hợp đồng đang giữ của từng người theo thứ tự lượt |
| Sa bàn | Đường đua; thông báo ngày mới và trả hợp đồng, chạm để tắt |
| Khay: việc | Thúc xe, Cược chặng, Chung cuộc, Đặt dấu, kèm số lần còn lại |
| Khay: đích | Năm đoàn kèm thứ hạng; hoặc ốc đảo / ảo ảnh khi đặt dấu |
| Khay: xác nhận | Câu xem trước và nút vàng. Chưa chọn gì: nút Gợi ý (ván với bot). Đang diễn: lời kể và nút Bỏ qua |

Chiều cao khay không đổi giữa các trạng thái, nếu không camera sẽ xê dịch theo.

## Thao tác

| Người chơi làm | Kết quả |
| --- | --- |
| Chạm một đoàn (trên bàn hoặc ở khay) | Chọn đoàn cho việc đang mở; các xe sẽ đi cùng nhún lên, ô có thể tới viền đứt |
| Chạm một ô trên đường | Chuyển sang Đặt dấu và hiện dấu mờ ở ô đó |
| Chạm lại thứ đang chọn | Bỏ chọn |
| Bấm nút vàng | Gửi nước đi; khay về Thúc xe |

Chưa tới lượt vẫn chọn và xem trước được, chỉ nút vàng bị khóa.

## Lần chơi đầu

Trang chủ có nút Chơi ngay, vào thẳng ván với bot Dễ. Ở lượt đầu tiên hiện ba thẻ ngắn (mục tiêu, bốn việc, chạm thử), bỏ qua được và
không hiện lại (`caravan.coached` trong localStorage).

## Tiếp cận

- Nút chính cao ít nhất 44px, chữ ít nhất 12px, chữ tối trên nền sáng.
- Mọi việc làm được bằng bàn phím: ô và khay là nút HTML. Vùng chạm trên xe chỉ là lối tắt nên ẩn với trình đọc màn hình.
- Máy bật giảm chuyển động: xe tới thẳng ô, xúc xắc hiện luôn kết quả, không nhún.
