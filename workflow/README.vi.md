# Bắt đầu và tái sử dụng workflow

Bản tham khảo tiếng Việt · [Hướng dẫn EN áp dụng](README.md) · [Tổng quan HTML](overview.vi.html) · [Quy trình VI](WORKFLOW.vi.md) · [Danh mục skill VI](SKILLS.vi.md)

Agent chỉ dùng bản EN của tài liệu dự án và biểu mẫu khi chạy workflow. Khi agent rà soát hoặc bạn xác nhận, dùng bản EN. Bản VI và HTML dành để tra cứu.

Với dự án đã có mã nguồn, xem [cách bổ sung Graphify](../docs/context/technical/README.vi.md#graphify) cho Plan và Analyze.

## Bắt đầu một tính năng

1. Mở chat Codex cho workspace và gửi `$spec-driven-workflow Bắt đầu tính năng <tên>. Hãy chạy bước 1 Specify với tôi.`
2. Agent điều phối chọn mã tính năng, sao chép biểu mẫu vào `docs/features/<feature-id>/` và đọc ngữ cảnh EN qua `MAP.md`. Trước khi kiểm thử, điền lệnh và đường dẫn test thực tế trong `workflow.project.json`.
3. Sau khi bạn duyệt spec nghiệp vụ EN, chạy `RecordBusiness` với tham chiếu xác nhận. Sau khi Tech Lead duyệt spec kỹ thuật và plan EN, chạy `RecordPlan` với tham chiếu báo cáo. Thực hiện hai lượt bàn giao bằng các mẫu bên dưới.

## Biểu mẫu

| Dùng cho | Tài liệu |
|---|---|
| Spec nghiệp vụ | [EN](templates/feature/spec.business.en.md) · [VI](templates/feature/spec.business.vi.md) |
| Spec kỹ thuật | [EN](templates/feature/spec.technical.en.md) · [VI](templates/feature/spec.technical.vi.md) |
| Kế hoạch triển khai | [EN](templates/feature/plan.en.md) · [VI](templates/feature/plan.vi.md) |
| Skill nghiệp vụ | [EN](templates/skills/business/SKILL.md) · [VI](templates/skills/business/references/vi.md) |
| Skill kỹ thuật | [EN](templates/skills/technical/SKILL.md) · [VI](templates/skills/technical/references/vi.md) |
| Checklist | [EN](templates/handoff-checklist.md) · [VI](templates/handoff-checklist.vi.md) |
| Converge | [EN](templates/handoff-converge.md) · [VI](templates/handoff-converge.vi.md) |

Sao chép mỗi mẫu bàn giao EN vào thư mục tính năng dưới tên `handoff-checklist.md` hoặc `handoff-converge.md`. Điền đường dẫn và SHA-256, rồi dùng prompt EN trong một chat mới trỏ tới cùng dự án. Giữ đầu vào ổn định khi chat đang rà. Chat trả kết quả qua file và có thể ghi tham chiếu chat nếu client cung cấp.

## Xác minh và ghi nhận phê duyệt

Chạy từ thư mục gốc bằng PowerShell 7. Thay `my-feature`, tham chiếu và đường dẫn bằng dữ liệu thật. Dùng `-ProjectRoot` khi cần trỏ đến checkout khác. Chạy từng lệnh `Preview` trước khi gửi duyệt và đưa mã vào yêu cầu xác nhận. Khi ghi nhận, truyền đúng mã đã duyệt. Kết quả lỗi chặn bước phụ thuộc.

```powershell
$business = ./workflow/scripts/Verify-Workflow.ps1 PreviewBusiness my-feature
./workflow/scripts/Verify-Workflow.ps1 RecordBusiness my-feature -Reference '<user confirmation reference>' -ReviewedDigest $business
$plan = ./workflow/scripts/Verify-Workflow.ps1 PreviewPlan my-feature
./workflow/scripts/Verify-Workflow.ps1 RecordPlan my-feature -Reference '<Tech Lead report reference>' -ReviewedDigest $plan
./workflow/scripts/Verify-Workflow.ps1 CheckApprovals my-feature
$evidence = 'docs/features/my-feature/test-evidence.md'
$tests = ./workflow/scripts/Verify-Workflow.ps1 PreviewTests my-feature -Evidence $evidence
./workflow/scripts/Verify-Workflow.ps1 LockTests my-feature -Reference '<QA approval reference>' -Evidence $evidence -ReviewedDigest $tests
./workflow/scripts/Verify-Workflow.ps1 CheckTests my-feature
```

Script từ chối ứng viên đã đổi và lưu các tham chiếu xác nhận trước đây. Khi thay bản khóa, dùng `LockTests` với xác nhận QA mới, bằng chứng cập nhật và `-Reason`. Bản khóa cũ nằm trong `test-lock-history/`.

Trong `testPaths`, dùng đường dẫn tương đối với `/`. Một thư mục khóa danh sách và nội dung các tệp, gồm cả fixture ẩn. Thêm helper và cấu hình runner liên quan vào phạm vi. Đặt đầu ra tạm bên ngoài. QA duyệt lệnh chính xác trong `testCommand`, script ghi nhận lệnh đó, còn lần chạy thực tế cần thực hiện và lưu bằng chứng riêng. Git và CI là tùy chọn.

```powershell
pwsh -NoProfile -File workflow/tests/Test-Workflow.ps1
pwsh -NoProfile -File workflow/scripts/Render-Overview.ps1
```

## Sao chép sang dự án khác

Sao chép `workflow/`, `workflow.project.json`, `.agents/skills/spec-driven-workflow/`, các `.codex/agents/*.toml` phù hợp và hai thư mục `docs/context/`. Gộp `AGENTS.md` và `MAP.md` với quy ước nơi nhận, rồi cập nhật các bản VI đi kèm nếu cần. Thay tên dự án, ngữ cảnh, lệnh và đường dẫn test, danh mục skill và liên kết đến hồ sơ riêng. Chỉ mang skill phù hợp cùng phụ thuộc. Mở chat mới trong dự án đích và mở riêng chat Checklist và Converge khi đến từng bước.
