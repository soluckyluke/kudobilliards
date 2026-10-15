---
name: kudo-ket-thuc-phien
description: Kết thúc phiên KudoBilliards/BiCup – ghi đè docs/project/01_TRANG-THAI.md, cập nhật lộ trình + nhật ký quyết định, đề xuất commit, báo cáo ngắn. Dùng khi anh An nói "kết thúc phiên", "bàn giao".
---

# Kết thúc phiên

Mục tiêu: phiên sau (không nhớ gì) đọc 01_TRANG-THAI trong 1 phút là làm tiếp được.

1. Chốt code: `git status --short`; liệt kê file sửa trong phiên. Có sửa → đề xuất commit `<mã việc>: <mô tả tiếng Việt>`, chỉ commit khi anh đồng ý. Không commit `.env*`, `backup/`, `data/`, `.local/`, `*.zip`, khóa SSH. Sửa mà chưa deploy → ghi "local ≠ online".
2. Ghi đè `docs/project/01_TRANG-THAI.md`, giữ 9 mục: tóm tắt 30 giây · bản đồ hệ thống · số liệu production (chạy lại database-status nếu phiên có chạm prod) · đã xong (kèm kết quả kiểm chứng bằng số) · đang dở (file, bước dừng, bước kế tiếp) · việc tiếp theo (mã) · rủi ro · cần anh quyết · tín hiệu hướng mới. Đổi ngày cập nhật.
3. `docs/project/02_LO-TRINH-SAAS.md`: đổi trạng thái việc có bằng chứng (⬜→🟡→✅ + ngày). `docs/project/03_NHAT-KY-QUYET-DINH.md`: thêm mục mới trên cùng cho mỗi quyết định. `CLAUDE.md`: chỉ sửa khi lệnh/đường dẫn/quy tắc đổi. Không có gì mới → không ghi.
4. Tự kiểm tra 5 câu: đang ở việc nào · online chạy & local khớp? · việc dở dừng ở đâu · việc đầu tiên phiên sau · cần anh quyết gì.
5. Báo cáo:
```
📦 Kết thúc phiên <ngày>
✅ Xong: … (mã + kết quả số)
⏸️ Dở dang: … / Không
🔄 Local ↔ online: khớp / lệch n file
➡️ Phiên sau: "bắt đầu phiên" → <mã việc>
⚠️ Cần anh quyết: …
```
