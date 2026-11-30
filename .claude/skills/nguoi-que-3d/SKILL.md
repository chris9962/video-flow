---
name: nguoi-que-3d
description: Làm video Shorts/Reels/TikTok dọc 9:16 kể chuyện lạ bằng hoạt hình người que 2D (đầu tròn, viền đen dày, mắt sụp) đứng trong cảnh 3D three.js, camera trôi liên tục ít cắt, giọng đọc nhanh, phụ đề 1-2 chữ, nhạc marimba. Mọi thứ dựng bằng code trong nguoi-que/tools, không cần After Effects hay Blender. Dùng khi chủ máy nhắc "người que", "stick figure", "video hoạt hình kể chuyện", "kiểu kênh RicksClips", "skill người que", muốn làm video giải thích chuyện lạ có twist, hoặc muốn sửa/render lại video trong nguoi-que/. Cũng dùng khi chủ máy gửi link kênh hoạt hình khác và muốn học phong cách đó. Không dùng cho video thuyết minh có footage (video-editor) hay video AI Flow (flow-chain-video).
---

# Video người que 2D trong cảnh 3D

Repo: `D:\Github\video-flow` (`~/video-flow`). Thư mục làm việc: `nguoi-que/`.

Đọc trước khi làm:
- `nguoi-que/KICH-BAN.md`: công thức kịch bản 6 nhịp.
- `nguoi-que/MAU-VIDEO.md`: tham chiếu đầy đủ `video.json` (nhân vật, đạo cụ, camera, sự kiện, mốc thời gian theo chữ).
- `nguoi-que/PHONG-CACH.md`: quy tắc hình, camera, âm thanh rút từ 20 video mẫu.
- Mẫu chuẩn đã chạy được: `nguoi-que/thang-may-va-tam-guong/video.json` → `out/thang-may-va-tam-guong.mp4`.

## Quy trình 1 video

1. **Chủ đề.** Chủ máy đưa chủ đề hoặc để Claude chọn. Chọn chuyện có thật hoặc hiện tượng có thật, có nghịch lý rõ (giải pháp ngược đời mà có tác dụng), giải thích được trong 3-5 câu.
2. **Kịch bản.** Viết theo `KICH-BAN.md`: 200-260 chữ, 6 nhịp, mỗi câu ghi `beat`. Nhân vật và lời kể phải mới, không chép kênh khác. Đưa kịch bản cho chủ máy xem trong tin nhắn rồi làm tiếp, trừ khi chủ máy dặn chờ duyệt.
3. **Tạo thư mục** `nguoi-que/<ten-khong-dau>/video.json`. Ghi `slug`, `voice`, `script` trước.
4. **Giọng + mốc chữ:** `python nguoi-que/tools/lam_video.py nguoi-que/<ten> giong`
   - Giọng mặc định: `nam-mien-nam-chu-may` (giọng chủ máy), `speed` 1,15. Voice Studio lỗi thì tự dùng edge-tts.
   - Ra `audio/giong.wav` và `timing.json`. Đọc bảng `L0 ... L13` in ra để biết thời lượng từng câu.
5. **Dựng cảnh:** viết `world`, `characters`, `props`, `camera`, `events` (xem `MAU-VIDEO.md`).
   - 2-4 bối cảnh, đặt cách nhau theo trục x (vd sảnh ở x = 0, văn phòng ở x = 20) để camera lướt từ cảnh này sang cảnh kia.
   - Khoảng 1 góc máy mỗi 2-3 giây. Đa số là cú lướt `dur` 0,8-1,4 giây. Chỉ 1-3 cú `cut`, đặt đúng lúc va chạm hoặc đổi hẳn bối cảnh.
   - Mỗi câu có ít nhất 1 sự kiện: đổi biểu cảm ở từ khoá, đổi tư thế tay, đạo cụ hiện ra, chữ trên bảng đổi.
   - Câu thoại của nhân vật: `talk` cho miệng mấp máy, camera cận mặt (`size: close`).
   - Gắn hành động vào chữ: `"at": "L4:ba"`. Chữ không thấy thì engine in `Không thấy chữ`.
6. **Kiểm tra hình bằng ảnh tĩnh nửa độ phân giải** (nhẹ, khoảng 10 giây):
   `node nguoi-que/tools/render.mjs nguoi-que/<ten> --scale 0.5 --timeout 3 --stills 1,3.5,6,...`
   Ảnh vào `qa/`. Ghép thành 1 tấm rồi xem bằng Read. Sửa `video.json` tới khi: nhân vật không bị cắt mép, đầu ở 25-45% chiều cao khung, đồ vật được nhắc tới có trong khung, không có khung trống.
7. **Render đủ:** `python nguoi-que/tools/lam_video.py nguoi-que/<ten> hinh nhac am xem --mo`
   - Ra `out/<slug>.mp4` (1080x1920, 30 fps, -14 LUFS) và `out/xem-truoc.jpg` (12 khung). Xem `xem-truoc.jpg` trước khi báo xong.
   - Bản nháp nhanh: thêm `--nhap` (540x960).
8. Báo chủ máy đường dẫn video, thời lượng, những chỗ còn chưa ổn.

Sửa sau khi đã có giọng: câu nào không đổi chữ thì không đọc lại (cache theo mã băm). Đổi chữ 1 câu → chạy lại `giong` rồi `hinh nhac am xem`. Đọc lại tất cả: `python nguoi-que/tools/giong.py nguoi-que/<ten> --lai`.

## An toàn máy (chủ máy bị treo máy ngày 2026-11-30)

- Render bằng Chrome ẩn dùng card RTX 3060. Chạy 20 ảnh tĩnh 1080x1920 liền một lúc đã làm treo cả máy.
- Luôn kiểm tra bằng `--scale 0.5` trước. Render đủ chỉ chạy 1 tab (`--workers 1`, mặc định).
- Luôn bọc lệnh bằng `timeout` (Git Bash) và truyền `--timeout <phút>` cho `render.mjs`. Quá giờ thì script tự tắt Chrome ẩn.
- `render.mjs` tự hạ mức ưu tiên tiến trình (Chrome và ffmpeg con kế thừa). Script nghỉ giữa các lô frame để Windows vẫn dùng được card màn hình.
- Render đủ chạy nền (`run_in_background`). Không chạy 2 lệnh render cùng lúc.

## Công cụ (nguoi-que/tools)

| File | Việc |
|---|---|
| `lam_video.py` | Chạy các bước giong, hinh, nhac, am, xem |
| `giong.py` | Đọc từng câu (Voice Studio hoặc edge-tts), cắt lặng và hơi thở, ghép, gọi `can_chu.py`, ghi `timing.json` có đường âm lượng cho khẩu hình |
| `can_chu.py` | Whisper large-v3-turbo (venv Voice Studio, CUDA) lấy mốc từng chữ, chữ hiển thị lấy từ kịch bản |
| `render.mjs` | Chrome ẩn + three.js render từng frame → ffmpeg H.264. `--stills`, `--scale`, `--from/--to`, `--workers`, `--timeout` |
| `engine/character.js` | Vẽ nhân vật người que lên canvas 2D |
| `engine/props.js` | Đạo cụ và bối cảnh 3D, texture vẽ bằng canvas |
| `engine/engine.js` | Dựng cảnh, timeline sự kiện, camera, phụ đề, hậu kỳ (bloom, vignette, grain) |
| `nhac.py` | Nhạc nền tự tổng hợp đổi lớp theo 6 nhịp, và thư viện tiếng động `nguoi-que/sfx/` |
| `tron_am.py` | Trộn giọng + nhạc (tự hạ khi có giọng) + tiếng động theo `out/cues.json`, chuẩn hoá -14 LUFS, ghép hình |

Cài trên máy mới: `cd nguoi-que/tools && npm install`. Cần Chrome hoặc Edge, ffmpeg, Python có numpy, venv Voice Studio (đã có trong repo).

## Thêm thứ engine chưa có

- Đạo cụ mới: thêm hàm vào bảng `B` trong `engine/props.js` (gốc toạ độ ở giữa đáy, trả `THREE.Group`). Có chữ đổi được thì gắn `g.userData.setText`. Có cửa thì gắn `g.userData.setOpen(u)`.
- Kiểu tóc, trang phục, tư thế, biểu cảm mới: sửa `engine/character.js` (`EXPR`, `POSES`, `hair()`, `outfitDetail()`).
- Thử nhanh bảng nhân vật: `engine/test-chars.html` qua `node nguoi-que/tools/test/shot.mjs nguoi-que/tools/engine test-chars.html out.png`.
- Ghi thay đổi vào `MAU-VIDEO.md` để lần sau dùng được.

## Học phong cách một kênh khác (cách làm trong video gốc)

1. Tải 15-20 Shorts gần nhất của kênh vào `nguoi-que/_mau/<kenh>/` bằng `yt-dlp` (skill `video-downloader`).
2. Phân tích hình theo đúng 6 mục: nhân vật, bối cảnh 2D/3D, màu, ánh sáng, bố cục và chiều sâu, camera. Phải soi đủ 30 frame/giây ở đoạn chuyển động (chớp mắt chỉ 2-3 frame, nhảy 8 frame một lần sẽ bỏ sót):
   `ffmpeg -ss <giây> -t 2 -i clip.mp4 -vf "scale=360:-1,tile=6x10" -frames:v 1 soi.jpg`
3. Đo nhân vật trên nhiều khung (tỉ lệ đầu-thân-chân, độ dày viền, màu da, màu viền), lấy trung bình. Không tin kết luận đầu tiên: tự xem lại ảnh để kiểm tra (vd cảnh xa là 2D chứ không phải 3D).
4. Tách lời bằng Whisper, đo số chữ, cấu trúc nhịp, câu mở, câu kết → cập nhật `KICH-BAN.md`.
5. Ghi kết quả vào `PHONG-CACH.md` (hoặc file riêng của phong cách mới), rồi chỉnh tham số mặc định trong engine.
6. Làm bản nhân vật đầu, so cạnh khung hình mẫu, liệt kê khác biệt thành bảng (nét viền, mắt, màu viền, bóng, viền sáng, vân vải, tóc, màu), sửa tới khi gần mẫu.
