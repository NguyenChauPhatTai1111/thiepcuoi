# Redesign màn tải và màn mở thiệp

Ngày kiểm tra: 28/12/2026. Phạm vi: hai màn hình trong ảnh tham chiếu của chủ thiệp.

## Phân tích và quyết định thiết kế

Màn tải cũ đặt trọng tâm vào thông báo chờ cỡ lớn và các vòng tròn trang trí; typography, màu sắc khác với phần còn lại của thiệp. Màn mở cũ lặp ảnh cưới ở nền và trong khung, dùng lớp blur với nhiều chữ màu nâu nhạt, làm giảm tương phản và sự tập trung. Các ảnh nhỏ nằm giữa nội dung và nút mở, chen vào luồng đọc tên → ngày → hành động. Trên mobile, thiết kế chủ yếu thu nhỏ các thành phần desktop.

Source có nhiều thế hệ CSS của màn mở cùng được tải. Logic tải đợi `window.load`, có thời gian chờ tối thiểu và giới hạn 8 giây, phụ thuộc cả tài nguyên phía sau màn mở. Logic focus, inert và mở thiệp nằm chung trong `app.js`.

Phiên bản hiện tại đã điều chỉnh theo góp ý của chủ thiệp: một phong bì nhỏ ở giữa màn hình, tên và ngày cưới gọn ở phía trên. Giấy sáng, ảnh cưới thật và dấu niêm phong màu hồng đất tạo cảm giác một tấm thiệp vật lý. Bóng đổ chỉ dùng để thể hiện độ dày của phong bì và giấy ảnh.

- Desktop và tablet: giữ tấm thiệp nhỏ, cân giữa màn hình; không dàn thành trang giới thiệu hai cột.
- Mobile: tên, ngày, phong bì và nút mở nằm theo chiều dọc. Màn hình thấp có tỷ lệ phong bì và chữ riêng để nút mở luôn nằm trong tầm nhìn.
- Khi chạm nút hoặc dấu niêm phong: dấu được nhấc lên, nắp lật ra sau, ảnh trượt lên rồi phong bì tan vào nội dung. Toàn bộ trình tự khoảng 2 giây; reduced motion vào thẳng nội dung.
- Ba ảnh kỷ niệm nằm trong mục xem thêm, vẫn mở được bằng trình xem ảnh hiện có.
- Màn tải: tiêu đề mang ý nghĩa lời mời; trạng thái chờ và nút vào sớm có mức ưu tiên thấp hơn. Thanh chờ là trạng thái không xác định, không hiển thị phần trăm giả.
- Hover chỉ áp dụng trên thiết bị có con trỏ. Focus có outline rõ, vùng chạm tối thiểu 44px. Chế độ giảm chuyển động loại bỏ các chuyển tiếp có thể cảm nhận.

## Source thay đổi trong lượt này

| File | Thay đổi và mục đích |
| --- | --- |
| `index.html` | Tổ chức lại DOM của hai màn, tên truy cập cho dialog, vùng ảnh, ngày, CTA và footer. Bỏ tải ba stylesheet mở thiệp cũ; cập nhật phiên bản cache của tài nguyên đã sửa. |
| `assets/entry-tokens.css` | Tokens chung cho màu, typography, spacing, radius, focus và easing. |
| `assets/entry-experience.css` | Bố cục responsive và trạng thái tương tác của cả hai màn; scope riêng cho phần entry. |
| `assets/entry-experience.js` | Quản lý readiness, giới hạn chờ, vào sớm, ảnh lỗi, focus, inert, mở thiệp một lần và reduced motion. |
| `assets/ui-icons.js` | Nút mở thiệp dùng biểu tượng phong bì. |
| `assets/app.js` | Chuyển logic entry sang module chuyên trách, giữ logic bên trong thiệp. |
| `assets/refinement.css`, `assets/photo-experience.css` | Xóa các quy tắc màn tải cũ không còn dùng. |
| `assets/finishing-touches.css` | Giữ polish của nội dung thiệp, gỡ các quy tắc mở đầu đã được thay thế. |
| `assets/cinematic-invitation.js` | Cho phép các thành phần/kiểm tra phát `invitation:pause-scroll` để dừng tự cuộn. |
| `tests/entry.browser.mjs` | Kiểm tra hai màn bằng Chrome và Node server thật; xuất ảnh chụp và số đo. |
| `tests/mobile-depth.browser.mjs` | Cập nhật assertion của màn mở cũ; kiểm tra vuốt trên album đang hiển thị thay cho section memory deck đã bị ẩn từ trước. |
| `package.json` | Thêm lệnh `test:entry`, không thêm dependency. |
| `README.md` | Cập nhật tài liệu kiến trúc entry và cách kiểm tra. |

## Kết quả đã xác minh

- `npm test`: 4/4 bài kiểm tra qua.
- `npm run test:apache`: bài kiểm tra PHP/Apache qua.
- `npm run test:entry`: 13 viewport qua: 320×568, 360×640, 390×844, 430×932, 767×900, 768×1024, 820×1180, 1023×768, 1024×768, 1280×900, 1440×900, 1920×1080 và 844×390.
- Trong bộ entry: không tràn ngang; CTA nằm trong viewport ở các kích thước có chiều cao từ 568px; các nút ảnh nhỏ và CTA đạt tối thiểu 44px. Màn hình landscape thấp cho phép cuộn dọc.
- Tỷ lệ tương phản của cặp màu đã đo: chữ chính/giấy **11,01:1**; chữ phụ/giấy **5,07:1**; chữ/nền nút chính **6,66:1**. Ba cặp màu này đạt ngưỡng AA 4,5:1 cho chữ thường.
- Tab/Shift+Tab giữ focus trong màn mở; trình xem ảnh đóng bằng Escape; focus trở lại ảnh; mở thiệp chuyển focus vào hero và phát sự kiện đúng một lần.
- Ảnh chính lỗi có trạng thái dự phòng và không ngăn mở thiệp. Có thể bỏ qua tải chậm bằng nút; thời gian chờ có giới hạn 3,5 giây.
- Reduced motion: thanh chờ không chạy animation, chuyển tiếp không còn thời lượng có thể cảm nhận; tự cuộn không tự bật.
- `node tests/editorial.browser.mjs`: kiểm tra toàn bộ thiệp qua, gồm gallery, viewer, RSVP, lưu lời chúc, nhạc và tự cuộn.
- `node tests/mobile-depth.browser.mjs`: bố cục, native touch, hủy chạm, viewer và giảm chuyển động qua; lần kiểm tra mới nhất mở phong bì hoàn tất khoảng **2014ms**, gồm gỡ lớp phủ.
- `test:entry` kiểm tra thêm chuyển động thật của nắp, mở thiệp bằng dấu niêm phong và vùng chạm của ba ảnh sau khi mở mục xem thêm. Ảnh ở từng giai đoạn nằm trong `entry-opening-01.png`, `entry-opening-02.png`, `entry-opening-03.png`.
- `node --check`: kiểm tra cú pháp JS các file entry, app và bài kiểm tra mới qua. Dự án không có cấu hình lint hoặc TypeScript/type-check riêng.
- `npm run build` và `git diff --check`: qua ở bản cuối.

Số đo máy đọc được: [entry-checks.json](entry-checks.json).

## Ảnh chụp để review

- [Màn mở trên mobile 390px](entry-welcome-390.png)
- [Màn mở trên desktop 1440px](entry-welcome-1440.png)
- [Màn tải trên mobile 390px](entry-loading-390.png)
- [Màn tải trên desktop 1440px](entry-loading-1440.png)

Ngoài ra có ảnh của cả hai màn ở 320px, 768px, 1280px và 1920px; các ảnh theo từng giai đoạn mở phong bì ở kích thước điện thoại.

## Giới hạn còn lại

Đây là kết quả trên Chrome headless tại máy phát triển. Chưa kiểm tra bằng thiết bị iPhone/Safari hoặc Android thật, screen reader, Lighthouse, hay đo Core Web Vitals trên production. Font vẫn dùng nguồn Google Fonts hiện có và có serif/sans serif dự phòng; độ trễ mạng thật có thể khác môi trường kiểm tra. Không có cơ sở để tự chấm điểm 9/10 cho mọi tiêu chí.

Mã mới chưa được deploy lên Vercel trong lượt này. Cần kiểm tra lại bản Production sau deploy, nhất là cache của JS/CSS, luồng mở nhạc và tốc độ tải trên mạng di động.
