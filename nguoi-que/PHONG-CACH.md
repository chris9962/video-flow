# Phong cách hình video người que 2D trong cảnh 3D

Nguồn: video hướng dẫn "Skill người que, cách kiếm hàng chục triệu view hàng tháng" (Dương Minh Thơ, Crom Creator, 26/11/2026). Tác giả phân tích 20 Shorts của một kênh hoạt hình người que (gần 194 triệu view trong hơn 1 tháng, 10/20 video trên 10 triệu view), soi 30 frame/giây, quét hơn 37.000 frame để đo camera và hơn 600 khung đầu nhân vật. Skill này chỉ học phong cách. Nhân vật và câu chuyện phải tự làm mới, không chép nhân vật hay câu chuyện của kênh khác.

## Nhân vật

| Điểm | Quy định | Trong engine |
|---|---|---|
| Tỉ lệ | Cao khoảng 3 lần đầu: đầu, thân, chân dài gần bằng nhau. Chân ngắn là lỗi phổ biến nhất. | `build`: normal, thin, fat, tall, short, kid |
| Đầu | Tròn, da gần như trắng (#f3efe9). Màu da thấy trên hình là do đèn trong cảnh nhuộm. | `charTint` của `world`, sự kiện `tint` |
| Viền | Mực đen hơi tím (#1c1a21), không phải nâu. Viền dày hơn ở phía dưới-phải, khoảng gấp 2 hai bên. | tự vẽ |
| Mắt | Chấm đen dưới mí mắt sụp, nhìn chán đời. Mỗi biểu cảm đổi cả mắt, lông mày, miệng. Chớp mắt 3-4 frame, ngẫu nhiên. | `expr`, chớp tự động |
| Lông mày, mí | Nét thuôn hai đầu, dày ở giữa. | tự vẽ |
| Thân | Hình hạt đậu, vai hẹp, phình ở dưới. Có mảng bóng phía khuất và viền sáng mảnh phía đèn. | tự vẽ |
| Tay, chân | Nét que đen, bàn tay là chấm tròn. | `pose` |
| Trang phục | Nhiều kiểu, màu đậm bão hoà, mỗi người một tông riêng. Gần như ai cũng có phụ kiện riêng (mũ, kính, râu, dây đeo thẻ, ba lô). Vải có vân: sọc, caro, chấm. | `outfit`, `pattern`, `hat`, `accessory` |
| Tóc | Có sợi kẻ và một vệt bóng cong. | `hair` |
| Chuyển động | Không bao giờ đứng im: thở, chớp mắt, đổi biểu cảm trong 1-2 frame ở từ khoá. | tự động + `events` |

Mỗi nhân vật là tấm phẳng 2D đặt trong cảnh 3D, luôn quay mặt về camera, có bóng đổ xuống sàn.

## Bối cảnh

- Cảnh gần là 3D thật (sàn, tường, đồ đạc). Cảnh xa là phông 2D vẽ tay, hơi nhoè. Tác giả đã sửa lỗi Claude tưởng toàn bộ là 3D.
- Bố cục 3 lớp: tiền cảnh mờ (cây, cột, khung cửa), nhân vật nét, hậu cảnh mờ (`fg`, `backdrop`, `fog`).
- Biển hiệu, poster, chữ được đặt ngay trong cảnh để kể chuyện (bảng báo giá, bảng số tầng, "BÊN TRONG TAI ↓").
- Mỗi video chỉ 2-4 bối cảnh, mỗi bối cảnh quay nhiều góc.

## Màu và ánh sáng

- Mỗi video có 1 tông chủ đạo theo câu chuyện. Nền lạnh, điểm nhấn ấm. Áo nhân vật luôn khác màu hẳn với nền.
- Mặt trắng là điểm sáng nhất khung hình, nên mắt người xem luôn tìm tới mặt.
- Nguồn sáng trong cảnh đều có lý do (cửa sổ, đèn, màn hình). Đèn chính ấm, ánh sáng nền lạnh.
- Có glow quanh nguồn sáng, bóng ở góc khuất, vignette.

## Bố cục

- Đầu nhân vật nằm ở khoảng 25-45% chiều cao khung tính từ trên.
- Vùng giữa khung để trống cho phụ đề 1-2 chữ.
- Hay nhìn qua khung (cửa sổ, cửa, gương).

## Camera (phần quan trọng nhất)

- Camera không bao giờ đứng yên. Sau khi tới đích vẫn trôi chậm (engine: `drift`, mặc định đẩy vào 4,5 cm/giây, cộng rung tay rất nhẹ).
- Gần như không cắt cảnh: mỗi video 0-16 cú cắt, trung vị 3, trong khi có hơn 20 góc máy. Đo được 212 cú camera tự lướt sang góc mới, khoảng 10 lần mỗi video.
- Một cú lướt dài 1-1,3 giây. Tốc độ lệch: tăng tốc 10-12 frame, giữ đỉnh 3-4 frame, hãm 12-15 frame (`ease: "settle"`, mặc định).
- 6 kiểu nối cảnh:
  1. Lướt qua tiền cảnh: một nhân vật gần camera phình to quét qua khung để che cú chuyển.
  2. Lướt ngang nhanh sang góc khác.
  3. Bám theo nhân vật đang đi sang chỗ mới.
  4. Đẩy vào đồ vật đúng lúc lời thoại nhắc tới nó.
  5. Bay lùi lên cao để mở ra quy mô.
  6. Cắt theo hành động: cắt đúng frame sau va chạm, cảnh mới mở ra khi camera đang chuyển động cùng hướng, thấy hậu quả trong 1-2 giây, chớp sáng nhẹ.
- Cắt cứng chỉ dùng khi đổi hẳn bối cảnh, và thường cắt đúng lúc va chạm.
- Xen kẽ cú lia nhanh có nhoè để chuyển cảnh, bay xuyên qua bối cảnh, rung máy khi va chạm.

## Âm thanh

- Giọng đọc nhanh (bản nhanh hơn được chọn, vì thể loại này đọc chậm người xem lướt qua). Cắt hết tiếng hít hơi.
- Nhạc: xylophone/marimba nhẹ ở hook, vào nhịp đầy đủ khi vào chuyện, câu hỏi "vậy sao..." thì chỉ còn bass ngắn, phần giải thích chuyển sang kalimba rải, ngắt 0,2 giây trước cú twist rồi vào lại, kết bằng một hợp âm.
- Nhạc tự hạ khoảng 7 dB khi có giọng.
- Tiếng động ít và nhỏ, thấp hơn giọng khoảng 3 dB. Chủ kênh mẫu đã bỏ các tiếng chói. Không dùng tiếng chói tai.
