# Client: web, iOS, Android

```sh
pnpm --filter @caravan/client dev      # http://localhost:5183, nạp nóng; phòng online cần Worker ở cổng 8788
pnpm --filter @caravan/client test     # svelte-check + Vitest
```

## App iOS và Android

`ios/` và `android/` là dự án gốc do Capacitor tạo, có commit. Sau mỗi lần sửa giao diện, từ gốc repo:

```sh
pnpm build
pnpm --filter @caravan/client native:sync
```

**Android** (cần JDK 21 và Android SDK):

```sh
cd client/android && ./gradlew assembleDebug
```

APK nằm ở `client/android/app/build/outputs/apk/debug/`.

**iOS** (cần Xcode):

```sh
pnpm --filter @caravan/client exec cap open ios
```

Chọn máy rồi bấm Run.

### Server mà app gọi tới

`.env.native` chứa địa chỉ Worker đã phát hành. Để app gọi server trên máy mình, tạo `client/.env.native.local` (git bỏ qua):

```
VITE_SERVER_URL=http://<IP máy>:8788
```

iOS chấp nhận HTTP trong mạng nội bộ; Android thì không, nên trên Android chỉ thử online được với server HTTPS.
**Xóa file này trước khi build bản phát hành**, rồi chạy lại `native:sync`.

### Đưa lên store

Cần chủ dự án tự làm, repo không chứa thứ gì để ký:

- iOS: chọn Team trong Xcode (target App, Signing & Capabilities), rồi Product → Archive.
- Android: tạo keystore riêng, giữ ngoài repo, rồi Build → Generate Signed App Bundle trong Android Studio.
- Tăng số phiên bản ở cả hai dự án cho mỗi lần tải lên.

Ảnh và lời giới thiệu: `marketing/mvp1/`. Đổi icon: thay ảnh gốc rồi chạy `sh tools/make_app_icons.sh`.
