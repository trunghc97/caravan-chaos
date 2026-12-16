# Caravan Chaos

![Năm đoàn buôn trên thương lộ sa mạc](marketing/mvp1/caravan-chaos-background-1920x1080.png)

**Đua lữ hành. Đặt cược. Lật kèo phiên chợ.**

Năm đoàn buôn lao qua sa mạc và không đoàn nào là của bạn. Bạn chỉ có 24 dinar, vài bản hợp đồng và con mắt nhìn kèo.
Đoàn tới sau chen lên đầu hàng rồi được xe phía sau đẩy đi miễn phí, nên kẻ đang bét bảng có thể dẫn đầu chỉ sau một
lượt.

- 2–4 người, mỗi ván vài phút.
- Chơi một mình với bot ba mức dễ, vừa, khó. Không cần mạng, thoát ra vẫn giữ ván đang chơi.
- Chơi với bạn bè bằng mã phòng 5 ký tự. Thiếu người thì bot ngồi vào ghế trống.
- iOS, Android và trình duyệt. Tiếng Việt và tiếng Anh. Không cần tài khoản.

## Luật trong một phút

Mỗi lượt bạn làm **một** việc:

| Hành động | Giá | Kết quả |
| --- | --- | --- |
| **Thúc xe** | miễn phí | Chọn một đoàn chưa đi hôm nay; xúc xắc cho nó chạy 1–3 ô, đẩy theo mọi đoàn đứng trước nó trong ô. |
| **Hợp đồng chặng** | 2 dinar | Đoán đoàn dẫn đầu khi hết ngày. Nhất trả 8, nhì trả 4. |
| **Hợp đồng chung cuộc** | 1 dinar | Đoán thứ hạng khi cuộc đua kết thúc. Nhất trả 14, nhì 7, ba 3. |
| **Đặt dấu đường** | miễn phí, 1 lần mỗi ngày | Ốc đảo đẩy đoàn dừng ở đó thêm 1 ô; ảo ảnh kéo lùi 1 ô. |

Khi cả năm đoàn đã đi thì hết ngày: trả hợp đồng chặng, xóa dấu đường, sang ngày mới với một sự kiện sa mạc. Có đoàn
tới ô 15 là ván dừng ngay; ai nhiều dinar nhất thắng.

Luật đầy đủ: [docs/RULES.md](docs/RULES.md). Giới thiệu và ý đồ thiết kế: [docs/GDD.md](docs/GDD.md).

## Chạy thử

Cần Node.js ≥ 22.13 và pnpm 12 (chưa có thì thay `pnpm` bằng `npx pnpm@12`).

```sh
pnpm install
pnpm build
pnpm --filter @caravan/worker dev
```

Mở http://localhost:8788. Lệnh này chạy cả game lẫn server phòng online ngay trên máy, không cần tài khoản Cloudflare.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `rules-engine/` | Luật: thuần, tất định. Mọi con số ở `src/data.ts`. |
| `bots/` | Bot ba mức, dùng chung cho ván một mình và phòng online. |
| `protocol/` | Thông điệp giữa client và server, số phát hành. |
| `simulator/` | Cho bot đấu hàng nghìn ván để kiểm luật và cân bằng. |
| `worker/` | Server trên Cloudflare Workers; mỗi phòng một Durable Object. |
| `client/` | Giao diện Svelte, bản web/PWA, app iOS và Android (Capacitor). |
| `marketing/` | Ảnh và lời giới thiệu cho store. |
| `docs/` | Luật, thiết kế, kiến trúc, cân bằng, ADR. |

## Phát triển và phát hành

- Quy tắc làm việc cho người và agent: [AGENTS.md](AGENTS.md). Trước mỗi commit: `pnpm check`.
- Build app iOS/Android: [client/README.md](client/README.md).
- Phát hành lên Cloudflare: [worker/README.md](worker/README.md).
- Kiến trúc: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
