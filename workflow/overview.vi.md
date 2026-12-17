# Adaptive Workflow cho EYMManagement

Chọn profile theo công cụ đang dùng. Chọn mode theo phạm vi và rủi ro của thay đổi.

| Mode | Khi dùng | Quy trình |
|---|---|---|
| **Fast** | Thay đổi nhỏ, khu trú, ít rủi ro, dễ hoàn tác và giữ được các kiểm tra hiện hành | Khảo sát → Triển khai → Xác minh |
| **Standard** | Thay đổi cần đặc tả và kế hoạch nhưng không có điều kiện bắt buộc dùng Hard | Đặc tả → Lập kế hoạch → Xây dựng → Xác minh |
| **Hard** | Xác thực, phân quyền, kiến trúc, dữ liệu hoặc tính nhất quán có rủi ro cao, hợp đồng gây breaking change hoặc thay đổi cơ chế kiểm soát quy trình | Specify & Clarify → Plan → Analyze → Tasks → Checklist → Test → Implement → Converge → Afterwards |

Tăng mức xử lý khi phát hiện rủi ro mới. Lưu lý do, phạm vi bị ảnh hưởng và bước cần quay lại. Hồ sơ hiện có chưa ghi mode tiếp tục theo Hard.

## Duyệt và xác minh

- Gửi đúng tài liệu tiếng Anh kèm digest khi cần người dùng duyệt. Chỉ QA được duyệt Test Lock và bản thay thế. Chạy lệnh test thực tế riêng với lệnh kiểm tra lock.
- Hard chạy Checklist và Converge trong hai chat dự án mới riêng biệt. Review tối đa ba vòng. Sau mỗi lần sửa, so sánh phần thay đổi mới với trạng thái vừa review. Dùng Git hoặc snapshot được bảo vệ để xác định đúng trạng thái.
- Dùng `CheckMode` để kiểm tra metadata và `CheckClosure` để kiểm tra tính toàn vẹn của hồ sơ mới. Người điều phối đối chiếu nguồn phê duyệt, kết quả test và tính độc lập của review.

[Khởi động nhanh](README.vi.md) · [Workflow chính thức](WORKFLOW.en.md) · [Quy tắc chọn mode](ROUTING.en.md)
