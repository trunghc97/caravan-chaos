# Cân bằng

Chạy khi đổi luật hoặc bot. Simulator kiểm bất biến sau mỗi nước (dinar không âm, đủ năm đoàn, ván phải kết thúc…) và dừng ngay
khi có vi phạm.

```sh
pnpm build
pnpm simulate --games 2000 --bots hard,hard,hard,hard --seed caravan
pnpm simulate --games 2000 --bots hard,normal,easy,easy --seed caravan
```

Thêm `--json` để lấy báo cáo máy đọc được. Cùng seed, cùng mã nguồn luôn cho cùng kết quả.

## Cần giữ

- Không có vi phạm bất biến.
- Bốn bot cùng mức: mỗi ghế và mỗi vị trí trong thứ tự lượt thắng gần 25%.
- Khó thắng Vừa, Vừa thắng Dễ, rõ rệt.

Ván hòa được chia đều cho những người cùng thắng.

## Số liệu bản 1.0 (1000 ván mỗi dòng)

| Bàn | Kết quả |
| --- | --- |
| Khó – Vừa | 78,8% – 21,2% |
| Vừa – Dễ | 91,4% – 8,6% |
| Khó – Dễ | 97,3% – 2,8% |
| Khó, Vừa, Dễ, Dễ | 59,9% – 38,2% – 0,8% – 1,2% |
| Bốn bot cùng mức | mỗi ghế và mỗi vị trí lượt khoảng 23–27% |

Một ván dài khoảng 40–78 hành động, đa số 3–5 ngày.

**Điểm yếu đã biết:** bốn bot Khó hòa 47,7% số ván, xem OQ-1.
