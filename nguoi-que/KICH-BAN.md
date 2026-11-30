# Công thức kịch bản người que (6 nhịp)

Đo từ 20 video mẫu bằng Whisper. Áp cho video khoảng 45-60 giây.

## Số đo

- 200-295 chữ mỗi video. Giọng clone với `speed` 1,15 đọc khoảng 270-290 chữ/phút, nên 200 chữ ≈ 45 giây, 260 chữ ≈ 58 giây.
- Nói ngay từ frame 0. Câu đầu 7-19 chữ.
- Từ nối dùng nhiều: "Thế là", "Nhưng", "Vậy mà", "Rồi". Cụm "Thật ra" hay xuất hiện 2 lần.
- Kết thúc ngay ở câu twist. Không tổng kết, không kêu gọi đăng ký.

## 6 nhịp (ghi số nhịp vào trường `beat` của từng câu)

| Nhịp | Vị trí | Nội dung |
|---|---|---|
| 1. Hook nghịch lý | 0-4 giây | Nêu một hành động vô lý như chuyện đã xảy ra, kèm vế đảo ngược. Ví dụ: "Sân bay giải quyết chuyện khách chờ hành lý lâu bằng cách bắt khách đi bộ xa gấp 6 lần." |
| 2. Bối cảnh | 5-15% | "Chuyện là..." Đặt luật chơi, áp lực, cách làm thông thường đã thất bại (có số cụ thể). |
| 3. Người nghi ngờ | ngắn | 1 câu thoại chế giễu 4-10 từ, nói hộ suy nghĩ người xem. |
| 4. Leo thang | giữa | Chuỗi câu "Nhưng / Thế là / Vậy mà", mỗi câu một hành động vẽ được thành cảnh. Có mốc thời gian, con số lạ (8 phút, 17.000 Hz, 3 tỷ). |
| 5. Câu hỏi rồi giải thích | 55-80% | "Vậy sao...?" rồi "Thật ra..." 3-5 câu giải thích, kèm 1 ví dụ đời thường để người xem tự gật đầu. |
| 6. Twist | cuối | 1 câu là một hình ảnh lật ngược rồi dừng. Kẻ bị coi là ngốc thắng, hoặc người đề xuất bị chính giải pháp làm hại. Chi tiết cuối nên được gài từ đầu. |

## Cách viết câu

- Hook dùng thì quá khứ, phần kể chuyển sang hiện tại để tạo cảm giác đang diễn ra.
- Gọi nhân vật bằng vai trò ("ông chủ tiệm", "chú bảo vệ", "cô nhân viên mới") hoặc tên ngắn (ông Hùng, Tèo, cô Mai).
- Mỗi bài có 1-2 so sánh phóng đại gây cười.
- Mỗi câu phải vẽ được: có ai, ở đâu, làm gì. Câu trừu tượng thì gắn một đạo cụ có chữ (bảng giá, đồng hồ, bảng số tầng).
- Chủ đề trùng với kênh khác thì được, nhưng lời kể và tình huống phải của mình.

## Kiểm tra trước khi chốt

- [ ] Câu đầu là nghịch lý có vế đảo ngược.
- [ ] Có đúng 1 câu thoại chế giễu.
- [ ] Có câu "Vậy sao ...?" và câu "Thật ra ...".
- [ ] Có ít nhất 2 con số cụ thể.
- [ ] Câu cuối là hình ảnh lật ngược, không có lời bình.
- [ ] Đếm chữ: 200-260 chữ cho video dưới 60 giây.
- [ ] Mỗi câu có ghi `beat`.
