# Caravan Chaos — giới thiệu và thiết kế

## Một câu

Game cược đua đoàn buôn theo lượt cho 2–4 người: bạn không điều khiển tay đua nào, bạn mua niềm tin vào chúng rồi chen vào
cuộc đua để niềm tin ấy thành sự thật.

## Bối cảnh

Mỗi sớm ở chợ sa mạc, năm đoàn buôn cùng rời cổng: **Saffron** chở gia vị, **Glassback** chở thủy tinh, **Manta** chở lụa,
**Brasswing** chở đồ đồng, **Onyx** đi dưới trăng. Đường hẹp, nên đoàn tới sau phải chen lên đầu hàng. Thương nhân
đứng hai bên đường không đua; họ ký hợp đồng, đặt ốc đảo, vẽ ảo ảnh và thúc xe.

## Dành cho ai

- Nhóm 2–4 người muốn một ván ngắn trên điện thoại, học luật trong một phút.
- Người chơi một mình trên đường đi, không có mạng.

## Điều gì làm nó vui

1. **Xếp hàng.** Chỗ đứng trong hàng quan trọng không kém số ô. Đoàn bét có thể được đẩy lên dẫn đầu.
2. **Biết đoàn, không biết mấy ô.** Người chơi chọn đoàn nào đi nhưng xúc xắc quyết định 1–3 ô. Luôn có tính toán, không bao giờ
   chắc chắn.
3. **Ký sớm hay ký muộn.** Đợi thêm thì biết nhiều hơn, nhưng ngày (hoặc cả cuộc đua) có thể khép lại trước khi tới lượt.
4. **Phá kèo.** Một ảo ảnh đúng chỗ đáng giá hơn một hợp đồng. Mọi hợp đồng đều công khai nên ai cũng biết phải phá ai.

## Nhịp một ván

Đầu ngày thứ hạng còn mờ, người chơi đặt dấu và ký hợp đồng chung cuộc rẻ. Giữa ngày số đoàn còn lại ít dần, hợp đồng chặng
dễ đoán hơn. Cuối ngày ai cũng muốn người khác thúc xe trước. Từ khoảng ngày thứ ba, một lần thúc xe có thể kết thúc cả cuộc đua.

Với bốn bot, đa số ván dài 3–5 ngày (đo ở `BALANCE.md`).

## Chế độ chơi

| Chế độ | Mô tả |
| --- | --- |
| Chơi với bot | 1 người và 1–3 bot. Chạy hoàn toàn trên máy, tự lưu sau mỗi nước. |
| Chơi với bạn bè | Phòng riêng theo mã 5 ký tự, 2–4 ghế. Chủ phòng chọn mức bot cho ghế trống hoặc không dùng bot. |

## Bot

Bot thấy đúng những gì người chơi thấy; không bot nào biết trước xúc xắc.

| Mức | Cách chơi |
| --- | --- |
| Dễ | Chọn loại hành động theo tỉ lệ cố định, thiên về đoàn đang dẫn. Hay cược theo đám đông. |
| Vừa | Thử nhẩm vài diễn biến, ký hợp đồng lãi nhất. Dấu đường và thúc xe chơi theo cảm tính. |
| Khó | Thử nhẩm nhiều diễn biến hơn, so mọi hành động theo phần lợi hơn đối thủ. Biết đặt dấu để phá kèo người khác. |

## Hình ảnh và giọng văn

Một sa bàn chợ sa mạc nhìn nghiêng dưới nắng xiên: cát, đá lát, nhà gạch bùn, xe gỗ; HUD giấy da sáng. Bàn đấu chiếm
trọn màn hình, thông tin phụ nằm trong Sổ cái. Mỗi đoàn khác nhau cả dáng xe, màu lẫn biểu tượng để người mù
màu vẫn phân biệt được. Câu chữ ngắn, gọi đúng tên việc sẽ xảy ra, tiếng Việt là bản gốc.

## Phạm vi bản 1.0

- Không có tiền thật, mua hàng hay quảng cáo. Dinar chỉ tồn tại trong một ván.
- Không có tài khoản, bảng xếp hạng hay chat.
- Không chép tên, hình hay câu chữ của board game đua cược khác.
