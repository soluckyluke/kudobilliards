#!/bin/bash

echo "🚀 Bắt đầu quá trình đồng bộ code lên VPS..."

# Sử dụng rsync để copy code (nhanh hơn scp và an toàn hơn vì bỏ qua node_modules, .next, data, .env)
rsync -avz --exclude 'node_modules' --exclude '.next' --exclude 'data' --exclude '.git' --exclude '.env*' --exclude '.local' --exclude 'backup' --exclude '.playwright-cli' /Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards/ root@103.237.144.234:/home/thanhhieu/domains/beta.thanhhieu.com.vn/public_html/

echo "✅ Đã đồng bộ code thành công! Đang kết nối SSH để build và restart hệ thống..."
echo "⚠️ Vui lòng nhập mật khẩu VPS thêm một lần nữa để chạy lệnh build:"

# Chạy chuỗi lệnh trực tiếp qua SSH
ssh root@103.237.144.234 << 'EOF'
  cd /home/thanhhieu/domains/beta.thanhhieu.com.vn/public_html
  
  echo "📦 Đang cài đặt thư viện mới (nếu có)..."
  npm install
  
  echo "🔨 Đang tiến hành build project (bước này sẽ mất 1-3 phút)..."
  npm run build
  
  echo "🔄 Đang khởi động lại PM2 kudo-beta..."
  pm2 restart kudo-beta
  
  echo "🎉 HOÀN TẤT UPDATE! Vui lòng kiểm tra lại trên trình duyệt."
EOF
