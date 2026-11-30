# Tham chiếu video.json

Mỗi video là 1 thư mục `nguoi-que/<ten-khong-dau>/` có `video.json`. Mẫu chuẩn: `nguoi-que/thang-may-va-tam-guong/video.json`. Đơn vị không gian là mét. Sàn ở y = 0, camera nhìn về phía -z, tường sau thường ở z âm.

## Khung file

```json
{
  "slug": "ten-video",
  "voice": { "engine": "clone", "voice": "nam-mien-nam-chu-may", "speed": 1.15 },
  "script": [ { "beat": 1, "text": "..." } ],
  "world": { ... },
  "characters": { "id": { ... } },
  "props": [ { "type": "...", ... } ],
  "camera": [ { "at": 0, ... } ],
  "events": [ { "at": "L3:chữ", ... } ],
  "music": { "seed": 3, "bpm": 116 },
  "tail": 0.6
}
```

- `voice.engine`: `clone` (Voice Studio, giọng trong `~/voice-clone/voices/`) hoặc `edge` (`"voice": "vi-VN-NamMinhNeural"`, `"rate": "+20%"`). Voice Studio lỗi thì tự chuyển sang edge-tts.
- `script[].gap`: số giây nghỉ sau câu. Mặc định 0,1 giây trong cùng nhịp, 0,3 giây khi sang nhịp mới.
- `music.file`: đường dẫn nhạc có sẵn thay cho nhạc tự tạo. `music.vol`: dB so với giọng, mặc định -17. `music.off: true`: tắt nhạc.
- `sfxVol`: âm lượng tiếng động, mặc định -9 dB. `autoSfx: false`: tắt whoosh tự thêm ở cú máy nhanh.
- `subs: false` tắt phụ đề. `subY` (mặc định 0,6), `subSize` (0,068), `subWords` (2), `subChars` (13).
- `drift`: kiểu trôi mặc định của camera, `"push"` hoặc `[dx, dy, dz]` m/giây. `handheld`: biên độ rung tay (0,006).

## Mốc thời gian (`at`, `until`)

| Viết | Nghĩa |
|---|---|
| `2.5` | giây 2,5 |
| `"L3"` | đầu câu 3 (đếm từ 0) |
| `"L3.end"` | cuối câu 3 |
| `"L3:khiếu"` | lúc bắt đầu đọc chữ đầu tiên trong câu 3 bắt đầu bằng "khiếu" (không phân biệt hoa thường, bỏ dấu câu) |
| `"L3:hai2"` | chữ "hai" lần thứ 2 trong câu 3 |
| `"L3:khiếu.end"` | lúc đọc xong chữ đó |
| `"L3:khiếu-0.2"`, `"L3+0.5"` | cộng trừ giây |

Chữ không tìm thấy thì engine in cảnh báo `Không thấy chữ` và dùng đầu câu. Xem chữ và mốc thật trong `timing.json` sau bước `giong`.

## world

`sky`, `fogColor`, `fogNear` (18), `fogFar` (60), `hemi` (1,1), `hemiSky`, `hemiGround`, `sun` (2,2), `sunColor`, `sunDir` [x,y,z], `exposure` (1), `bloom` (0,3), `bloomThreshold` (0,93), `vignette` (0,38), `grain` (0,025), `charTint` (#ececec, màu nhuộm nhân vật theo đèn cảnh: ban đêm dùng tím xanh như `#d9d6ee`, ánh nến dùng cam `#f5d2a8`).

## characters

```json
"teo": { "build": "normal", "outfit": "hoodie", "color": "#e8833a", "color2": "#d23a3a", "pattern": "plain",
         "hair": "curly", "hairColor": "#24202a", "hat": null, "hatColor": "#2b4a8a",
         "glasses": false, "mustache": false, "beard": false, "stubble": false, "blush": false,
         "accessory": null, "shoes": null, "scale": 1,
         "pos": [x, z], "y": 0, "expr": "bored", "facing": "cam", "hold": null, "sit": false, "hidden": false, "tint": null }
```

| Trường | Giá trị |
|---|---|
| `build` | normal, thin, fat, tall, short, kid |
| `outfit` | tshirt, hoodie, suit, vest, uniform, shirt, polo, apron, labcoat, dress, tank |
| `color2` | màu phụ: cà vạt (suit), nút áo (hoodie), huy hiệu và khoá thắt lưng (uniform), áo trong (labcoat), tạp dề (apron) |
| `pattern` | plain, stripes, pinstripe, hstripes, check, dots, speckle |
| `hair` | short, curly, bob, long, ponytail, bun, spiky, side (hói giữa), old, bald |
| `hat` | cap, police, beanie, hardhat, chef, tophat, headphones |
| `accessory` | lanyard (dây đeo thẻ), backpack (`packColor`) |
| `hold` | phone, cup, paper, suitcase (`caseColor`), money, speaker, flashlight |

Biểu cảm (`expr`): neutral, bored, happy, laugh, surprised, shocked, angry, sad, smug, nervous, wince, thinking, sleepy, confused, proud, disgust.

Tư thế tay (`pose`): down, hips, wave, up, point, pointup, shrug, hold, holdup, fist, out, back, phone (tay lên tai nghe điện thoại), ear (bịt tai), chin (tay chống cằm), scratch (gãi đầu, chải tóc), face, mouth, cross (khoanh tay).

Biểu tượng trên đầu (`emote`): `!`, `?`, anger, sweat, sparkle, zzz, heart, music.

## props

Trường chung: `type`, `id` (cần nếu có sự kiện), `pos` [x,y,z], `rot` (độ quanh trục đứng, hoặc [x,y,z]), `scale`, `hidden`.

| type | Trường riêng |
|---|---|
| `room` | w, d, h, floorTex, floorColor, floorColor2, wallTex, wallColor, wallColor2, trim, left/right (false để bỏ tường), ceiling |
| `floor` | w, d, tex, color, color2 |
| `wall` | w, h, tex, color, color2, trim, baseboard |
| `box` / `cyl` / `sphere` | size [w,h,d] / r, h / r; color, tex, emissive, glow |
| `window` | w, h, y, glow (màu), intensity, frame, blinds, cross, light |
| `door` | w, h, color, frame, window |
| `elevator` | w, h, floor (chữ trên bảng tầng); sự kiện `open`, `close`, `text` |
| `mirror` | w, h, y, frame |
| `counter` / `desk` / `table` / `chair` / `bench` / `steps` | w, h, d, color |
| `shelf` | w, h, d, levels, goods [màu] |
| `papers` | n (số tờ) |
| `sign` | text (dùng `\n` để xuống dòng), h hoặc w, y, bg (null = nền trong), fg, border, stroke, glow, board; sự kiện `text` |
| `board` | bảng phấn có chữ: text, w, y, fontSize, bg, fg; sự kiện `text` |
| `screen` | bảng điện tử phát sáng: text, h, y, fg, bg, fontSize; sự kiện `text` |
| `label` | chữ nổi luôn quay về camera: text, h, y, fg, stroke |
| `poster` | w, y, text, color |
| `clock` | y, r, speed (kim chạy nhanh) |
| `lamp` | kind: ceiling, street, tube, bulb; color, intensity, dist, y, flicker, shadow |
| `light` | kind: point, spot; color, intensity, dist, y, target, angle |
| `awning` | mái hiên sọc: w, d, y, color, color2 |
| `shopfront` | mặt tiền tiệm có kệ hàng, mái hiên, biển: w, h, name, awning, signBg, wallTex, wallColor, shutter (0-1) |
| `building` | w, h, d, color, night, lit |
| `street` | len, w, sidewalk |
| `tree` / `plant` | size, color, pot |
| `car` | color |
| `airplane` | size, color, accent |
| `conveyor` | băng chuyền: len, speed, bags (số vali chạy), startAt |
| `suitcase` / `speaker` | color / y |
| `waves` | vòng sóng âm lan ra: y, color, speed, size |
| `backdrop` | phông 2D xa: kind city, city-night, hills, airport; w, y, night |
| `fg` | tiền cảnh mờ quay về camera: kind plant, pole, railing, frame; h, color |
| `group` | children [...] |

## camera

Mỗi phần tử là 1 góc máy. Camera đi từ vị trí hiện tại tới góc mới trong `dur` giây, sau đó trôi chậm.

```json
{ "at": "L3:báo", "dur": 0.8, "frame": { "who": ["hung", "mai"], "size": "medium", "yaw": 15, "pitch": 4, "dx": 0, "dy": 0 }, "ease": "settle" }
{ "at": "L6:gắn", "cut": true, "pos": [x, y, z], "look": [x, y, z], "fov": 40 }
```

- `frame.size`: xclose, close, medium, full, wide, xwide. `yaw`: độ, dương là camera lệch sang phải. `pitch`: độ cao nhìn xuống. `dx`, `dy`: dời điểm nhìn (m).
- Dùng `pos` + `look` khi cần nhìn đồ vật (bảng giá, bảng tầng, gương).
- `ease`: settle (mặc định, vào nhanh dừng chậm), inout, out, linear. `arc: true` đi vòng quanh điểm nhìn.
- `cut: true`: cắt cứng. Chỉ dùng khi đổi bối cảnh, đúng lúc va chạm.
- `drift`: `"push"`, `"none"` hoặc [dx,dy,dz] m/giây.
- Cú máy có `dur` ≤ 0,9 giây tự có tiếng whoosh nhỏ.

## events

Sự kiện nhân vật có `who`. Sự kiện đạo cụ có `id`. Mọi sự kiện có thể thêm `"sfx": "pop"` và `"vol"`.

| do | Trường | Tác dụng |
|---|---|---|
| `expr` | v, dur, after | đổi biểu cảm |
| `pose` | v (tên) + side (right mặc định, left, both) hoặc v {l, r}; dur | đổi tư thế tay, chuyển mượt 0,18 giây |
| `talk` | until hoặc dur | miệng mấp máy theo âm lượng giọng đọc |
| `walk` / `run` | to [x,z], dur, y | đi bộ có vung chân; tự quay mặt theo hướng đi |
| `move` | to [x,z], dur | trượt không vung chân |
| `place` | to [x,z] | dịch chuyển tức thì (dùng khi đổi cảnh) |
| `face` | v: left, right, cam | lật hình theo hướng |
| `look` | v: -1..1 hoặc "cam" | đảo mắt sang trái/phải |
| `emote` | v, dur | biểu tượng trên đầu |
| `jump` | h, dur | nhảy |
| `shake` | amp, dur | run người |
| `hold` | v | cầm đồ |
| `sit` | v true/false | ngồi |
| `show` / `hide` | | hiện / ẩn |
| `tint` | v màu, dur | đổi màu nhuộm (có thể không có `who` để áp cho tất cả) |
| `pop` (đạo cụ) | dur | hiện ra có nảy |
| `show` / `hide` (đạo cụ) | | |
| `move` (đạo cụ) | to [x,y,z], dur, ease | |
| `rotate` (đạo cụ) | v độ, from, dur | |
| `text` (đạo cụ) | v | đổi chữ của sign, screen, board, elevator |
| `open` / `close` (đạo cụ) | dur | mở / đóng cửa thang máy |
| `light` (đạo cụ lamp/light/shopfront) | v cường độ, from, dur | bật tắt đèn |
| `camshake` | amp, dur | rung máy |
| `flash` | v, dur | chớp trắng (dùng khi cắt theo hành động) |
| `fade` | v: in, out; dur | |
| `sfx` | v tên tiếng, vol | tiếng động |

Tiếng động có sẵn: `nguoi-que/sfx/` (boing, bonk, pop, ding, tiiit, slide-up, slide-down, tick, whoosh-soft, sad-trombone) và mã trong `bds/sfx/freesound/` (whoosh-01..13, pop-01..14, ding-01..14, riser-01..07, pin-01..02, tech-01..06, count-01..05). Tên ngắn: whoosh, swoosh, click, riser, thud, chime.
