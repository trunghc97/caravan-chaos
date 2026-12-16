#!/bin/sh
# Sinh icon web, iOS, Android và màn chờ iOS từ một ảnh gốc. Cần ffmpeg. Chạy lại khi đổi icon: sh tools/make_app_icons.sh
set -eu
cd "$(dirname "$0")/.."
SRC=marketing/mvp1/caravan-chaos-icon-1024.png
BG=0x2a1b11
RES=client/android/app/src/main/res

make() { # make <filter> <file>
  ffmpeg -v error -y -i "$SRC" -filter_complex "$1" -frames:v 1 "$2"
}
# Bo góc: r là bán kính theo phần của cạnh (0.5 là hình tròn).
round() {
  echo "format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*lte(hypot(max(abs(X-W/2+0.5)-W*(0.5-$1),0),max(abs(Y-H/2+0.5)-H*(0.5-$1),0)),W*$1)'"
}

for size in 192 512; do make "scale=$size:$size:flags=lanczos" "client/public/icon-$size.png"; done

IOS=client/ios/App/App/Assets.xcassets
make "scale=1024:1024,format=rgb24" "$IOS/AppIcon.appiconset/AppIcon-512@2x.png"
for name in splash-2732x2732 splash-2732x2732-1 splash-2732x2732-2; do
  make "[0]scale=560:560,$(round 0.22)[i];color=$BG:s=2732x2732[b];[b][i]overlay=(W-w)/2:(H-h)/2,format=rgb24" "$IOS/Splash.imageset/$name.png"
done

# Android: lớp trước của icon thích ứng rộng 108dp, hệ điều hành chỉ để lộ khoảng 72dp ở giữa.
for entry in mdpi:48:108:76 hdpi:72:162:114 xhdpi:96:216:152 xxhdpi:144:324:228 xxxhdpi:192:432:304; do
  IFS=: read -r name legacy layer art <<EOF
$entry
EOF
  dir="$RES/mipmap-$name"
  make "scale=512:512,$(round 0.2),scale=$legacy:$legacy:flags=lanczos" "$dir/ic_launcher.png"
  make "scale=512:512,$(round 0.5),scale=$legacy:$legacy:flags=lanczos" "$dir/ic_launcher_round.png"
  make "scale=$art:$art:flags=lanczos,format=rgba,pad=$layer:$layer:(ow-iw)/2:(oh-ih)/2:color=black@0" "$dir/ic_launcher_foreground.png"
done
