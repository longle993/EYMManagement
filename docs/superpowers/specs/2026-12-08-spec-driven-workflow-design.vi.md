# Workflow Spec-Driven 9 bước

Bản thiết kế để duyệt · 08/12/2026 · [Bản tiếng Anh để xác nhận](2026-12-08-spec-driven-workflow-design.en.md)

## Mục tiêu và phương án

EYMManagement là dự án đầu tiên dùng bộ workflow có thể sao chép sang dự án khác. Phần dùng chung gồm quy trình, vai trò và biểu mẫu. Mỗi dự án khai báo nghiệp vụ, kiến trúc, lệnh kiểm thử và skill của mình.

Theo **phương án A** đã chọn, Markdown và file bàn giao lưu trạng thái công việc. Script PowerShell 7 kiểm tra phiên bản tài liệu và test. **Phương án B**, dùng CLI điều phối riêng, sẽ tập trung hóa việc chuyển bước và mở chat, đồng thời phát sinh công cụ và phần tích hợp riêng cho từng client.

Workspace hiện có khung thư mục. Bộ setup sẽ chạy độc lập với Git và có thể ghi mã commit khi dự án dùng Git. Skill riêng sẽ được đăng ký khi bạn cung cấp.

## Cấu trúc thư mục

| Đường dẫn | Nội dung |
|---|---|
| `AGENTS.md` và `MAP.md` | Quy tắc đọc, duyệt, phân vai và tách chat, cùng bản đồ các tài liệu |
| `workflow/` | Hướng dẫn 9 bước, biểu mẫu, định dạng bàn giao và script kiểm tra |
| `.agents/skills/<skill>/` | `SKILL.md` tiếng Anh và `references/vi.md` tiếng Việt. Danh mục dự án ghi mỗi skill thuộc nghiệp vụ hay kỹ thuật. |
| `.codex/agents/*.toml` | Vai trò đặc tả, Tech Lead, QA, triển khai và reviewer độc lập |
| `docs/context/business/` và `docs/context/technical/` | Thuật ngữ, quy tắc nghiệp vụ, kiến trúc, các lệnh và ràng buộc kỹ thuật |
| `docs/features/<id>/` | Hồ sơ từng tính năng, gồm spec, plan, tasks, xác nhận, danh sách test đã khóa, bàn giao và bằng chứng |

Mỗi tính năng có `spec.business.en.md`, `spec.technical.en.md` và `plan.en.md`, đi cùng các file `.vi.md`. Spec nghiệp vụ nêu kết quả, quy tắc và tiêu chí nghiệm thu. Spec kỹ thuật nêu hợp đồng và ràng buộc kỹ thuật. Plan mô tả cách triển khai.

## Ngôn ngữ và phê duyệt

Theo yêu cầu bổ sung, khi chạy workflow agent chỉ đọc tài liệu và hướng dẫn skill tiếng Anh. Khi bạn là người duyệt, agent chỉ trình bản EN và ghi nhận xác nhận của bạn. Bạn duyệt đặc tả nghiệp vụ sau Clarify. Tech Lead duyệt bản EN của spec kỹ thuật và plan trước Analyze. Nếu hai tài liệu này đổi, Tech Lead duyệt lại ở bước Plan. Nếu đổi phạm vi nghiệp vụ, quay lại Clarify để bạn duyệt trước. QA chịu trách nhiệm cho kết quả Checklist và bộ test đã khóa.

Bản ghi xác nhận chứa tham chiếu đến lời xác nhận hoặc báo cáo của agent, người duyệt, đường dẫn tài liệu và mã SHA-256 của bản được duyệt. Script kiểm tra bản ghi và phiên bản. Việc bạn đọc và xác nhận diễn ra trong chat.

Bản VI dành để tra cứu, giữ nguyên mã tiêu chí và liên kết về bản EN. QA chỉ đọc đầu vào EN. Trang HTML tiếng Việt là bản xem nhanh tạo từ nội dung VI và có liên kết về tài liệu tương ứng.

## Trình tự thực hiện

| Bước | Ai làm | Kết quả |
|---|---|---|
| 1. Specify | Agent đặc tả + bạn | Phạm vi, hành vi và tiêu chí có mã ổn định như `AC-01` |
| 2. Clarify | Agent đặc tả + bạn | Quyết định nghiệp vụ và xác nhận bản EN |
| 3. Plan | Agent điều phối + Tech Lead | Spec kỹ thuật và plan tiếng Anh được Tech Lead duyệt |
| 4. Analyze | AI | Đối chiếu hai spec với plan, trả lại Clarify hoặc Plan khi có thiếu sót quan trọng |
| 5. Tasks | AI | Danh sách việc theo thứ tự, có phụ thuộc và mã tiêu chí |
| **6. Checklist** | **QA trong chat mới** | Rà độ đầy đủ, rõ ràng và nhất quán của spec, plan và tasks. Ghi mục cần sửa và bước cần quay lại. |
| 7. Test | Agent viết test + QA | Test theo tiêu chí, bằng chứng test thất bại vì hành vi mới còn thiếu, và bản test do QA khóa. Test hồi quy cho hành vi đã đúng có thể xanh với lý do được ghi lại. |
| 8. Implement | Agent triển khai | Code và kết quả chạy test. Kiểm tra bộ test đã khóa trước và sau khi sửa code. |
| **9. Converge** | **Reviewer trong chat mới thứ hai** | Đối chiếu từng tiêu chí với code và bằng chứng. Chạy lại xác minh và trả phần thiếu về bước chịu trách nhiệm. |

## Bàn giao và khóa test

- Hai chat riêng nhận mã tính năng, đường dẫn và phiên bản đầu vào, mã tiêu chí, nhiệm vụ và vị trí trả kết quả. Converge nhận thêm phiên bản code, bộ test đã khóa và bằng chứng chạy test. Nếu client hỗ trợ mở chat cùng dự án, agent điều phối dùng khả năng đó. Các client khác có prompt bàn giao để mở chat mới.
- QA khóa các đường dẫn test đã khai báo, fixture dùng chung, cấu hình và lệnh test bằng danh sách tệp kèm mã kiểm tra. Script phát hiện thêm, xóa hoặc sửa tệp thuộc phạm vi này. Khi cần đổi test, quay lại bước 7, ghi lý do và lấy xác nhận QA trước khi tạo bản khóa mới. Việc thay bản khóa dựa trên phân vai và xác nhận QA đã ghi lại.
- Converge dùng [quy tắc review qua Git](../../../workflow/WORKFLOW.vi.md#quy-tắc-review-converge). Vòng 1 dùng `/review` cho thay đổi chưa commit. Vòng 2 và 3 chọn đúng commit sửa lỗi. Reviewer báo lỗi và bằng chứng, không tự sửa. Vòng 3 thất bại thì dừng và báo bạn. Chuyển thiếu code về Implement, thiếu test về Test với QA, và nghiệp vụ chưa rõ về Clarify. Vẫn có thể dùng script kiểm tra và biểu mẫu trước khi khởi tạo Git.

## Nghiệm thu bộ setup

Bộ setup gồm cấu hình vai trò, mẫu EN/VI cho skill, spec và plan, danh mục skill nghiệp vụ/kỹ thuật, hai mẫu bàn giao, script xác minh và trang HTML tiếng Việt. Có hướng dẫn sao chép và danh sách giá trị cần đổi theo dự án. Kiểm thử bằng ví dụ tạm để xác minh cả hai lượt bàn giao, phát hiện xác nhận cũ, phát hiện test bị sửa và chấp nhận bản test mới đã được QA duyệt.
