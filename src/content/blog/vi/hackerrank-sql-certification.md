---
title: "Chứng chỉ SQL HackerRank: 6 dạng bài từ Basic đến Advanced"
seoTitle: "Chứng chỉ SQL HackerRank: 6 dạng bài cần biết"
description: "Ghi chép sau khi lấy đủ ba chứng chỉ SQL của HackerRank (Basic, Intermediate, Advanced): sáu dạng bài thường gặp, mỗi dạng một bài luyện tự viết kèm lời giải MySQL, cách đối chiếu dữ liệu mẫu và những bẫy dễ mất điểm."
pubDate: 2026-12-03T12:00:00+07:00
tags: [sql, mysql, hackerrank, certification, interview]
---

:::tldr
- HackerRank có ba chứng chỉ SQL: **Basic, Intermediate, Advanced**. Mỗi bài thi mình gặp có hai câu, chấm tự động bằng bộ test ẩn.
- **Basic:** `INNER JOIN` hai bảng theo khóa chính rồi lọc bằng `WHERE`. Bẫy là `>` với `>=` và `AND` với `OR`.
- **Intermediate:** nối 3–5 bảng, `GROUP BY` đúng đơn vị báo cáo, lọc nhóm bằng `HAVING`, `SUM` rồi `ROUND`.
- **Advanced:** báo cáo xoay cột bằng `SUM(CASE WHEN ...)`, và tổng hợp hai tầng (tính theo ngày trước, cộng theo đối tượng sau).
- Trước khi nộp: đúng số cột, đúng thứ tự sắp xếp, JOIN không nhân bản dòng, làm tròn đúng chỗ. Chạy dữ liệu mẫu, nhưng đừng sửa logic chỉ để khớp mẫu.
:::

Làm frontend lâu năm, phần lớn SQL mình đụng tới đều đi qua ORM. Giờ mình nhắm cả vị trí Fullstack, nên muốn có một bằng chứng cụ thể là mình viết SQL tay được. HackerRank có sẵn ba chứng chỉ SQL miễn phí, thi online, chấm tự động. Mình thi lần lượt cả ba và đều đạt.

Link xác thực của mình:

- [SQL (Basic)](https://www.hackerrank.com/certificates/a5f9606eb957)
- [SQL (Intermediate)](https://www.hackerrank.com/certificates/53b4465723da)
- [SQL (Advanced)](https://www.hackerrank.com/certificates/859d96040442)

Đề thi thật mình không đăng lại. HackerRank dùng lại câu hỏi cho nhiều người thi, đăng đáp án lên thì ai cũng chép được. Thay vào đó, với mỗi dạng bài đã gặp, mình tự viết một bài luyện cùng kỹ thuật: bảng khác, dữ liệu khác, yêu cầu khác. Dữ liệu mẫu và kết quả trong bài đều đã được kiểm tra, script tạo dữ liệu nằm ở cuối bài.

Chọn **TL;DR** ở trên nếu chỉ cần ôn nhanh. **Mở rộng** có thêm phần window function và vài biến thể khó hơn.

## Bài thi trông như thế nào

Mỗi bài thi có giới hạn thời gian, làm trên trình duyệt, chọn được dialect (mình chọn MySQL). Mỗi câu cho schema, vài dòng dữ liệu mẫu và output mong đợi. Bấm **Run** để chạy với dữ liệu mẫu, bấm **Submit** để chấm với bộ test ẩn.

Điều mình rút ra sau câu đầu tiên: output phải khớp từng cột và từng dòng. Thừa một cột debug hay sai chiều sắp xếp là trượt test, dù logic đúng.

## Basic, dạng 1: JOIN hai bảng rồi lọc hai điều kiện

Bài luyện: thư viện có bảng `members (member_id, name, branch)` và `monthly_loans (member_id, books_borrowed)`, cùng khóa chính `member_id`. Tìm ID và tên thành viên chi nhánh `Hanoi` đã mượn **từ 10 cuốn trở lên** trong tháng.

```sql
SELECT m.member_id, m.name
FROM members AS m
INNER JOIN monthly_loans AS l
    ON m.member_id = l.member_id
WHERE m.branch = 'Hanoi'
  AND l.books_borrowed >= 10;
```

| ID | Tên | Chi nhánh | Số cuốn | Chọn? |
| --- | --- | --- | --- | --- |
| 1 | An | Hanoi | 12 | Có |
| 2 | Binh | Hue | 15 | Không |
| 3 | Chi | Hanoi | 10 | Có |
| 4 | Dung | Hanoi | 7 | Không |

Hai chỗ dễ sai, và dữ liệu mẫu được đặt để bắt đúng hai chỗ đó. Viết `OR` sẽ kéo cả Binh (ở Huế nhưng mượn nhiều). Viết `>` sẽ bỏ sót Chi, người mượn đúng 10 cuốn. Đề tiếng Anh hay dùng "or more" hoặc "at least", cả hai đều là `>=`.

## Basic, dạng 2: so sánh cùng một khóa ở hai bảng

Bài luyện: hai bảng `midterm (student_code, score)` và `final_exam (student_code, score)`. Học sinh "có tiến bộ" khi điểm cuối kỳ **cao hơn hẳn** điểm giữa kỳ. Trả về mã học sinh, sắp xếp tăng dần.

```sql
SELECT m.student_code
FROM midterm AS m
INNER JOIN final_exam AS f
    ON m.student_code = f.student_code
WHERE f.score > m.score
ORDER BY m.student_code ASC;
```

| Mã | Giữa kỳ | Cuối kỳ | Chênh lệch | Chọn? |
| --- | --- | --- | --- | --- |
| S03 | 72 | 72 | 0 | Không |
| S01 | 65 | 78 | 13 | Có |
| S04 | 80 | 85 | 5 | Có |
| S02 | 90 | 84 | -6 | Không |

Kết quả: `S01`, `S04`. Lần này "cao hơn hẳn" (đề tiếng Anh hay viết "strictly greater") nghĩa là `>`, nên S03 bằng điểm không được tính. Dữ liệu chèn vào không theo thứ tự, nên quên `ORDER BY` là sai ngay. Không cần `DISTINCT` vì `student_code` là khóa chính ở cả hai bảng, JOIN không thể nhân bản dòng.

Cấp Basic chỉ kiểm tra JOIN và WHERE. Cái khó nằm ở việc đọc đề đủ kỹ.

## Intermediate, dạng 1: đếm theo cặp và lọc bằng HAVING

Bài luyện: ba bảng `mentor (id, full_name, is_active)`, `student (id, student_name)` và `session (id, mentor_id, student_id)`, mỗi dòng `session` là một buổi kèm. Tìm các cặp (mentor, học viên) đã có **từ 3 buổi trở lên**. Xuất ID và tên mentor, ID và tên học viên, số buổi. Sắp xếp theo ID mentor.

```sql
SELECT m.id, m.full_name,
       s.id, s.student_name,
       COUNT(*) AS session_count
FROM session AS x
JOIN mentor AS m ON x.mentor_id = m.id
JOIN student AS s ON x.student_id = s.id
GROUP BY m.id, m.full_name, s.id, s.student_name
HAVING COUNT(*) >= 3
ORDER BY m.id ASC;
```

Đơn vị báo cáo là **một cặp**, nên nhóm theo cả `m.id` và `s.id`. Nhóm chỉ theo mentor sẽ ra tổng số buổi của mentor đó với mọi học viên. Mình thêm các cột tên vào `GROUP BY` vì MySQL bật `ONLY_FULL_GROUP_BY` có thể báo lỗi nếu `SELECT` có cột không nằm trong nhóm.

`HAVING` lọc sau khi đếm. `WHERE COUNT(*) >= 3` không chạy được vì `WHERE` lọc từng dòng, lúc đó chưa có gì để đếm.

Với 10 dòng `session` mẫu, cặp (Lan, Quan) và (Nga, Vy) cùng có 3 buổi. Cặp (Minh, Phong) có 2 buổi nên bị loại:

| Mentor ID | Mentor | Học viên ID | Học viên | Số buổi |
| --- | --- | --- | --- | --- |
| 1 | Lan | 2 | Quan | 3 |
| 3 | Nga | 4 | Vy | 3 |

Nga có `is_active = 0`. Đề không nói gì về trạng thái, nên không lọc. Thêm điều kiện đề không yêu cầu là cách nhanh nhất để trượt test ẩn. Ở cấp Intermediate, mình thấy đây là lỗi dễ mắc nhất: thấy cột `is_active` là muốn dùng.

## Intermediate, dạng 2: đi qua chuỗi năm bảng rồi SUM

Bài luyện: chuỗi cà phê có `region`, `store`, `orders`, `order_item`, `menu_item`. Với mỗi cặp vùng và món có bán, trả về tên vùng, tên món, tổng doanh thu làm tròn 2 chữ số. Sắp xếp doanh thu giảm dần, rồi tên vùng, tên món tăng dần.

Đường đi của dữ liệu: `order_item → orders → store → region`, và `order_item → menu_item` để lấy tên món.

```sql
SELECT r.region_name, mi.item_name,
       ROUND(SUM(oi.line_amount), 2) AS revenue
FROM order_item AS oi
JOIN orders AS o ON oi.order_id = o.id
JOIN store AS s ON o.store_id = s.id
JOIN region AS r ON s.region_id = r.id
JOIN menu_item AS mi ON oi.menu_item_id = mi.id
GROUP BY r.id, r.region_name, mi.id, mi.item_name
ORDER BY revenue DESC,
         r.region_name ASC, mi.item_name ASC;
```

Mình bắt đầu từ `order_item` vì đó là bảng có đúng độ chi tiết cần: mỗi dòng một món, kèm số tiền thực thu. Schema có hai cột dễ dùng nhầm, và dạng bài này gần như luôn có chúng:

- `orders.order_total` là tổng cả đơn. Cộng nó theo món sẽ tính trùng, vì một đơn có nhiều món.
- `menu_item.current_price` là giá niêm yết hiện tại. Dữ liệu mẫu có một ly Phin bán khuyến mãi 1.75 trong khi giá niêm yết là 2.50.

Kết quả mẫu:

| Vùng | Món | Doanh thu |
| --- | --- | --- |
| South | Salted Coffee | 19.20 |
| North | Salted Coffee | 9.60 |
| North | Phin Coffee | 7.50 |
| Central | Coconut Coffee | 7.00 |
| North | Coconut Coffee | 7.00 |
| South | Phin Coffee | 6.40 |
| North | Peach Tea | 6.00 |
| Central | Phin Coffee | 1.75 |

Hai dòng 7.00 bằng nhau, nên tiêu chí phụ `region_name ASC` quyết định Central đứng trước North. Thiếu tiêu chí phụ thì thứ tự hai dòng này tùy database, và test ẩn có thể trượt. "Mỗi cặp vùng và món" ở đây là các cặp có bán. Đừng `CROSS JOIN` ra mọi tổ hợp.

## Advanced, dạng 1: pivot bằng SUM(CASE WHEN)

Bài luyện: `stations (code, name, region)` và `rainfall (station_code, measured_at, mm)`. Với mỗi vùng, trả về tổng lượng mưa của từng quý năm 2025 thành bốn cột Q1 đến Q4, làm tròn 2 chữ số, sắp xếp theo tên vùng.

Bảng kết quả có một dòng mỗi vùng và một cột mỗi quý. Đây là pivot, và trong MySQL cách viết gọn nhất là conditional aggregation:

```sql
SELECT s.region,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 1 THEN r.mm ELSE 0 END), 2) AS q1,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 2 THEN r.mm ELSE 0 END), 2) AS q2,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 3 THEN r.mm ELSE 0 END), 2) AS q3,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 4 THEN r.mm ELSE 0 END), 2) AS q4
FROM stations AS s
LEFT JOIN rainfall AS r
  ON s.code = r.station_code
 AND r.measured_at >= '2025-01-01' AND r.measured_at < '2026-01-01'
GROUP BY s.region
ORDER BY s.region ASC;
```

Cách đọc: mỗi lần đo đi qua bốn `CASE`, chỉ một `CASE` trả về `mm`, ba cái còn lại trả về 0. `SUM` cộng theo cột, nên mỗi lần đo rơi đúng vào cột quý của nó.

Vài quyết định trong câu này:

- **Nhóm theo `region`**, không theo trạm. Mỗi vùng có nhiều trạm và phải gộp chung một dòng. Ví dụ Central Q4 = 210.5 (Đà Nẵng) + 185.2 (Huế) = 395.70.
- **Lọc năm trong `ON`**, không trong `WHERE`. Với `LEFT JOIN`, đặt điều kiện vào `WHERE` sẽ loại mất vùng không có số liệu năm 2025, biến nó thành `INNER JOIN`.
- **So sánh theo khoảng** `>= '2025-01-01' AND < '2026-01-01'` thay vì `YEAR(measured_at) = 2025`. Không bọc cột trong hàm thì index còn dùng được.
- `ELSE 0` giúp quý trống ra `0.00` thay vì `NULL`.

| Vùng | Q1 | Q2 | Q3 | Q4 |
| --- | --- | --- | --- | --- |
| Central | 0.00 | 5.10 | 0.00 | 395.70 |
| North | 23.80 | 0.00 | 171.20 | 0.00 |
| South | 0.00 | 42.70 | 61.30 | 0.00 |

Dữ liệu mẫu cố ý có một lần đo cuối tháng 12/2024 ở Hà Nội và một lần đầu tháng 1/2026 ở Huế. Quên lọc năm thì North Q1 và Central Q1 sẽ sai.

## Advanced, dạng 2: tổng hợp hai tầng

Bài luyện: bãi đỗ xe có bảng `parking_log (event_time, plate)`, mỗi dòng là một lần xe vào hoặc ra. Mỗi ngày một xe vào một lần, ra một lần. Bãi tính phí cuối tuần theo giờ, **mỗi ngày làm tròn lên**: đỗ 45 phút tính 1 giờ, 185 phút tính 4 giờ. Với mỗi biển số, tính tổng giờ tính phí vào thứ Bảy và Chủ nhật, sắp xếp giảm dần.

Câu này cần tổng hợp hai tầng: tính giờ từng ngày, làm tròn, rồi mới cộng.

```sql
SELECT plate, SUM(billed_hours) AS weekend_hours
FROM (
    SELECT plate,
           DATE(event_time) AS park_date,
           CEIL(TIMESTAMPDIFF(MINUTE, MIN(event_time), MAX(event_time)) / 60) AS billed_hours
    FROM parking_log
    WHERE DAYOFWEEK(event_time) IN (1, 7)
    GROUP BY plate, DATE(event_time)
) AS daily
GROUP BY plate
ORDER BY weekend_hours DESC;
```

Tầng trong: `DAYOFWEEK` trả 1 cho Chủ nhật và 7 cho thứ Bảy. Mỗi nhóm (xe, ngày) có `MIN` là giờ vào, `MAX` là giờ ra. Lấy số phút rồi `CEIL(... / 60)` để làm tròn lên theo từng ngày.

Tầng ngoài cộng các số nguyên đó theo biển số.

| Biển số | Ngày | Phút | Giờ tính phí |
| --- | --- | --- | --- |
| 29A-123 | T7 07/06/2025 | 185 | 4 |
| 29A-123 | CN 08/06/2025 | 60 | 1 |
| 29A-123 | T7 14/06/2025 | 45 | 1 |
| 51G-888 | T7 07/06/2025 | 525 | 9 |
| 51G-888 | CN 15/06/2025 | 121 | 3 |

Kết quả: `51G-888 | 12`, `29A-123 | 6`. Các ngày thứ Hai và thứ Tư trong dữ liệu mẫu bị `WHERE` loại.

Nếu gộp một tầng, cộng tổng phút rồi mới làm tròn, 29A-123 chỉ ra `CEIL(290 / 60) = 5` và 51G-888 ra 11. Đề yêu cầu làm tròn theo từng ngày, nên phải tách hai tầng. Có đề làm tròn xuống thay vì lên (`TIMESTAMPDIFF(HOUR, ...)` cắt phần lẻ sẵn), nhưng cấu trúc hai tầng giữ nguyên.

:::advanced
### Nhiều lượt vào ra trong một ngày: window function

Nếu một xe vào ra nhiều lần trong ngày, `MIN`/`MAX` sẽ tính cả khoảng thời gian xe đã rời bãi. Khi đó phải ghép từng cặp vào/ra. MySQL 8 có window function nên làm được gọn:

```sql
WITH ordered AS (
  SELECT plate,
         event_time AS ts,
         DATE(event_time) AS park_date,
         ROW_NUMBER() OVER (
           PARTITION BY plate, DATE(event_time)
           ORDER BY event_time
         ) AS rn
  FROM parking_log
  WHERE DAYOFWEEK(event_time) IN (1, 7)
),
visits AS (
  SELECT plate, park_date, ts AS time_in,
         LEAD(ts) OVER (PARTITION BY plate, park_date ORDER BY ts) AS time_out,
         rn
  FROM ordered
),
per_day AS (
  SELECT plate, park_date,
         SUM(TIMESTAMPDIFF(MINUTE, time_in, time_out)) AS total_minutes
  FROM visits
  WHERE rn % 2 = 1          -- odd rows are entries, the next row is the exit
  GROUP BY plate, park_date
)
SELECT plate, SUM(CEIL(total_minutes / 60)) AS weekend_hours
FROM per_day
GROUP BY plate
ORDER BY weekend_hours DESC;
```

Giả định ở đây là lượt vào/ra luôn đi thành cặp. Dữ liệu thật hay thiếu một lần quét, nên trong production mình sẽ thêm cột loại sự kiện (`in`/`out`) thay vì đoán theo thứ tự.

### Pivot khi số cột không cố định

`SUM(CASE WHEN ...)` chỉ hợp khi biết trước các cột (bốn quý). Nếu cột là danh sách động, ví dụ mỗi tháng trong một khoảng do người dùng chọn, MySQL không có `PIVOT` như SQL Server. Lựa chọn thường gặp:

- Trả dữ liệu dạng dài (`region, quarter, total`) và xoay ở tầng ứng dụng. Mình chọn cách này khi kết quả đi thẳng ra frontend vẽ biểu đồ.
- Sinh câu SQL động bằng `GROUP_CONCAT` rồi `PREPARE`/`EXECUTE`. Chạy được, nhưng khó đọc và khó review.

### `GROUP BY` và `ONLY_FULL_GROUP_BY`

Từ MySQL 5.7, `ONLY_FULL_GROUP_BY` bật mặc định. Thử câu này:

```sql
SELECT m.id, m.full_name, COUNT(*)
FROM session x JOIN mentor m ON x.mentor_id = m.id
GROUP BY m.id;
```

MySQL cho qua, vì nó nhận ra `full_name` phụ thuộc hàm vào khóa chính `m.id`. Nhưng khi nhóm theo một cột không phải khóa, hoặc qua subquery, cùng kiểu câu này sẽ báo lỗi. Nên mình vẫn liệt kê đủ cột trong `GROUP BY`: an toàn trên nhiều database hơn, và người đọc không phải đoán.
:::

## Checklist mình dùng trước khi bấm Submit

Thứ tự xử lý logic của một câu `SELECT` giải thích phần lớn lỗi mình từng mắc:

| Bước | Vai trò | Ví dụ trong bài |
| --- | --- | --- |
| `FROM` / `JOIN` | Chọn nguồn, nối bảng | `ON m.member_id = l.member_id` |
| `WHERE` | Lọc từng dòng | `books_borrowed >= 10` |
| `GROUP BY` | Gom theo đơn vị báo cáo | `plate, DATE(event_time)` |
| `HAVING` | Lọc nhóm sau khi tổng hợp | `COUNT(*) >= 3` |
| `SELECT` | Tính và chọn cột | `SUM(mm)` |
| `ORDER BY` | Sắp xếp kết quả cuối | `revenue DESC` |

`ORDER BY` chạy sau `SELECT`, nên dùng được alias `revenue`. `WHERE` chạy trước, nên không dùng được.

Và danh sách kiểm tra nhanh:

1. Đúng số cột, đúng thứ tự cột, không thừa cột debug.
2. JOIN đúng khóa. JOIN sai làm nhân bản dòng, `SUM` và `COUNT` tăng mà không báo lỗi gì.
3. `>` hay `>=`, `ASC` hay `DESC`, đọc lại đề từng chữ.
4. `GROUP BY` đúng đơn vị báo cáo. Lọc dòng dùng `WHERE`, lọc nhóm dùng `HAVING`.
5. Làm tròn ở bước cuối, đúng số chữ số, đúng chiều (lên hay xuống). Kiểm tra ranh giới ngày, tháng, năm.
6. Chạy dữ liệu mẫu, rồi tự nghĩ thêm trường hợp biên: nhóm rỗng, giá trị `NULL`, hai giá trị bằng nhau.
7. Nếu output mẫu trông như sai, đọc lại đề trước. Đừng thêm một điều kiện chỉ để khớp mẫu, nó gần như chắc chắn sai với test ẩn.

## Tự luyện thêm

Mỗi bài trên đổi một chi tiết là thành bài mới:

| Biến thể | Hướng giải |
| --- | --- |
| Mượn trên 10 cuốn, xếp số cuốn giảm dần | Đổi `>=` thành `>`, thêm `ORDER BY l.books_borrowed DESC` |
| Cặp mentor và học viên có đúng 2 buổi | `HAVING COUNT(*) = 2` |
| Tổng doanh thu từng vùng | Bỏ `menu_item` khỏi `GROUP BY`, vẫn `SUM(line_amount)` |
| Lượng mưa theo từng tháng | `MONTH(measured_at)` với 12 cột `SUM(CASE WHEN ...)` |
| Chỉ tính phí Chủ nhật, làm tròn xuống | `DAYOFWEEK(...) = 1` và `FLOOR` thay cho `CEIL` |

## Dữ liệu mẫu để tự chạy

Script dưới đây tạo đủ bảng và dữ liệu cho cả sáu bài. Các bảng kết quả ở trên được tính từ đúng dữ liệu này. Dán vào MySQL 8 (hoặc một sandbox online như DB Fiddle) rồi chạy từng query, hoặc tự viết trước rồi so kết quả.

```sql
-- Basic 1
CREATE TABLE members (member_id INT PRIMARY KEY, name VARCHAR(64), branch VARCHAR(32));
CREATE TABLE monthly_loans (member_id INT PRIMARY KEY, books_borrowed INT);
INSERT INTO members VALUES (1,'An','Hanoi'),(2,'Binh','Hue'),(3,'Chi','Hanoi'),(4,'Dung','Hanoi');
INSERT INTO monthly_loans VALUES (1,12),(2,15),(3,10),(4,7);

-- Basic 2
CREATE TABLE midterm (student_code VARCHAR(8) PRIMARY KEY, score INT);
CREATE TABLE final_exam (student_code VARCHAR(8) PRIMARY KEY, score INT);
INSERT INTO midterm VALUES ('S03',72),('S01',65),('S04',80),('S02',90);
INSERT INTO final_exam VALUES ('S03',72),('S01',78),('S04',85),('S02',84);

-- Intermediate 1
CREATE TABLE mentor (id INT PRIMARY KEY, full_name VARCHAR(64), is_active INT);
CREATE TABLE student (id INT PRIMARY KEY, student_name VARCHAR(64));
CREATE TABLE session (id INT PRIMARY KEY, mentor_id INT, student_id INT);
INSERT INTO mentor VALUES (1,'Lan',1),(2,'Minh',1),(3,'Nga',0);
INSERT INTO student VALUES (1,'Phong'),(2,'Quan'),(3,'Thao'),(4,'Vy');
INSERT INTO session VALUES (1,1,2),(2,3,4),(3,1,2),(4,2,1),(5,3,4),
  (6,1,3),(7,3,4),(8,2,1),(9,1,2),(10,2,3);

-- Intermediate 2
CREATE TABLE region (id INT PRIMARY KEY, region_name VARCHAR(32));
CREATE TABLE store (id INT PRIMARY KEY, store_name VARCHAR(64), region_id INT);
CREATE TABLE orders (id INT PRIMARY KEY, store_id INT, order_total DECIMAL(8,2));
CREATE TABLE menu_item (id INT PRIMARY KEY, item_name VARCHAR(64), current_price DECIMAL(8,2));
CREATE TABLE order_item (id INT PRIMARY KEY, order_id INT, menu_item_id INT,
  quantity INT, unit_price DECIMAL(8,2), line_amount DECIMAL(8,2));
INSERT INTO region VALUES (1,'North'),(2,'Central'),(3,'South');
INSERT INTO store VALUES (1,'Hoan Kiem',1),(2,'Cau Giay',1),(3,'Hai Chau',2),
  (4,'District 1',3),(5,'Thu Duc',3);
INSERT INTO orders VALUES (1,1,13.50),(2,2,9.60),(3,3,8.75),(4,4,19.20),(5,5,6.40),(6,1,7.00);
INSERT INTO menu_item VALUES (1,'Phin Coffee',2.50),(2,'Salted Coffee',3.20),
  (3,'Coconut Coffee',3.50),(4,'Peach Tea',2.80);
INSERT INTO order_item VALUES (1,1,1,3,2.50,7.50),(2,1,4,2,3.00,6.00),(3,2,2,3,3.20,9.60),
  (4,3,3,2,3.50,7.00),(5,3,1,1,1.75,1.75),(6,4,2,4,3.20,12.80),(7,4,1,2,3.20,6.40),
  (8,5,2,2,3.20,6.40),(9,6,3,2,3.50,7.00);

-- Advanced 1
CREATE TABLE stations (code VARCHAR(8), name VARCHAR(64), region VARCHAR(32));
CREATE TABLE rainfall (station_code VARCHAR(8), measured_at VARCHAR(19), mm DECIMAL(8,2));
INSERT INTO stations VALUES ('HN01','Lang','North'),('HP01','Phu Lien','North'),
  ('DN01','Da Nang','Central'),('HU01','Hue','Central'),('SG01','Tan Son Nhat','South');
INSERT INTO rainfall VALUES
  ('HN01','2024-12-28 06:00:00',12.4),('HN01','2025-02-14 07:00:00',8.2),
  ('HP01','2025-03-30 18:00:00',15.6),('HN01','2025-07-21 15:00:00',96.3),
  ('HP01','2025-08-02 16:00:00',74.9),('DN01','2025-10-15 03:00:00',210.5),
  ('HU01','2025-11-03 22:00:00',185.2),('DN01','2025-04-09 11:00:00',5.1),
  ('SG01','2025-06-18 14:00:00',42.7),('SG01','2025-09-25 17:00:00',61.3),
  ('HU01','2026-01-05 09:00:00',33.0),('SG01','2025-01-20 10:00:00',0.0);

-- Advanced 2
CREATE TABLE parking_log (event_time DATETIME, plate VARCHAR(16));
INSERT INTO parking_log VALUES
  ('2025-06-07 08:10:00','29A-123'),('2025-06-07 11:15:00','29A-123'),
  ('2025-06-08 09:00:00','29A-123'),('2025-06-08 10:00:00','29A-123'),
  ('2025-06-09 08:00:00','29A-123'),('2025-06-09 17:00:00','29A-123'),
  ('2025-06-14 13:20:00','29A-123'),('2025-06-14 14:05:00','29A-123'),
  ('2025-06-07 07:55:00','51G-888'),('2025-06-07 16:40:00','51G-888'),
  ('2025-06-11 09:00:00','51G-888'),('2025-06-11 18:00:00','51G-888'),
  ('2025-06-15 10:30:00','51G-888'),('2025-06-15 12:31:00','51G-888');
```

## Ba chứng chỉ có đáng không

Với mình thì có, vì mục tiêu rất cụ thể: chứng minh mình viết được SQL không cần ORM. Thi miễn phí, và mỗi chứng chỉ có link xác thực để gắn vào CV.

Nó không thay được kinh nghiệm thiết kế schema, đánh index hay đọc `EXPLAIN` trên dữ liệu thật. Phần đó phải luyện tiếp bằng dự án thật. Nhưng sau sáu dạng bài này, mình đọc một câu query bốn, năm bảng JOIN mà không còn ngại nữa.
