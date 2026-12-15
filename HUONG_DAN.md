# Hướng dẫn cài đặt phần mềm Xưởng Ghế Đá

Làm trên máy tính cho dễ, mất khoảng 30 phút. Giải nén tệp zip ra một thư mục trước.

## Bước 1. Supabase (nơi lưu dữ liệu và ảnh)
1. Vào supabase.com, tạo tài khoản, bấm **New project**. Chọn khu vực **Singapore**. Đặt mật khẩu database thật mạnh và cất kỹ.
2. Mở **SQL Editor**, dán toàn bộ nội dung `schema.sql`, bấm **Run**.
3. Vào **Authentication > Users > Add user**: nhập email thật của anh và mật khẩu (từ 8 ký tự), tích **Auto Confirm User**.
4. Vào phần **Authentication > Sign In / Providers**, **tắt** "Allow new users to sign up".
5. Quay lại **SQL Editor**, mở `cap-quyen.sql`, sửa email thành email vừa tạo, bấm **Run**. Kết quả phải là 1.
6. Vào **Project Settings > API**, chép **Project URL** và khoá **anon / publishable**.
7. Mở `config.js` bằng Notepad, dán 2 giá trị vào giữa dấu nháy. **Không bao giờ** dán khoá `service_role` / `secret`.

## Bước 2. GitHub
1. Tạo repository mới, chọn **Private**.
2. Bấm **uploading an existing file**, kéo tất cả tệp trong thư mục vào, bấm **Commit**.

## Bước 3. Vercel
1. Vào vercel.com, đăng nhập bằng GitHub, **Add New > Project**, chọn repository.
2. Framework Preset: **Other**. Không cần lệnh build. Bấm **Deploy**.
3. Chép địa chỉ web (dạng `https://ten-du-an.vercel.app`).
4. Về Supabase **Authentication > URL Configuration**: dán địa chỉ đó vào **Site URL** và **Redirect URLs** (để chức năng quên mật khẩu hoạt động).

**Lưu ý về điều khoản:** gói miễn phí (Hobby) của Vercel chỉ cho dùng cá nhân, **không thương mại**. Phần mềm cho xưởng sản xuất là dùng thương mại. Anh có 2 lựa chọn:
- Dùng gói Vercel Pro, 20 USD/tháng.
- Đưa cùng repository này lên **Cloudflare Pages** (có gói miễn phí; nên đọc điều khoản trước khi dùng). Tệp `_headers` đã có sẵn cho trường hợp này. Build command để trống, output directory là `/`.

## Bước 4. Cài lên điện thoại Android
1. Mở địa chỉ web bằng **Chrome**.
2. Bấm **⋮ > Thêm vào màn hình chính** (hoặc **Cài đặt ứng dụng**).
3. Đăng nhập, tạo **mật khẩu khoá**, **chép mã khôi phục ra giấy**.
4. Muốn mở bằng vân tay: **⚙️ > Vân tay > Bật**. Nếu máy báo không hỗ trợ thì dùng mật khẩu.
5. **⚙️**: nhập tên xưởng (in trên bảng công).

## Khi quên mật khẩu
| Quên gì | Cách lấy lại |
|---|---|
| Mật khẩu khoá | Màn hình khoá > **Quên mật khẩu khoá** > nhập mã khôi phục (được cấp mã mới) |
| Mật khẩu đăng nhập | Màn hình đăng nhập > **Quên mật khẩu đăng nhập**, mở email trên chính điện thoại đó |
| Cả mật khẩu khoá lẫn mã | Vào Supabase SQL Editor, chạy `delete from app_lock;` rồi mở app đặt lại |

Email đặt lại của gói miễn phí bị giới hạn số lượng; nếu không nhận được, hãy đợi một lúc rồi thử lại.
Tài khoản Supabase và email là "chìa khoá gốc": bật xác thực 2 bước cho cả email, GitHub, Supabase.

## Cách dùng nhanh
- **Nhập chi:** bấm ＋, chọn mục, nhập số lượng và đơn giá (thành tiền tự tính), chụp hoá đơn. Tích "Còn nợ" để xem các khoản chưa trả.
- **Chấm công:** thêm thợ, chọn ngày, bấm Đủ công / Nửa / 1,5 / Nghỉ (bấm lại để bỏ). Cuối tuần bấm **Tạo ảnh bảng công**, chọn ngày thanh toán, **Gửi Zalo**. Đối soát xong mới bấm **Trả / ứng tiền**.
- **Bán hàng:** tạo đơn, ghi kích thước / hoạ tiết / màu tự do, nhập tiền cọc. Thu thêm bằng **Thu tiền**. Nợ cũ từ trước: tạo một đơn với loại "Nợ cũ".
- **Mẫu:** chụp ảnh màu, ghi công thức; hoạ tiết ghi cách đúc và bộ khuôn. Các bước gợi ý chỉ để tham khảo, thợ cần chỉnh theo cách làm của xưởng.

## Cần biết
- **Gói miễn phí Supabase:** 1 GB ảnh (ảnh được nén khoảng 100–200 KB, tức vài nghìn ảnh), 500 MB dữ liệu. Không dùng trong 1 tuần thì dự án bị tạm dừng, vào supabase.com bấm **Resume**.
- **Gói miễn phí không tự sao lưu:** mỗi tháng vào **⚙️ > Tải bản sao lưu**. Bản này là dữ liệu chữ số, chưa gồm ảnh.
- App cần mạng để xem và nhập dữ liệu.
- **Bảo mật:** người không có đủ email, mật khẩu đăng nhập và mật khẩu khoá thì không đọc được dữ liệu và ảnh (máy chủ chặn). Mã giao diện web thì ai biết địa chỉ cũng tải được, nhưng trong đó không có dữ liệu. App không chặn được việc chụp màn hình khi đã mở khoá.
- App tự khoá khi rời đi quá 5 phút.
