# Thiệp cưới Phát Tài & Mỹ Nhàn

Địa điểm tiệc: The Adora Grandview · Ngô Gia Tự, 421 Ngô Gia Tự, Phường An Đông, TP. Hồ Chí Minh. Hai nút chỉ đường đến tiệc dùng link Google Maps do chủ thiệp cung cấp.

Form xác nhận không có trường bắt buộc. Khách có thể chọn nhà trai/nhà gái và có tham dự hay không bằng các ô lựa chọn; bỏ trống tên sẽ hiển thị “Khách mời”. Số điện thoại, số người, lựa chọn nhà trai/nhà gái và trạng thái tham dự chỉ lưu trong dữ liệu riêng tư.

Với Laragon/Apache và PHP, có thể mở ngay đường dẫn thư mục thiệp (ví dụ `/thiepcuoichinh/`): `.htaccess` chuyển GET/POST `api/wishes` sang `api/wishes.php`. Nếu máy chủ tắt rewrite, giao diện tự dùng `api/wishes.php` sau phản hồi 404. Với Node.js, chạy `npm ci` rồi `npm start`, mở http://localhost:3000. Khi triển khai lên Vercel, làm theo [DEPLOY_VERCEL.md](DEPLOY_VERCEL.md).

Lời xác nhận và lời chúc được lưu vào JSON dùng chung qua `POST /api/wishes`; `GET /api/wishes` chỉ trả tên, nội dung lời chúc, mã và thời gian gửi. Máy cục bộ lưu `data/responses.json`; Vercel lưu `wedding/responses.json` trong Private Vercel Blob, không ghi vào ổ đĩa tạm. Số điện thoại và thông tin tham dự không được trả ra giao diện công khai. Ghi có điều kiện ETag tránh mất lời chúc khi nhiều khách gửi cùng lúc; mã lần gửi giúp gửi lại do lỗi mạng không tạo bản trùng.

Danh sách bên phải tự cuộn lên với tốc độ 18 px/giây khi đủ dài, lặp liên tục và có nút dừng. Dừng khi rê chuột, chọn bằng bàn phím, chạm để đọc, mở ảnh, rời vùng hiển thị hoặc chuyển tab; hỗ trợ giảm chuyển động và cuộn thủ công. Mỗi 45 giây đọc lại JSON khi khách đang xem mục này. Giao diện nằm trong `assets/guestbook.css`, logic trong `assets/shared-guestbook.js`. Trang thật khởi đầu rỗng; ảnh chụp kiểm tra chỉ dùng dữ liệu thử trong thư mục tạm.

Album có 18 ảnh xếp cao thấp và trôi ngang liên tục bằng Web Animations API trong `assets/photo-experience.js`. Có nút dừng/phát, kéo bằng chuột hoặc ngón tay, nút chuyển và phím mũi tên. Album dừng khi ngoài màn hình, mở ảnh, chuyển tab hoặc bật giảm chuyển động. Font dùng Old Standard TT, Playfair Display và DM Sans từ Google Fonts.

Lịch trình tiệc trong `index.html` là lịch dự kiến, có thể chỉnh lại giờ và nội dung.

`server.mjs` dùng chung logic API với Vercel Function `api/wishes.js`. Apache dùng `api/wishes.php` với cùng cấu trúc JSON, khóa file khi ghi, thay file nguyên tử và chống gửi trùng. Nên dùng một backend cho cùng file dữ liệu. Thư mục `data` được chặn truy cập qua HTTP; xem `data/responses.json` bằng trình soạn thảo tại máy chủ. `.vercelignore` loại PHP adapter khỏi bản triển khai Vercel. `npm run build` chỉ xuất `index.html` và `assets` vào `dist`; dữ liệu khách, file môi trường và mã máy chủ không nằm trong thư mục tĩnh.

Các nút biểu tượng dùng SVG nét mảnh trong `assets/ui-icons.js`, vùng chạm tối thiểu 44 px và khoảng cách mép an toàn trên iPhone/Android trong `assets/mobile-controls.css`. Nút nhạc hiển thị rõ hành động và chuyển động theo trạng thái phát thực tế, giữ file nhạc sẵn có.

Mũi tên trong các liên kết và nút “Xem 5 ảnh” cũng dùng SVG, tránh iPhone hiển thị thành emoji màu. `assets/section-backdrops.css` đặt ảnh cưới sẵn có của hai bạn làm nền mờ sau sáu section, có lớp chuyển mờ và không nhận thao tác chạm; nội dung, nút và việc cuộn vẫn hoạt động bình thường.

Giao diện đối chiếu từng phần với https://ourday.asia/huy-yen/website?v=10-1fqhr9v: nền giấy `#f5f4ef`, nền phụ `#e9e8e2`, chữ `#242522`, font Old Standard TT và Playfair Display. Lớp bố cục trong `assets/reference-layout.css`, ảnh và màn hình tải trong `assets/photo-experience.css`, màn hình mở thiệp tối giản trong `assets/welcome.css`. Thứ tự: ảnh bìa, lời mời, giới thiệu, hành trình tình yêu, ngày cưới, hoạt động, đếm ngược, địa điểm, album, trang phục, hỏi đáp, lời chúc và lời cảm ơn. Nhạc hiện có được giữ lại. Màn hình mở dùng ảnh hoàng hôn bo vòm trên nền kem và nút xanh xám, chuyển vào thiệp bằng hiệu ứng mờ.


Hành trình tình yêu đang dùng nội dung khái quát, chưa có ngày thực tế ngoài ngày cưới. Các hoạt động và màu trang phục là gợi ý; sửa trực tiếp các mục `#story`, `#activities`, `#dresscode` trong `index.html` khi có thông tin chính thức. Ngày cưới và địa điểm kế thừa thiệp cũ.

Ảnh được chọn từ `C:\Users\nguye\Downloads\ilou 11-12`, lưu bản tối ưu trong `assets/photos`. `scripts/prepare-wedding-photos.ps1` tạo 14 ảnh ban đầu; `scripts/prepare-story-photos.ps1` thêm 30 ảnh cùng 30 ảnh nhỏ, tự sửa chiều EXIF. `assets/photos/story/manifest.json` ghi lại ảnh gốc của từng vị trí.

Mục `#families` giới thiệu riêng Nguyễn Châu Phát Tài và Đặng Mỹ Nhàn, sau phần “Chúng mình”. Ảnh chân dung riêng lấy từ `DSC_0207.JPG` (chú rể) và `DSC_9871.JPG` (cô dâu nhìn vào máy ảnh) trong thư mục ảnh gốc, dùng bản tối ưu `groom.jpg` và `bride-front.jpg`. `scripts/prepare-bride-portrait.ps1 -Photo DSC_9871.JPG` tạo lại ảnh cô dâu, giữ ảnh nghiêng cũ ở `bride.jpg`. Thông tin phụ mẫu nằm trực tiếp trong `index.html`; dùng danh xưng “Cố thân phụ” và “Cố thân mẫu” để tưởng nhớ phụ mẫu đã mất. Bố cục ở `assets/family-introduction.css`, hai cột trên máy tính và lần lượt từng người trên điện thoại. Cả hai ảnh đều có thể bấm để xem lớn.

`assets/finishing-touches.css` bổ sung nền biển hoàng hôn cho màn hình mở thiệp, khung giấy ấm và dải ba ảnh nhỏ của hai bạn. Các liên kết như “Chỉ đường” dùng gạch chân và màu dịu thay cho nền đặc khi hover; hiệu ứng rê chuột chỉ bật trên thiết bị có chuột, có trạng thái nhấn và focus riêng, tôn trọng giảm chuyển động.

Mỗi mốc trong “Những mốc đáng nhớ” có đúng 5 ảnh. Để thay, ghi đè `assets/photos/story/01/01.jpg` đến `01/05.jpg` cho mốc đầu; các thư mục `02` đến `06` tương ứng năm mốc còn lại. Thay cả ảnh nhỏ có cùng tên trong thư mục `thumbs` của mốc đó. Ảnh đang dùng là ảnh cưới minh họa, có thể thay bằng kỷ niệm thật. Không chạy lại script chuẩn bị nếu đã thay ảnh thủ công vì script sẽ xuất lại ảnh ban đầu.

Các mốc chỉ hiển thị nút “Xem 5 ảnh”; khi bấm mới mở ảnh và dải ảnh nhỏ trong trình xem. Bên trái tiêu đề có ảnh nhẫn trang trí, bố cục trong `assets/story-layout.css`. Ảnh `assets/photos/wedding-rings-detail.jpg` của [Alexis Antoine trên Unsplash](https://unsplash.com/photos/two-wedding-rings-sitting-on-top-of-a-white-cloth-r7JZGKGhrf0), dùng theo [Unsplash License](https://unsplash.com/license), là ảnh minh họa. Ảnh đã được lưu tại dự án, trang không phụ thuộc việc tải ảnh từ website ngoài.

Ảnh bìa dùng `assets/photos/sunset.jpg`. Bấm ảnh ở màn hình mở, ảnh bìa, giới thiệu, hoạt động, địa điểm, từng mốc, album hoặc chân trang đều mở cùng trình xem nền tối: hiển thị trọn ảnh, chú thích, số ảnh, nút trước/sau và dải ảnh nhỏ. Hỗ trợ Escape, phím mũi tên, vuốt ảnh trên điện thoại và quay lại đúng nơi vừa xem.

`assets/section-reveal.js` bắt đầu hiện mỗi section ngay khi cuộn tới: nội dung chuyển từ mờ sang rõ trong 2 giây. `assets/cinematic-invitation.js` thêm chuyển động nhẹ cho một số ảnh và tiêu đề, cùng tự cuộn thiệp ở tốc độ 32 px/giây sau khi mở. Cuộn tay, chạm hoặc nhập form sẽ dừng tự cuộn; nút “Tự cuộn thiệp” bật lại. Tự cuộn dừng khi mở ảnh hoặc chuyển tab, và không tự bật nếu thiết bị chọn giảm chuyển động.

Cảnh `#our-moment` dùng ảnh hai bạn đã tách nền trong `assets/photos/couple-cutout.png`, viền trắng được tạo bằng CSS. Ảnh gốc vẫn giữ nguyên. Thông tin công cụ và prompt nằm trong `design-preview/couple-cutout-notes.md`. Khung thông tin tiệc có lịch tháng 03/2027 đánh dấu ngày 13, đếm ngược tới 17:30 và file lịch `assets/phat-tai-my-nhan.ics` để khách thêm sự kiện.

`assets/music-control.css` hiển thị nhãn hành động “Bật nhạc” / “Tắt nhạc”. Khi âm thanh đang phát, nốt nhạc chuyển động và nút có hiệu ứng lan nhẹ; khi tắt, nốt nhạc có gạch chéo và dừng chuyển động. Trạng thái theo sự kiện phát âm thanh thực tế; thiết bị chọn giảm chuyển động giữ nguyên biểu tượng tĩnh.

Kiểm tra: `npm test` và `node tests/editorial.browser.mjs` (Chrome trên Windows). Bản chụp điện thoại và máy tính được lưu vào `design-preview/editorial-*.png`.
