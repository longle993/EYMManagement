# Danh mục skill dự án

Bản tham khảo tiếng Việt · [Danh mục EN áp dụng](SKILLS.md)

Agent chỉ đọc `SKILL.md` tiếng Anh và các file hỗ trợ tiếng Anh khi dùng một skill. Mỗi skill có thư mục riêng trong `.agents/skills/`. Đặt bản VI để tra cứu tại `references/vi.md` và liên kết từ `SKILL.md`. Đăng ký skill do bạn cung cấp sau khi xác định phạm vi dùng.

## Skill điều phối

`spec-driven-workflow` điều phối chín bước và xử lý bàn giao sang chat mới. [EN](../.agents/skills/spec-driven-workflow/SKILL.md) · [VI](../.agents/skills/spec-driven-workflow/references/vi.md)

Khi có sẵn hoặc được yêu cầu, dùng Superpowers `brainstorming`, `grill-me` và `grilling` ở Specify và Clarify. Dùng `writing-plans` ở Plan, hướng dẫn TDD ở Test và Implement, và hướng dẫn xác minh ở Converge. Khi sao chép dự án, kiểm tra các skill phụ thuộc có trên môi trường đích.

## Skill nghiệp vụ

Ghi mã skill, nghiệp vụ hoặc quy tắc áp dụng, bước sử dụng, và liên kết hai bản. [Mẫu EN](templates/skills/business/SKILL.md) · [Mẫu VI](templates/skills/business/references/vi.md)

## Skill kỹ thuật

- **`graphify`** — Skill ngoài, dùng khi cần tìm kiến trúc và phụ thuộc ở Plan (3) và Analyze (4). Xem [cách thiết lập và chọn phạm vi](../docs/context/technical/README.vi.md#graphify).

Ghi mã skill, stack hoặc loại công việc áp dụng, bước sử dụng, và liên kết hai bản. [Mẫu EN](templates/skills/technical/SKILL.md) · [Mẫu VI](templates/skills/technical/references/vi.md)
