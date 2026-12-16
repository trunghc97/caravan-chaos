# Server (Cloudflare Workers)

Một Worker phát bản web của game và giữ các phòng online, mỗi phòng một Durable Object. Thiết kế: `docs/ARCHITECTURE.md`.

## Chạy ở local

Không cần tài khoản Cloudflare. Từ gốc repo:

```sh
pnpm build
pnpm --filter @caravan/worker dev
```

Game ở http://localhost:8788. Điện thoại cùng mạng Wi-Fi mở `http://<IP máy>:8788`.

Test chạy Worker thật trong workerd:

```sh
pnpm --filter @caravan/worker test
```

## Phát hành lên Cloudflare

Chỉ làm khi chủ dự án yêu cầu.

1. Đã đổi luật, bot hoặc protocol so với bản trước thì tăng `RELEASE` trong `protocol/src/index.ts`.
2. Ở gốc repo, `pnpm check` phải đạt. Lệnh này cũng tạo `client/dist` mà Worker sẽ phát.
3. Chủ dự án đăng nhập một lần:

   ```sh
   pnpm --filter @caravan/worker exec wrangler login
   ```

4. Xem trước gói, không gửi gì lên:

   ```sh
   pnpm --filter @caravan/worker bundle
   ```

5. Phát hành:

   ```sh
   pnpm --filter @caravan/worker deploy:release
   ```

6. Wrangler in ra địa chỉ. Mở `<địa chỉ>/api/health`, kiểm số phát hành, rồi chơi thử một phòng.
7. So địa chỉ với `VITE_SERVER_URL` trong `client/.env.native`. Khác thì sửa và build lại app, nếu không app trên điện thoại
   không chơi online được.

Phòng đang chơi dở khi đổi `RELEASE` sẽ không vào tiếp được.

## Cấu hình

`wrangler.toml`: `ENTER_LIMIT` giới hạn tạo và vào phòng theo IP; `TIME_SCALE` nhân mọi thời gian chờ (test đặt nhỏ). Các mốc
45 giây, 8 giây và 1 giờ nằm đầu `src/room-do.ts`. Không có secret nào.
