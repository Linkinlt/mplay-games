# Kho game Mplay

App Mplay đọc file `games.json` ở đây để hiện danh sách game trong mục **Kho game**.

Chỉ đưa vào đây game **được phép chia sẻ miễn phí** (game homebrew có giấy phép cho tải lại, hoặc game do chính mình làm).

## Thêm một game

1. Tải file game (ví dụ `.nes`) vào thư mục `roms/nes/` của repo này.
2. Thêm một mục vào `games.json`:

```json
{
  "id": "ten-game",
  "name": "Tên game hiện trong app",
  "system": "nes",
  "file": "ten-game.nes",
  "url": "https://raw.githubusercontent.com/Linkinlt/mplay-games/main/roms/nes/ten-game.nes",
  "size": 40976,
  "author": "Tác giả",
  "license": "Giấy phép (ví dụ: miễn phí chia sẻ)",
  "description": "Mô tả ngắn"
}
```

`system` là: `nes`, `snes`, `md` (Mega Drive), `psx` (PS1)...

## Thông báo & hướng dẫn

Mục "Thông báo & hướng dẫn" trong app đọc file `news.json`. Sửa file này trên GitHub là app cập nhật, không cần ra bản mới.
Mỗi mục gồm `title` (tiêu đề), `date` (ngày, có thể để trống) và `body` (nội dung, xuống dòng bằng `\n`). Mục đầu danh sách hiện trên cùng.
