# Luật Caravan Chaos

Bản đặc tả. Con số do `rules-engine/src/data.ts` quyết định; nếu bảng dưới đây lệch với file đó thì tài liệu sai. Bản rút
gọn trong game nằm ở `client/src/rulebook.ts`.

## Thông số

| Thông số | Giá trị |
| --- | --- |
| Người chơi | 2–4 (người hoặc bot) |
| Đoàn buôn | 5: Saffron, Glassback, Manta, Brasswing, Onyx |
| Thương lộ | 16 ô, đánh số 0–15; ô 0 xuất phát, ô 15 là đích |
| Dinar ban đầu | 24 |
| Số ô mỗi lần thúc xe | 1, 2 hoặc 3 ô, xác suất bằng nhau |
| Hợp đồng chặng | giá 2, trả 8 / 4 cho hạng nhất / nhì, tối đa 2 mỗi ngày |
| Hợp đồng chung cuộc | giá 1, trả 14 / 7 / 3 cho hạng nhất / nhì / ba, tối đa 3 mỗi ván |
| Dấu đường | 1 mỗi người mỗi ngày, miễn phí |

## 1. Mục tiêu

Có nhiều dinar nhất khi cuộc đua kết thúc. Không ai sở hữu đoàn buôn nào.

## 2. Chuẩn bị

1. Năm đoàn xếp thành một hàng ở ô 0 theo thứ tự ngẫu nhiên.
2. Thứ tự lượt được xáo ngẫu nhiên và giữ nguyên cả ván.
3. Mỗi người nhận 24 dinar.
4. Ngày 1 bắt đầu bằng một sự kiện (mục 8).

## 3. Thứ hạng

- Đoàn ở ô xa hơn đứng trước.
- Cùng một ô, đoàn đứng gần đầu hàng hơn xếp trên.

Vì vậy thứ hạng không bao giờ có hai đoàn bằng nhau.

## 4. Lượt chơi

Người giữ lượt phải làm đúng **một** trong bốn hành động, rồi tới lượt người kế tiếp. Không được bỏ lượt. Luôn có ít nhất
một đoàn để thúc nên luôn có nước đi. Thứ tự lượt chạy liên tục qua các ngày, không quay lại người đầu.

### 4.1 Thúc xe

1. Chọn một đoàn chưa đi trong ngày.
2. Xúc xắc cho đoàn đó chạy 1–3 ô về phía đích. Người chơi biết đoàn nào sẽ đi nhưng không biết đi mấy ô.
3. Nó đẩy mọi đoàn đứng **trước** nó trong ô đi cùng, giữ nguyên thứ tự. Đoàn đứng sau ở lại.
4. Nhóm vừa đi chen lên **đầu** hàng có sẵn ở ô dừng.

Đoàn được đẩy theo vẫn chưa tính là đã đi: hôm nay nó còn được thúc một lần.

### 4.2 Hợp đồng chặng

Trả 2 dinar, chọn một đoàn. Cuối ngày, hợp đồng trả 8 nếu đoàn đứng nhất, 4 nếu đứng nhì, còn lại mất trắng. Mỗi người tối
đa 2 hợp đồng mỗi ngày, không ký hai lần cho cùng một đoàn trong ngày.

### 4.3 Hợp đồng chung cuộc

Trả 1 dinar, chọn một đoàn. Cuối ván, hợp đồng trả 14, 7 hoặc 3 nếu đoàn đứng nhất, nhì hoặc ba. Mỗi người tối đa 3 hợp
đồng cả ván, mỗi đoàn một. Giá và tiền thưởng không đổi theo thời điểm ký.

### 4.4 Đặt dấu đường

Đặt một dấu lên ô từ 1 đến 14 chưa có dấu. Ô có đoàn đang đứng vẫn đặt được.

- **Ốc đảo**: nhóm dừng đúng ô này đi thêm 1 ô.
- **Ảo ảnh**: nhóm dừng đúng ô này lùi 1 ô.

Mỗi người đặt 1 dấu mỗi ngày.

## 5. Dấu đường hoạt động thế nào

- Chỉ kích hoạt khi đoàn **dừng** đúng ô. Đi ngang qua thì không.
- Mỗi lần thúc xe chỉ kích hoạt tối đa một dấu: ô tới sau khi bị dời có dấu khác cũng không tính.
- Dấu tác động mọi đoàn, không riêng đoàn người đặt cược, và **không** mất đi sau khi kích hoạt.
- Nhóm bị dời, kể cả lùi, vẫn chen lên đầu hàng có sẵn.
- Ốc đảo ở ô 14 đưa đoàn về đích.

## 6. Hết ngày

Ngày kết thúc khi cả năm đoàn đã được thúc:

1. Trả mọi hợp đồng chặng theo thứ hạng hiện tại, rồi bỏ chúng.
2. Xóa mọi dấu đường.
3. Cả năm đoàn lại được thúc; mỗi người lại có 2 hợp đồng chặng và 1 dấu đường.
4. Sự kiện ngày mới (mục 8).

Hợp đồng chung cuộc được giữ nguyên.

## 7. Kết thúc ván

Ván dừng **ngay** khi có đoàn tới ô 15, dù trong ngày còn đoàn chưa đi:

1. Trả hợp đồng chặng của ngày đang chơi.
2. Trả mọi hợp đồng chung cuộc.
3. Ai nhiều dinar nhất thắng. Bằng nhau thì cùng thắng.

## 8. Sự kiện đầu ngày

Rút ngẫu nhiên một trong bốn sự kiện, xác suất bằng nhau. Mỗi sự kiện đặt sẵn một dấu không thuộc về ai ở ô ngay trước đoàn
mục tiêu (giới hạn trong ô 1–14).

| Sự kiện | Đoàn mục tiêu | Dấu |
| --- | --- | --- |
| Gió thuận | đoàn đứng chót | ốc đảo |
| Cát lún | đoàn dẫn đầu | ảo ảnh |
| Đường tắt | đoàn dẫn đầu của hàng đông nhất; bằng nhau thì hàng ở ô xa hơn | ốc đảo |
| Bão cát | một đoàn ngẫu nhiên | ảo ảnh |

## 9. Thông tin công khai

Mọi thứ trên bàn đều công khai: dinar, hợp đồng của từng người, dấu đường, đoàn nào chưa đi. Chỉ số xúc xắc sắp ra là không
ai biết trước, kể cả bot.

## 10. Phòng online

Không phải luật bàn cờ; các mốc thời gian nằm trong `worker/src/room-do.ts`.

- Mỗi lượt có 45 giây. Hết giờ, server đi thay người đó một nước và ván tiếp tục.
- Người đang mất kết nối được đi thay sau 8 giây mỗi lượt. Vào lại lúc nào cũng lấy lại ghế.
- Rời phòng giữa ván thì bot giữ ghế tới hết ván.
- Khi không còn ai kết nối, ván tạm dừng. Phòng bỏ không 1 giờ thì bị xóa.

## Ví dụ

Ô 6 có Manta, đứng trước nó là Onyx. Ô 8 có Saffron. Bạn thúc Manta và xúc xắc ra 2: Manta đẩy Onyx tới ô 8, cả hai
chen lên trước Saffron. Từ đầu hàng xuống, ô 8 là Onyx, Manta, Saffron. Onyx dẫn đầu dù không được thúc, và vẫn còn lượt đi
của nó hôm nay.
