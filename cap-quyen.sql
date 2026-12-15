-- Chạy SAU khi đã tạo tài khoản ở Authentication > Users. Đổi email bên dưới thành email của anh.
insert into app_owner (user_id)
select id from auth.users where email = 'DOI-THANH-EMAIL-CUA-ANH@gmail.com'
on conflict do nothing;

select count(*) as so_chu_xuong from app_owner;  -- phải ra 1

-- CỨU HỘ: nếu quên cả mật khẩu khoá lẫn mã khôi phục, bỏ dấu -- ở dòng dưới rồi chạy,
-- sau đó mở app sẽ được đặt mật khẩu khoá mới. Dữ liệu không mất.
-- delete from app_lock;
