# 0001 — Một codebase TypeScript, server trên Cloudflare

Trạng thái: chấp nhận (2026-12-16)

## Bối cảnh

Bản MVP1 gồm app Flutter chứa luật bằng Dart, khung server Go chưa có luật, lược đồ PostgreSQL và Redis chưa dùng, cùng một
bản thử HTML. Muốn chơi online phải viết luật lần thứ hai và thuê máy chủ chạy liên tục. Chủ dự án yêu cầu viết lại toàn bộ theo
cách của Edicts of Empire để deploy lên Cloudflare.

## Quyết định

- Monorepo pnpm, TypeScript. Một engine luật dùng chung cho client, server, bot và simulator.
- Client Svelte; app iOS và Android đóng gói bằng Capacitor.
- Server là một Cloudflare Worker, mỗi phòng một Durable Object với SQLite riêng. Không dùng PostgreSQL, Redis, Docker.
- Không có tài khoản; mã phòng và token ghế là đủ.
- Khác Edicts of Empire: chỉ một Worker, không có gateway chạy nhiều release song song. Một ván chỉ vài phút và không có
  dữ liệu người chơi dùng chung, nên chấp nhận ngắt phòng cũ khi phát hành.

## Thay đổi luật đi kèm

- Mọi người bắt đầu với 24 dinar. Trước đây người có 24, bot có 22.
- Bằng dinar thì cùng thắng.

## Hệ quả

- Mã cũ (`mobile/`, `backend/`, `db/`, `prototype-web/`, `docker-compose.yml`) bị xóa; xem lại ở commit `c03e96c`.
- Dữ liệu lưu trong app Flutter cũ không chuyển sang app mới.
