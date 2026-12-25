# Đưa thiệp lên Vercel và lưu lời chúc JSON

Mã nguồn đã có Vercel Function và cấu hình build. Cần kết nối một **Private Vercel Blob store** trong tài khoản Vercel của bạn; hiện chưa triển khai hoặc kết nối kho thật.

## Triển khai

1. Đưa mã nguồn lên repository của bạn. Giữ thư mục gốc chứa `index.html`, `assets`, `api`, `lib`, `scripts`, `package.json`, `package-lock.json` và `vercel.json`.
2. Trong Vercel, tạo project và import repository. Root Directory là thư mục gốc dự án, Framework Preset **Other**. Cấu hình đã đặt build `npm run build`, Output Directory `dist`, Node.js `24.x`.
3. Mở **Storage → Create Storage → Blob → Continue → Private**, rồi kết nối store với project ở môi trường **Production**. Vercel có thể cấp `BLOB_STORE_ID` và thông tin OIDC tự động; nếu chọn dùng token, thêm biến phía máy chủ `BLOB_READ_WRITE_TOKEN`. Không đưa token vào HTML hoặc JavaScript trong `assets`.
4. Triển khai lại sau khi kết nối kho. Không cần tự tạo file JSON: lần xác nhận đầu tiên sẽ tạo `wedding/responses.json`.
5. Mở thiệp, gửi một lời chúc, rồi mở bằng điện thoại/trình duyệt khác để kiểm tra lời chúc xuất hiện. Tải lại trang và kiểm tra file trong Storage của Vercel.

Nếu kết nối cùng store với môi trường Preview, đặt `WEDDING_JSON_PATH=wedding/preview-responses.json` riêng cho Preview; Production giữ `wedding/responses.json`. Dữ liệu thử sẽ nằm trong file riêng.

[Hướng dẫn tạo Private Blob store](https://vercel.com/docs/vercel-blob/private-storage#creating-a-private-blob-store) · [Filesystem của Vercel Functions](https://vercel.com/docs/functions/runtimes#file-system-support).

## File JSON và cách đọc

File trong Blob là riêng tư, có cấu trúc:

```json
{
  "version": 1,
  "responses": [
    {
      "id": "ma-lan-gui-duy-nhat",
      "name": "Tên khách mời",
      "phone": "",
      "attendance": "yes",
      "guests": 2,
      "message": "Chúc hai bạn thật nhiều hạnh phúc!",
      "created_at": "2026-12-25T08:00:00.000Z"
    }
  ]
}
```

Giao diện gửi JSON đến `POST /api/wishes`. API kiểm tra dữ liệu, đọc phiên bản hiện tại của file, thêm lời xác nhận và lưu lại bằng ETag để tránh ghi đè lời chúc của khách khác. Nếu khách gửi lại cùng mã vì mạng chậm, API trả lại kết quả đã lưu.

`GET /api/wishes` chỉ trả `id`, `name`, `message`, `created_at` của các lời chúc có nội dung. Số điện thoại, số người và trạng thái tham dự vẫn chỉ có trong file riêng tư. Bạn xem/tải bản đầy đủ trong Storage của Vercel bằng tài khoản sở hữu store.

Biểu mẫu chỉ báo thành công sau khi lưu xong. Nếu kết nối kho hoặc mạng lỗi, nội dung biểu mẫu được giữ lại để gửi lại. Khách khác nhận lời chúc mới khi tải trang hoặc trong lần cập nhật tiếp theo khi xem sổ lời chúc (45 giây).

## Chạy tại máy

Với Laragon/Apache đang phục vụ thư mục thiệp, giữ các file `.htaccess` ở thư mục gốc và `data/.htaccess`, cùng `api/wishes.php`. Đường dẫn `/thiepcuoichinh/api/wishes` được chuyển đến PHP; endpoint `.php` cũng dùng được trực tiếp. Cần PHP 7.4 trở lên và quyền ghi thư mục `data`. Dữ liệu vẫn nằm trong `data/responses.json`; không cần chạy Node cho môi trường này. Nếu GET cũ trả HTML 404, giao diện sẽ thử endpoint PHP rõ ràng. Apache và Node là hai cách chạy thay thế; chỉ dùng một backend để ghi cùng file JSON.

Với Node.js:

```powershell
npm ci
npm start
```

Mở http://localhost:3000. Mặc định dữ liệu nằm trong `data/responses.json`, được giữ sau khi khởi động lại máy chủ và không được phục vụ công khai. `data` được loại khỏi Git và gói triển khai.

Muốn dùng Blob ngay tại máy, đặt `BLOB_READ_WRITE_TOKEN` trong `.env.local`, có thể đặt `WEDDING_JSON_PATH=wedding/local-responses.json` để tách dữ liệu thử. `npm start` tự đọc `.env.local` nếu có. File mẫu biến môi trường là `.env.example`.

File JSON ở máy và file trên Blob là hai kho riêng, không tự sao chép qua lại. Dữ liệu localStorage/SQLite của phiên bản trước được giữ nguyên, chưa tự nhập vào kho mới.

## Kiểm tra

`npm test` kiểm tra JSON bền vững qua lần khởi động lại, nhiều người gửi đồng thời, gửi lại không trùng, ghi có điều kiện Blob, lỗi lưu và thông tin riêng tư. `npm run test:apache` kiểm tra GET/POST PHP trên Apache thật, định tuyến thư mục con và chặn file riêng tư; test tự bỏ qua khi không có Apache/PHP tại máy. Có thể đặt `APACHE_ROOT` và `PHP_ROOT` để chỉ định thư mục cài đặt. `node tests/editorial.browser.mjs` kiểm tra biểu mẫu thật ghi vào JSON, danh sách tự cuộn/dừng, giảm chuyển động, ảnh, nút SVG và bố cục điện thoại/máy tính. Blob thật cần kiểm tra sau bước kết nối store vì môi trường hiện tại chưa có thông tin truy cập tài khoản Vercel.
