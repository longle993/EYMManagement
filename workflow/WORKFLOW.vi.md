# Quy trình Spec-Driven cho tính năng

Bản tham khảo tiếng Việt · [Bản EN áp dụng](WORKFLOW.en.md)

Bắt đầu với tính năng nhỏ nhất có kết quả quan sát được. Chat chính điều phối bước 1–5 và 7–8. Bước 6 và 9 chạy ở hai chat dự án mới riêng biệt. Lưu trạng thái vào `docs/features/<feature-id>/` để chat khác có thể tiếp tục từ hồ sơ đã xác minh gần nhất. Dùng mã tính năng viết thường và phân cách từ bằng dấu gạch ngang.

## Ngôn ngữ và phê duyệt

Agent chỉ đọc bản EN của tài liệu, skill, ngữ cảnh, biểu mẫu, bàn giao và báo cáo. Bản VI và HTML dành để người dùng tra cứu. Khi tạo bản dịch, lấy nội dung từ bản EN và giữ mã tiêu chí cùng các quyết định. Chỉ dùng đầu vào EN để rà soát, quyết định, bàn giao và phê duyệt.

Trình bản EN cho người duyệt. Tính mã bằng lệnh `Preview` tương ứng trước khi gửi, rồi ghi lại xác nhận thực tế của bạn cho phạm vi nghiệp vụ, báo cáo duyệt của Tech Lead cho spec kỹ thuật và plan, hoặc xác nhận của QA cho bộ test. Truyền mã đã duyệt khi ghi nhận. Khi tài liệu đổi, các xác nhận và bước kiểm tra dùng phiên bản cũ hết hiệu lực.

## Chín bước

| Bước | Vai trò | Bằng chứng để chuyển bước |
|---|---|---|
| 1. Specify | Agent đặc tả + bạn | Spec nghiệp vụ EN/VI, gồm vai trò, phạm vi, quy tắc, ví dụ và mã tiêu chí |
| 2. Clarify | Agent đặc tả + bạn | Giải quyết điểm mơ hồ quan trọng và ghi duyệt spec EN vào `approval-business.json` |
| 3. Plan | Điều phối + Tech Lead | Spec kỹ thuật và plan EN/VI. Tech Lead duyệt hai bản EN và ghi nhận trong `approval-plan.json`. Hỏi bạn trước khi thay phạm vi nghiệp vụ. |
| 4. Analyze | AI | `analysis.md` đối chiếu hai spec với plan. Chuyển phần thiếu về bước 2 hoặc 3. |
| 5. Tasks | AI | `tasks.md` có mã việc, thứ tự, phụ thuộc, vị trí sửa, mã tiêu chí và cách xác minh |
| 6. Checklist | QA trong chat mới | `checklist-report.md` có trạng thái, mã kiểm tra đầu vào EN, độ phủ theo tiêu chí và bước cần quay lại |
| 7. Test | Agent viết test + QA | Test chạy được, mã tiêu chí, lệnh và bằng chứng test thất bại vì hành vi mới còn thiếu, xác nhận QA và `test-lock.json`. Nếu hành vi đã đúng và test xanh sẵn, ghi lý do. |
| 8. Implement | Agent triển khai | Code, `CheckTests` trước và sau triển khai, cùng kết quả chạy test và danh sách tệp thay đổi trong `implementation-evidence.md` |
| 9. Converge | Reviewer trong chat mới thứ hai | `converge-report.md` chứa phiên bản đã rà, bằng chứng kiểm thử, kết quả theo tiêu chí và trạng thái cuối |

## Bàn giao và sửa lại

1. Dùng [mẫu Checklist EN](templates/handoff-checklist.md) và [mẫu Converge EN](templates/handoff-converge.md). Ghi đường dẫn tương đối và SHA-256 của các tệp đã rà. Chat nhận bàn giao xác minh lại và ghi mã vào báo cáo. Yêu cầu cập nhật bàn giao nếu đầu vào đổi hoặc thiếu.
2. Mở từng bước bàn giao trong chat mới trỏ tới cùng dự án hoặc checkout. Nếu client cần mở thủ công, dùng prompt tiếng Anh trong biểu mẫu. Lưu tham chiếu chat nếu có. Subagent trong chat chính chưa tạo thành một lượt bàn giao riêng. Điều phối chỉ chuyển bước khi báo cáo phù hợp đạt yêu cầu.
3. Tại Checklist, QA kiểm tra liên kết giữa tiêu chí và công việc từ tài liệu EN. Trước khi sửa code ở bước 8, điều phối lưu mốc gốc để tính diff cho vòng Converge đầu tiên. Tại Converge, reviewer áp dụng quy tắc bên dưới.
4. Lần lượt chuyển điểm mơ hồ, quyết định kỹ thuật, thiếu task, thiếu test và thiếu code về bước 2, 3, 5, 7 hoặc 8. Chạy lại các bước có đầu vào thay đổi. Chỉ mở vòng Converge mới sau khi sửa nếu còn lượt review.

## Tra cấu trúc mã nguồn bằng Graphify

Ở Plan (3) và Analyze (4), dùng [Graphify](../docs/context/technical/README.vi.md#graphify) nếu checkout có đồ thị cục bộ còn cập nhật. Tra điểm vào, nơi gọi, phụ thuộc và test liên quan. Xác minh và ghi lại đường dẫn trong source để Tasks (5) và Implement (8) dùng lại. Cập nhật đồ thị sau thay đổi liên quan để phục vụ lần làm sau. Converge vẫn chỉ review diff đã chọn và dùng bằng chứng được kiểm tra độc lập.

## Quy tắc review Converge

- **Tối đa ba vòng mỗi tính năng.** Lượt đầu tính là vòng 1. Điều phối ghi số vòng và lưu mỗi báo cáo đã hoàn tất vào `converge-round-<n>.md` trước khi thay `converge-report.md`. Đổi chat hoặc quay lại bước trước vẫn giữ số vòng. Nếu vòng 3 thất bại, giữ `FAIL`, ghi đã hết lượt review và chuyển các mã lỗi chặn còn mở cho bạn quyết định. Chỉ đóng tính năng khi có `PASS`.
- **Vòng 1 dùng `/review` → `Review uncommitted changes`.** Chạy trong checkout của tính năng khi thay đổi vẫn chưa commit. Kiểm tra phạm vi gồm đúng những thay đổi cần rà, kể cả tệp đã stage, chưa stage và chưa được Git theo dõi. Lưu SHA gốc và dấu vết của diff đã rà.
- **Vòng 2 và 3 dùng `/review` → `Review a commit`.** Chờ bản sửa được commit, rồi chọn đúng SHA ghi trong bàn giao. Chỉ review diff của commit đó so với commit cha. Commit sửa lỗi cần tập trung vào phần thay đổi mới sau lượt review trước. Tuyệt đối tránh commit dữ liệu nhạy cảm đã lộ chỉ để tạo mốc. Nếu client thiếu lựa chọn này, dùng Codex CLI tương tác trong cùng checkout Git. Nếu thiếu mốc Git, phạm vi rõ ràng hoặc commit sửa lỗi, dừng và báo bạn đang thiếu gì.
- **Reviewer chỉ báo lỗi.** Ở mọi vòng, reviewer báo lỗi và bằng chứng, không sửa code, test hoặc lịch sử Git. Việc sửa diễn ra riêng sau báo cáo. Xác minh `CheckTests` và kết quả lệnh test của đúng phiên bản đã chọn, giữ bằng chứng còn hiệu lực và kiểm tra lại tiêu chí bị ảnh hưởng. Chỉ xem code cũ để hiểu diff hoặc xác minh trạng thái lỗi đã biết.
- **Gom lỗi mới theo loại.** Dùng nhóm phù hợp như Bảo mật, Tính đúng đắn, Hồi quy, Độ phủ kiểm thử và Hiệu năng. Mỗi lỗi có mã ổn định, mức độ, vị trí trong diff và bước cần quay lại. Đối chiếu báo cáo trước và chỉ cập nhật lỗi cũ bằng mã cùng trạng thái, kể cả khi lỗi còn mở hoặc bị tái mở.
- **Cờ đỏ bảo mật buộc sửa.** Lỗi như lộ thông tin người dùng, token hoặc thông tin xác thực được đánh `RED FLAG` trong nhóm Bảo mật. Che giá trị nhạy cảm trong bằng chứng. Phải sửa và xác minh trước `PASS`. Cờ đỏ chưa xử lý vẫn giữ trạng thái `FAIL` khi đã đủ ba vòng.

## Khóa bộ test

Khai báo lệnh test, test, fixture, cấu hình runner và helper ổn định qua `testPaths`. Đặt đầu ra tạm bên ngoài phạm vi khóa. QA kiểm tra phạm vi, lệnh, kết quả và duyệt phiên bản ứng viên trước khi điều phối ghi `LockTests`. Dùng `CheckTests` trước và sau Implement và trong Converge. Nếu phải đổi phạm vi, lệnh hoặc tệp đã khóa, quay lại Test để ghi lý do, bằng chứng mới và xác nhận QA mới. Script lưu bản khóa trước đó. Điều phối chịu trách nhiệm duy nhất về việc ghi xác nhận và bản khóa của mỗi tính năng, đồng thời giữ ổn định đầu vào đang được rà.
