# Hướng dẫn cho agent (và người) làm việc trong repo này

Áp dụng cho mọi công cụ: Claude Code, Codex, Copilot, Cursor, hay người viết tay.

## Dự án là gì

Caravan Chaos: game cược đua đoàn buôn theo lượt trên mobile cho 2–4 người, một ván vài phút. Năm đoàn buôn đua trên
một thương lộ sa mạc; không ai sở hữu đoàn nào, người chơi ký hợp đồng đặt cược vào chúng. Chơi một mình với bot
(không cần mạng) hoặc lập phòng online với bạn bè, bot lấp ghế trống.

Toàn bộ mã là TypeScript trong một monorepo pnpm: client Svelte đóng gói iOS/Android bằng Capacitor, server chạy trên
Cloudflare Workers + Durable Objects (ADR 0001).

## Đọc gì trước khi làm

1. `docs/RULES.md` — đặc tả luật. Bắt buộc khi chạm luật, bot hoặc giao diện ván đấu.
2. `docs/GDD.md` — game này là gì, cho ai, điều gì làm nó vui.
3. `docs/ARCHITECTURE.md` — các gói, luồng dữ liệu, phòng online.
4. `docs/BALANCE.md` — cách đo cân bằng và số liệu gần nhất.
5. `docs/UX.md` — bố cục và thao tác. Đọc khi sửa giao diện.
6. `docs/OPEN_QUESTIONS.md` — việc chủ dự án chưa quyết. Đừng tự quyết thay.
7. `worker/README.md`, `client/README.md` khi chạy server hoặc build app.

## Quy tắc cứng

- `rules-engine/` thuần và tất định: không I/O, không đồng hồ, không random ngoài RNG có seed nằm trong state. ESLint
  chặn vi phạm.
- Con số của luật chỉ nằm trong `rules-engine/src/data.ts`. Nơi khác đọc `RULES`, không chép lại số. Tài liệu có nhắc
  số (`docs/RULES.md`, `docs/GDD.md`, `README.md`) thì sửa cùng lúc.
- Giao diện không tự tính luật. Nước đi hợp lệ lấy từ engine (`legalActions`, `can…`), kết quả lấy từ `applyAction`.
- Trạng thái RNG là bí mật duy nhất của ván. Server chỉ gửi `playerView(state)`. Bot cũng chỉ nhận `PlayerView`.
- Bot nhận số ngẫu nhiên qua tham số; không gọi `Math.random` hay đồng hồ trong `bots/`.
- Sa bàn 2.5D (`client/src/board3d/`, ADR 0002) chỉ hiển thị, không tính luật. Góc nhìn cố định, vật liệu mờ như mô hình sơn
  tay; không neon, không bóng loáng, không ảnh nền do AI tạo. Mô hình và chất liệu dựng bằng code.
- Token ghế không được xuất hiện trong URL, log, hay tin gửi cho người khác.
- Đổi luật thì cập nhật cùng lúc: `docs/RULES.md`, `client/src/rulebook.ts` (cả tiếng Việt và tiếng Anh), test.
- Chuỗi hiển thị có đủ hai bản `vi` và `en` trong `client/src/strings/`.
- Đổi kiến trúc hoặc quyết định khó đảo ngược: thêm ADR trong `docs/adr/`.

## Phát hành

- **Chỉ deploy lên Cloudflare khi chủ dự án yêu cầu phát hành.** Không deploy để thử; mọi việc thử chạy ở local bằng
  `wrangler dev`.
- Đổi luật, bot, hoặc bất kỳ thông điệp nào trong `protocol/` thì tăng `RELEASE` trong `protocol/src/index.ts` trước khi
  phát hành. Client khác số với server sẽ bị yêu cầu cập nhật, nên app trên store và Worker phải ra cùng số.
- Không đổi `name` trong `worker/wrangler.toml` sau khi phát hành: đó là địa chỉ mà app đã cài gọi tới.
- Không commit keystore, chứng chỉ, mật khẩu ký hay `.env*.local`.
- Các bước phát hành: `worker/README.md` (server và web), `client/README.md` (iOS, Android).

## Định nghĩa "xong"

1. `pnpm check` thoát mã 0.
2. Hành vi mới có test.
3. Chạm luật hoặc bot: chạy simulator theo `docs/BALANCE.md`, ghi số mới vào đó.
4. Chạm giao diện: tự xem trên khung điện thoại dọc (360×640 và 390×844). Game khóa màn hình dọc, không làm bố cục ngang.
5. Tài liệu liên quan đã cập nhật.
6. Báo cáo trung thực: cái gì đã kiểm, cái gì chưa, cái gì còn lỗi.

## Lệnh

Cần Node.js ≥ 22.13 và pnpm 12 (chưa có pnpm thì thay `pnpm` bằng `npx pnpm@12`).

```sh
pnpm install                                # cài dependency
pnpm check                                  # lint + build + test; chạy trước mỗi commit
pnpm build && pnpm --filter @caravan/worker dev   # cả game (web + server) ở http://localhost:8788
pnpm --filter @caravan/client dev           # sửa giao diện có nạp nóng, cổng 5183; gọi server ở cổng 8788
pnpm simulate --games 2000 --bots hard,normal,easy,easy --seed caravan
pnpm --filter @caravan/client native:sync   # chép bản web mới vào dự án iOS và Android
```

Các gói đọc `dist/` của nhau: sửa `rules-engine`, `bots` hoặc `protocol` xong phải `pnpm build` lại.

## Quy ước

- Mã nguồn, id, tên file: tiếng Anh. Tài liệu, chú thích và chuỗi mặc định: tiếng Việt.
- Commit nhỏ, mỗi commit một ý.
