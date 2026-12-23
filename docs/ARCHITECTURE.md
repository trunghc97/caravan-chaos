# Kiến trúc

```
            rules-engine  (luật, RNG có seed)
             │        │
           bots    protocol  (thông điệp, RELEASE)
          /  │  \   /    \
 simulator   │   worker   client
             └─────────────┘   client chạy engine + bot ngay trên máy khi chơi một mình
```

## Engine

- `createGame(players, rng)` và `applyAction(state, seat, action)` trả về `{ state, events }`. Không sửa state đầu vào.
- `GameState` = `PlayerView` + `rng`. `playerView()` bỏ `rng`; đó là thứ duy nhất được gửi đi hoặc đưa cho bot.
- `events` kể lại chuyện vừa xảy ra để client diễn hoạt và ghi nhật ký. State đã là kết quả cuối, nên bỏ qua `events` vẫn
  đúng ván.

## Client

Svelte 5. Ván một mình và phòng online cùng một giao diện `match.ts`; màn ván đấu không biết mình đang chơi kiểu nào.

- `solo-match.svelte.ts`: engine + bot chạy trên máy, lưu state vào bộ nhớ của trình duyệt sau mỗi nước.
- `online/`: `api.ts` (tạo, vào phòng), `connection.ts` (WebSocket, tự nối lại), `online-room.svelte.ts` (trạng thái phòng).
- `stage.svelte.ts`: diễn lần lượt các `events` rồi mới hiện state mới; giữ các thông báo đang hiện.
- `board3d/` và `Diorama.svelte`: sa bàn three.js, tải sau; `Game.svelte` là HUD nổi bên trên (ADR 0002, 0003; bố cục và thao tác: `UX.md`).
- Bản web do chính Worker phát nên gọi `/api` cùng origin. App iOS/Android mang theo toàn bộ giao diện và gọi server ở
  `VITE_SERVER_URL` (`client/.env.native`).

## Server

Một Worker (`worker/src/index.ts`) phát bản web và chuyển `/api/*` tới Durable Object của phòng. Mỗi phòng là một `RoomDO`,
tên là mã phòng, dữ liệu trong SQLite của chính nó. Không có database chung.

| Route | Việc |
| --- | --- |
| `GET /api/health` | Trạng thái và số phát hành |
| `POST /api/rooms` | Tạo phòng, trả mã phòng và token ghế |
| `POST /api/rooms/:code/join` | Vào phòng, trả token ghế |
| `GET /api/rooms/:code/ws` | WebSocket. Tin đầu tiên phải là `hello` kèm token |

- `room.ts` là logic phòng thuần (ghế, chủ phòng, bot, hành động); `room-do.ts` lo kết nối, lưu trữ và hẹn giờ.
- WebSocket dùng chế độ ngủ đông: phòng không có việc thì không tốn thời gian chạy. `ping` được Cloudflare trả lời mà không
  đánh thức phòng.
- Hạn lượt, nước đi của bot và dọn phòng bỏ không đều dùng alarm, nên còn nguyên sau khi phòng ngủ.
- Sau mỗi thay đổi, server gửi **toàn bộ** trạng thái phòng. Nối lại chỉ là nhận tin kế tiếp, không cần phát lại lịch sử.
- Hành động mang theo `version` người chơi đang nhìn; lệch thì bị bỏ. Nhờ đó bấm hai lần hoặc gửi trễ không gây hại.

## Bảo mật

- Token ghế sinh ngẫu nhiên, chỉ gửi trong thân tin, không nằm trong URL và không gửi cho người khác.
- Mọi tin từ client được kiểm bằng schema; mọi hành động do engine kiểm.
- Tạo và vào phòng giới hạn 20 lần mỗi phút cho mỗi địa chỉ IP, để chặn dò mã phòng.
- Không thu thập dữ liệu cá nhân. Tên hiển thị nằm trong phòng và mất khi phòng bị xóa.

## Số phát hành

`RELEASE` trong `protocol/src/index.ts`. Client khác số với server nhận lỗi `release_mismatch`. Chỉ có một Worker, nên khi
phát hành số mới thì phòng online của bản cũ ngừng hoạt động và phòng đang chơi dở không vào tiếp được. Ván một mình
không bị ảnh hưởng.
