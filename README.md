# Thiệp cưới Phát Tài & Mỹ Nhàn

Mở `index.html` hoặc đăng thư mục thiệp lên hosting tĩnh.

Lời chúc được lưu bằng localStorage, hiện ngay dưới biểu mẫu và còn sau khi tải lại trang. Dữ liệu chỉ có trên cùng trình duyệt và địa chỉ trang, không đồng bộ giữa thiết bị.

Album dùng Swiper 12.2.0 (MIT), lưu trực tiếp tại `assets/swiper-bundle.min.js` và `.css`. Tài liệu: https://swiperjs.com/swiper-api. Album tự chuyển khi hiển thị, có nút dừng và hỗ trợ vuốt. Font dùng Playfair Display và DM Sans từ Google Fonts.

Lịch trình tiệc trong `index.html` là lịch dự kiến, có thể chỉnh lại giờ và nội dung.

`server.mjs` là máy chủ cũ, không cần cho sổ lời chúc localStorage; có thể dùng `npm start` để xem trang tại http://localhost:3000.

Giao diện mới tham khảo https://ourday.asia/huy-yen/website?v=10-1fqhr9v: nền kem ngà `#fffaf3`, champagne sáng `#f6eee2`, nhấn nâu vàng `#916e49`. Phần mở đầu và âm nhạc được giữ nguyên. CSS giao diện nằm trong `assets/editorial.css`.

Ảnh được chọn từ `C:\Users\nguye\Downloads\ilou 11-12`, lưu bản tối ưu trong `assets/photos` (14 ảnh, tổng khoảng 2,6 MB). `scripts/prepare-wedding-photos.ps1` ghi rõ ảnh gốc tương ứng, sửa chiều theo EXIF và xuất JPEG cho web. Album gồm 12 ảnh đôi; chân dung riêng dùng `groom.jpg` và `bride.jpg`.

`assets/section-reveal.js` bắt đầu hiện mỗi section ngay khi cuộn tới: nội dung chuyển từ mờ sang rõ trong 2 giây, không có thời gian chờ và không trượt lên. Mục đã hiện sẽ tiếp tục hiển thị. Người dùng bật giảm chuyển động có thể xem nội dung ngay. Trang không tự cuộn.

Kiểm tra: `npm test` và `node tests/editorial.browser.mjs` (Chrome trên Windows). Bản chụp điện thoại và máy tính được lưu vào `design-preview/editorial-*.png`.
