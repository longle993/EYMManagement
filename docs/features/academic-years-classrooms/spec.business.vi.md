# Đặc tả nghiệp vụ — Năm học, lớp học và phân ngành

[Bản tiếng Anh](spec.business.en.md)

## Mục tiêu và phạm vi

Người quản trị có quyền quản lý danh mục có thể thêm, xem, sửa và xóa năm học, lớp học và phân ngành. Người quản trị có thể xem chi tiết và danh sách của cả ba loại bản ghi, đồng thời giới hạn danh sách lớp học theo một năm học đã chọn.

| Bản ghi | Trường nghiệp vụ |
| --- | --- |
| Năm học | ID năm học, tên, ngày bắt đầu hiệu lực, ngày kết thúc hiệu lực |
| Lớp học | ID năm học, mã lớp (`Class Id`), tên, phân ngành |
| Phân ngành | ID phân ngành do hệ thống tự sinh, tên |

Người quản trị nhập mã lớp. Mỗi lớp học thuộc một năm học đã có. Cùng một mã lớp có thể được dùng cho một lớp ở năm học khác.

## Quy tắc và ví dụ

- Người quản trị cần có quyền quản lý danh mục để xem và thay đổi năm học, lớp học hoặc phân ngành.
- Tên năm học là bắt buộc và duy nhất trong toàn bộ danh mục năm học. Khi kiểm tra trùng, bỏ khoảng trắng ở đầu và cuối tên và so sánh không phân biệt chữ hoa, chữ thường. Ví dụ, ` 2026–2027 A ` và `2026–2027 a` được xem là cùng một tên.
- Năm học bắt buộc có cả hai ngày hiệu lực. Dùng ngày lịch và tính cả hai ngày vào khoảng hiệu lực. Ngày kết thúc có thể bằng hoặc sau ngày bắt đầu.
- Khi thêm hoặc sửa năm học, khoảng hiệu lực phải không có ngày nào trùng với năm học khác, kể cả trùng ngày ở ranh giới hoặc một khoảng nằm hoàn toàn trong khoảng kia theo một trong hai chiều. Ví dụ, nếu một năm học kéo dài từ ngày 01/09/2026 đến hết ngày 31/08/2027, một năm bắt đầu ngày 31/08/2027 bị chồng lấn. Khoảng nằm hoàn toàn trong hoặc bao trọn năm học đó cũng bị chồng lấn. Một khoảng bắt đầu ngày 01/09/2027 có thể nối tiếp năm học đó.
- Lớp học bắt buộc có năm học, mã lớp và tên. Mỗi mã lớp được dùng một lần trong một năm học. Ví dụ, có thể tạo một lớp mã `10A1` trong năm 2026–2027 và một lớp cùng mã trong năm 2027–2028.
- Khi so sánh mã lớp, bỏ khoảng trắng ở đầu và cuối mã và bỏ qua khác biệt giữa chữ hoa và chữ thường. Trong cùng một năm học, `10A1` và ` 10a1 ` được xem là cùng một mã.
- Sau khi tạo, lớp học giữ nguyên năm học và mã lớp ban đầu. Tạo một bản ghi lớp riêng để mở lớp đó trong năm học khác.
- Mỗi lớp học bắt buộc được gán đúng một phân ngành đã có. Nhiều lớp có thể dùng chung một phân ngành. Người quản trị có thể đổi phân ngành được gán sang một phân ngành khác đã có và giữ nguyên năm học, mã lớp ban đầu.
- Nhiều lớp trong cùng một năm học có thể dùng chung tên.
- Có thể xóa hẳn một lớp học. Chỉ có thể xóa hẳn một năm học khi năm đó không còn lớp. Nếu yêu cầu xóa năm học còn lớp, hệ thống giữ lại năm học và các lớp của năm đó.
- Hệ thống tự sinh ID khi tạo phân ngành. Tên phân ngành là bắt buộc và duy nhất trong danh mục. Khi kiểm tra trùng, bỏ khoảng trắng ở đầu và cuối tên và so sánh không phân biệt chữ hoa, chữ thường.
- Chỉ có thể xóa hẳn phân ngành khi không có lớp nào được gán phân ngành đó. Nếu yêu cầu xóa bị từ chối, phân ngành và các lớp vẫn giữ nguyên dữ liệu và liên kết hiện có.

## Tiêu chí chấp nhận

Người quản trị trong các tiêu chí có quyền quản lý danh mục. Giá trị của các trường bắt buộc là hợp lệ, trừ khi tiêu chí nêu trường hợp khác.

| ID | Điều kiện | Thao tác | Kết quả |
| --- | --- | --- | --- |
| AC-01 | Người dùng thiếu quyền quản trị cần thiết | Họ thử xem danh sách, xem chi tiết, thêm, sửa hoặc xóa năm học hoặc lớp học | Hệ thống từ chối truy cập. Thao tác không thay đổi hoặc tiết lộ dữ liệu danh mục |
| AC-02 | Năm học mới có tên duy nhất và ngày hiệu lực hợp lệ | Người quản trị thêm năm học | Có thể tra cứu năm học theo ID và xem tên cùng các ngày hiệu lực đã nhập |
| AC-03 | Đã có năm học | Người quản trị xem danh sách năm học hoặc chọn một năm học theo ID | Danh sách hiển thị các năm học hiện có và chi tiết hiển thị năm đã chọn cùng các trường của năm đó |
| AC-04 | Đã có một năm học | Người quản trị cập nhật tên hoặc ngày hiệu lực bằng giá trị hợp lệ | Các trường đã cập nhật được hiển thị với cùng ID năm học |
| AC-05 | Người quản trị đang thêm hoặc sửa một năm học | Tên để trống hoặc trùng với tên của một năm khác sau khi bỏ khoảng trắng ở đầu/cuối và so sánh không phân biệt chữ hoa, chữ thường | Hệ thống từ chối thay đổi |
| AC-06 | Người quản trị đang thêm hoặc sửa một năm học | Thiếu một trong hai ngày hiệu lực hoặc ngày kết thúc trước ngày bắt đầu | Hệ thống từ chối thay đổi |
| AC-07 | Đã có một năm học khác | Khoảng hiệu lực dự kiến của năm học trùng ít nhất một ngày với năm đó | Hệ thống từ chối thêm hoặc sửa, bao gồm trường hợp chồng lấn một phần, trùng ngày ở ranh giới, trùng toàn bộ hoặc một khoảng chứa trọn khoảng kia theo một trong hai chiều |
| AC-08 | Người quản trị đề xuất khoảng hiệu lực một ngày hoặc khoảng bắt đầu ngay ngày sau khi một năm học khác kết thúc | Họ thêm hoặc sửa năm học và đáp ứng các quy tắc khác của năm học | Hệ thống chấp nhận các ngày |
| AC-09 | Đã có một năm học và mã lớp dự kiến còn trống trong năm đó | Người quản trị thêm một lớp với mã, tên và một phân ngành đã có | Có thể tra cứu lớp theo năm học và xem mã, tên, phân ngành của lớp, kể cả khi mã đó đã được dùng ở năm khác |
| AC-10 | Một lớp học đang được thêm vào năm học đã có | Người quản trị nhập mã lớp đã được dùng trong năm đó, bỏ trống mã lớp hoặc bỏ trống tên | Hệ thống từ chối thêm lớp |
| AC-11 | Lớp học dự kiến thiếu năm học hoặc tham chiếu đến năm học không tồn tại | Người quản trị thử thêm lớp | Hệ thống từ chối thêm lớp |
| AC-12 | Đã có lớp học ở nhiều năm học, trong đó có các lớp thuộc nhiều phân ngành trong cùng một năm | Người quản trị chọn một lớp, xem toàn bộ lớp hoặc chọn một năm để lọc danh sách | Chi tiết hiển thị lớp đã chọn và các trường của lớp. Danh sách chưa lọc hiển thị toàn bộ lớp. Danh sách đã lọc hiển thị tất cả lớp thuộc năm đã chọn ở mọi phân ngành và loại các lớp thuộc năm khác |
| AC-13 | Đã có một lớp học | Người quản trị lưu thay đổi hợp lệ cho tên lớp | Tên mới hiển thị cho lớp đó với cùng năm học và mã lớp |
| AC-14 | Một năm học có ít nhất một lớp | Người quản trị xóa một lớp | Lớp bị xóa hẳn và không thể tra cứu. Vẫn có thể tra cứu năm học của lớp |
| AC-15 | Một năm học có ít nhất một lớp | Người quản trị thử xóa năm học | Hệ thống từ chối xóa. Vẫn có thể tra cứu năm học và các lớp thuộc năm đó |
| AC-16 | Một năm học không có lớp | Người quản trị xóa năm học | Năm học bị xóa hẳn và không thể tra cứu |
| AC-17 | Năm học hoặc lớp học được yêu cầu không tồn tại | Người quản trị yêu cầu xem chi tiết hoặc thử sửa hoặc xóa bản ghi đó | Không có bản ghi nào được trả về dưới dạng kết quả khớp hoặc bị thay đổi bởi yêu cầu |
| AC-18 | Đã có một lớp và còn một mã lớp khác chưa dùng trong năm đó | Người quản trị thử đổi mã lớp sang mã đó | Hệ thống từ chối cập nhật. Vẫn tra cứu được lớp với năm học, mã, tên và phân ngành ban đầu |
| AC-19 | Đã có một lớp và mã lớp của nó chưa được dùng trong một năm học khác đã có | Người quản trị thử đổi năm học của lớp sang năm đó | Hệ thống từ chối cập nhật. Vẫn tra cứu được lớp với năm học, mã, tên và phân ngành ban đầu |
| AC-20 | Một lớp đã có tên mà người quản trị muốn dùng cho một mã lớp khác trong cùng năm học | Người quản trị tạo lớp kia với tên đó hoặc đổi tên lớp kia sang tên đó | Có thể tra cứu cả hai lớp trong cùng năm học với tên giống nhau và mã khác nhau |
| AC-21 | Đã có lớp mã `10A1` trong một năm học | Người quản trị thử tạo lớp khác trong năm đó với mã `10a1`, ` 10A1 ` hoặc ` 10a1 ` | Hệ thống từ chối từng lần tạo do trùng mã lớp đã có |
| AC-22 | Có tên hợp lệ và duy nhất cho một phân ngành mới | Người quản trị tạo phân ngành | Có thể tra cứu phân ngành theo ID do hệ thống tự sinh và xem tên đã nhập |
| AC-23 | Một lớp học đã liên kết với một phân ngành | Người quản trị xem chi tiết lớp học | Chi tiết cho biết phân ngành được liên kết với lớp học |
| AC-24 | Một phân ngành đã được gán cho một lớp học | Người quản trị tạo một lớp học hợp lệ khác và chọn phân ngành đó | Có thể tra cứu cả hai lớp và thấy chúng dùng chung phân ngành |
| AC-25 | Người quản trị đang thêm hoặc sửa một lớp học | Lớp sau khi lưu sẽ thiếu phân ngành, tham chiếu đến nhiều phân ngành hoặc tham chiếu đến một phân ngành không tồn tại | Hệ thống từ chối thao tác. Nếu thêm thì không tạo lớp. Nếu sửa thì giữ nguyên tất cả các trường của lớp |
| AC-26 | Người dùng thiếu quyền quản trị cần thiết | Họ thử xem danh sách, xem chi tiết, thêm, sửa hoặc xóa phân ngành | Hệ thống từ chối truy cập. Thao tác không thay đổi hoặc tiết lộ dữ liệu phân ngành |
| AC-27 | Đã có phân ngành | Người quản trị xem danh sách phân ngành hoặc chọn một phân ngành theo ID | Danh sách hiển thị các phân ngành hiện có. Chi tiết hiển thị ID và tên của phân ngành đã chọn |
| AC-28 | Một phân ngành đã được gán cho một hoặc nhiều lớp học | Người quản trị đổi tên phân ngành sang tên hợp lệ và duy nhất | Phân ngành hiển thị tên mới với cùng ID. Các lớp vẫn tham chiếu đến phân ngành đó |
| AC-29 | Người quản trị đang thêm hoặc sửa một phân ngành | Tên bị thiếu, để trống, hoặc trùng với tên phân ngành khác sau khi bỏ khoảng trắng đầu/cuối và so sánh không phân biệt chữ hoa, chữ thường | Hệ thống từ chối thao tác và không tạo hoặc thay đổi phân ngành nào |
| AC-30 | Một hoặc nhiều lớp học được gán cho một phân ngành | Người quản trị thử xóa phân ngành | Hệ thống từ chối xóa. Vẫn tra cứu được phân ngành và các lớp với dữ liệu và phân ngành được gán như ban đầu |
| AC-31 | Một phân ngành đã có hiện không được gán cho lớp nào | Người quản trị xóa phân ngành | Phân ngành bị xóa hẳn và không thể tra cứu hay tìm thấy trong danh sách phân ngành |
| AC-32 | Một lớp học đã được gán một phân ngành và có một phân ngành khác đã tồn tại | Người quản trị chỉ đổi phân ngành được gán cho lớp sang phân ngành khác đó | Lớp hiển thị phân ngành mới và giữ nguyên năm học, mã lớp và tên ban đầu |
| AC-33 | Phân ngành được yêu cầu không tồn tại | Người quản trị yêu cầu xem chi tiết hoặc thử sửa hoặc xóa phân ngành đó | Không có phân ngành nào được trả về dưới dạng kết quả khớp hoặc bị thay đổi bởi yêu cầu |

## Làm rõ yêu cầu

Vòng làm rõ đầu tiên đã chốt Q1–Q6, bao gồm quy tắc Q2 từ chối các khoảng hiệu lực nằm trọn trong nhau. Vòng thứ hai đã chốt Q7–Q10, thể hiện trong AC-18 đến AC-21. Vòng làm rõ Phân Ngành đã chốt Q11–Q15, thể hiện trong AC-22 đến AC-33. Phạm vi cần được phê duyệt rõ ràng trên bản tiếng Anh này.
