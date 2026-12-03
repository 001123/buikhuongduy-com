---
title: "Chứng chỉ SQL HackerRank: lời giải 6 bài từ Basic đến Advanced"
seoTitle: "Chứng chỉ SQL HackerRank: lời giải 3 cấp độ"
description: "Ghi chép sau khi lấy đủ ba chứng chỉ SQL của HackerRank (Basic, Intermediate, Advanced): sáu dạng bài đã gặp, lời giải MySQL, cách đối chiếu với dữ liệu mẫu và những bẫy dễ mất điểm."
pubDate: 2026-12-03T12:00:00+07:00
tags: [sql, mysql, hackerrank, certification, interview]
---

:::tldr
- HackerRank có ba chứng chỉ SQL: **Basic, Intermediate, Advanced**. Mỗi bài thi mình gặp có hai câu, chấm tự động bằng bộ test ẩn.
- **Basic:** `INNER JOIN` hai bảng theo khóa chính rồi lọc bằng `WHERE`. Bẫy là `>` với `>=` và `AND` với `OR`.
- **Intermediate:** nối 3–5 bảng, `GROUP BY` đúng đơn vị báo cáo, lọc nhóm bằng `HAVING`, `SUM` rồi `ROUND`.
- **Advanced:** báo cáo xoay cột bằng `SUM(CASE WHEN ...)`, và tổng hợp hai tầng (tính theo ngày trước, cộng theo người sau).
- Trước khi nộp: đúng số cột, đúng thứ tự sắp xếp, JOIN không nhân bản dòng, làm tròn đúng chỗ. Chạy dữ liệu mẫu, nhưng đừng sửa logic chỉ để khớp một mẫu sai.
:::

Làm frontend lâu năm, phần lớn SQL mình đụng tới đều đi qua ORM. Giờ mình nhắm cả vị trí Fullstack, nên muốn có một bằng chứng cụ thể là mình viết SQL tay được. HackerRank có sẵn ba chứng chỉ SQL miễn phí, thi online, chấm tự động. Mình thi lần lượt cả ba và đều đạt.

Bài này ghi lại sáu câu mình gặp (hai câu mỗi cấp độ), lời giải MySQL, và cách mình kiểm tra lời giải với dữ liệu mẫu trước khi bấm nộp. Đề được tóm tắt lại bằng lời của mình. Lời giải đã khớp dữ liệu mẫu, còn bộ test ẩn thì HackerRank không công bố.

Chọn **TL;DR** ở trên nếu chỉ cần ôn nhanh. **Mở rộng** có thêm phần window function và vài biến thể khó hơn.

## Bài thi trông như thế nào

Mỗi bài thi có giới hạn thời gian, làm trên trình duyệt, chọn được dialect (mình chọn MySQL). Mỗi câu cho schema, vài dòng dữ liệu mẫu và output mong đợi. Bấm **Run** để chạy với dữ liệu mẫu, bấm **Submit** để chấm với bộ test ẩn.

Điều mình rút ra sau câu đầu tiên: output phải khớp từng cột và từng dòng. Thừa một cột debug hay sai chiều sắp xếp là trượt test, dù logic đúng.

## Basic 1: nhân viên HR được thưởng từ 5.000

Hai bảng `employee_information (employee_ID, name, division)` và `last_quarter_bonus (employee_ID, bonus)`, cùng khóa chính `employee_ID`. Cần ID và tên của nhân viên phòng HR có thưởng quý trước **từ 5.000 trở lên**.

```sql
SELECT e.employee_ID, e.name
FROM employee_information AS e
INNER JOIN last_quarter_bonus AS b
    ON e.employee_ID = b.employee_ID
WHERE e.division = 'HR'
  AND b.bonus >= 5000;
```

Đối chiếu dữ liệu mẫu:

| ID | Tên | Phòng | Thưởng | Chọn? |
| --- | --- | --- | --- | --- |
| 1 | Julia | HR | 2000 | Không |
| 2 | Samantha | Tech | 5500 | Không |
| 3 | Richard | HR | 6240 | Có |

Hai chỗ dễ sai. Viết `OR` sẽ kéo cả người ngoài HR có thưởng cao. Viết `>` sẽ bỏ sót người được đúng 5.000. Đề ghi "5000 dollars or more", nghĩa là `>=`.

## Basic 2: cổ phiếu có lời

Hai bảng `price_today` và `price_tomorrow`, cùng cấu trúc `(stock_code, price)`. Cổ phiếu "có lời" khi giá dự đoán ngày mai **lớn hơn hẳn** giá hôm nay. Trả về mã, sắp xếp tăng dần.

```sql
SELECT t.stock_code
FROM price_today AS t
INNER JOIN price_tomorrow AS p
    ON t.stock_code = p.stock_code
WHERE p.price > t.price
ORDER BY t.stock_code ASC;
```

| Mã | Hôm nay | Ngày mai | Chênh lệch | Chọn? |
| --- | --- | --- | --- | --- |
| TITAN | 560 | 750 | 190 | Có |
| MRF | 950 | 800 | -150 | Không |
| GOOGL | 200 | 210 | 10 | Có |

Kết quả: `GOOGL`, `TITAN`. Đề dùng chữ "strictly greater", nên giá bằng nhau không tính. Không cần `DISTINCT` vì `stock_code` là khóa chính ở cả hai bảng, JOIN không thể nhân bản dòng.

Hai câu Basic chỉ kiểm tra JOIN và WHERE. Cái khó nằm ở việc đọc đề đủ kỹ.

## Intermediate 1: cặp nhân viên và khách hàng liên hệ nhiều lần

Ba bảng: `user_account` (nhân viên), `customer` (khách hàng) và `contact`, mỗi dòng `contact` là một lần liên hệ, có `user_account_id` và `customer_id`. Cần tìm các cặp (nhân viên, khách hàng) đã liên hệ **hơn một lần**. Xuất ID, tên, họ nhân viên, ID và tên khách hàng, số lần liên hệ. Sắp xếp theo ID nhân viên.

```sql
SELECT u.id, u.first_name, u.last_name,
       c.id, c.customer_name,
       COUNT(*) AS contact_count
FROM contact AS ct
JOIN user_account AS u ON ct.user_account_id = u.id
JOIN customer AS c ON ct.customer_id = c.id
GROUP BY u.id, u.first_name, u.last_name,
         c.id, c.customer_name
HAVING COUNT(*) > 1
ORDER BY u.id ASC;
```

Đơn vị báo cáo là **một cặp**, nên nhóm theo cả `u.id` và `c.id`. Mình thêm các cột tên vào `GROUP BY` vì MySQL bật `ONLY_FULL_GROUP_BY` sẽ báo lỗi nếu `SELECT` có cột không nằm trong nhóm.

`HAVING` lọc sau khi đếm. `WHERE COUNT(*) > 1` không chạy được vì `WHERE` lọc từng dòng, lúc đó chưa có gì để đếm.

Trong 11 dòng `contact` mẫu, chỉ cặp (4, 7) xuất hiện hai lần (contact 1 và 10). Kết quả là một dòng: `4 | Alex | Ferguson | 7 | Natural Cosmetics | 2`.

Một chi tiết nhỏ: Alex có `is_active = 0`. Đề không nói gì về trạng thái, nên mình không lọc. Thêm điều kiện đề không yêu cầu là cách nhanh nhất để trượt test ẩn.

## Intermediate 2: doanh số theo thành phố và sản phẩm

Năm bảng: `city`, `customer`, `invoice`, `invoice_item`, `product`. Với mỗi cặp thành phố và sản phẩm có giao dịch, trả về tên thành phố, tên sản phẩm, tổng tiền làm tròn 2 chữ số. Sắp xếp tổng tiền giảm dần, rồi tên thành phố, tên sản phẩm tăng dần.

Đường đi của dữ liệu: `invoice_item → invoice → customer → city`, và `invoice_item → product` để lấy tên.

```sql
SELECT ci.city_name, p.product_name,
       ROUND(SUM(ii.line_total_price), 2) AS total_amount
FROM invoice_item AS ii
JOIN invoice AS i ON ii.invoice_id = i.id
JOIN customer AS c ON i.customer_id = c.id
JOIN city AS ci ON c.city_id = ci.id
JOIN product AS p ON ii.product_id = p.id
GROUP BY ci.id, ci.city_name, p.id, p.product_name
ORDER BY total_amount DESC,
         ci.city_name ASC, p.product_name ASC;
```

Mình bắt đầu từ `invoice_item` vì đó là bảng có đúng độ chi tiết cần: mỗi dòng một sản phẩm, kèm số tiền thực bán. Đề có hai cột dễ dùng nhầm:

- `invoice.total_price` là tổng cả hóa đơn. Cộng nó theo sản phẩm sẽ tính trùng, vì một hóa đơn có nhiều sản phẩm.
- `product.current_price` là giá hiện tại, có thể khác giá lúc bán. Dữ liệu mẫu có dòng bán `Silk Pillowcase` với giá 95, trong khi giá hiện tại là 170.

Kết quả mẫu đủ 9 dòng:

| Thành phố | Sản phẩm | Tổng tiền |
| --- | --- | --- |
| Wien | Silk Pillowcase - SLIP | 9500.00 |
| London | Game Of Thrones - URBAN DECAY | 1300.00 |
| London | Capture Youth - DIOR | 1000.00 |
| Berlin | Advanced Night Repair - ESTÉE LAUDER | 950.00 |
| Berlin | Capture Youth - DIOR | 400.00 |
| Hamburg | Silk Pillowcase - SLIP | 360.00 |
| Berlin | Game Of Thrones - URBAN DECAY | 325.00 |
| Wien | Pore-Perfecting Moisturizer - TATCHA | 150.00 |
| London | Healthy Skin - KIEHL'S SINCE 1851 | 136.00 |

Đề nói "for each city-product pair", nhưng ý là các cặp có giao dịch. Đừng `CROSS JOIN` ra mọi tổ hợp thành phố và sản phẩm.

## Advanced 1: báo cáo khối lượng giao dịch theo thuật toán và quý

Hai bảng: `coins (code, name, algorithm)` và `transactions (coin_code, dt, volume)`. Với mỗi thuật toán đào coin, trả về tổng `volume` của từng quý năm 2020 thành bốn cột Q1 đến Q4, 6 chữ số thập phân, sắp xếp theo tên thuật toán.

Bảng kết quả có một dòng mỗi thuật toán và một cột mỗi quý. Đây là pivot, và trong MySQL cách viết gọn nhất là conditional aggregation:

```sql
SELECT c.algorithm,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 1 THEN t.volume ELSE 0 END), 6) AS transactions_Q1,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 2 THEN t.volume ELSE 0 END), 6) AS transactions_Q2,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 3 THEN t.volume ELSE 0 END), 6) AS transactions_Q3,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 4 THEN t.volume ELSE 0 END), 6) AS transactions_Q4
FROM coins AS c
LEFT JOIN transactions AS t
  ON c.code = t.coin_code
 AND t.dt >= '2020-01-01' AND t.dt < '2021-01-01'
GROUP BY c.algorithm
ORDER BY c.algorithm ASC;
```

Cách đọc: mỗi giao dịch đi qua bốn `CASE`, chỉ một `CASE` trả về `volume`, ba cái còn lại trả về 0. `SUM` cộng theo cột, nên mỗi giao dịch rơi đúng vào cột quý của nó.

Vài quyết định trong câu này:

- **Nhóm theo `algorithm`**, không theo `coin_code`. DOGE và LTC cùng dùng Scrypt nên phải gộp chung một dòng. Ví dụ Scrypt Q3 = 8027.924009 (DOGE) + 1079.398703 (LTC) = 9107.322712.
- **Lọc năm trong `ON`**, không trong `WHERE`. Với `LEFT JOIN`, đặt điều kiện vào `WHERE` sẽ loại mất thuật toán không có giao dịch năm 2020, biến nó thành `INNER JOIN`.
- **So sánh theo khoảng** `>= '2020-01-01' AND < '2021-01-01'` thay vì `YEAR(dt) = 2020`. Cột `dt` là chuỗi dạng `YYYY-MM-DD HH:MM:SS`, so sánh chuỗi vẫn đúng thứ tự thời gian, và không bọc cột trong hàm thì index còn dùng được.
- `ELSE 0` giúp quý trống ra `0.000000` thay vì `NULL`.

| Thuật toán | Q1 | Q2 | Q3 | Q4 |
| --- | --- | --- | --- | --- |
| Ethash | 0.000000 | 14009.989638 | 0.000000 | 0.000000 |
| RandomX | 0.000000 | 0.000000 | 0.000000 | 1989.514313 |
| Scrypt | 9425.745465 | 0.000000 | 9107.322712 | 0.000000 |
| SHA-256 | 0.000000 | 7165.438963 | 971.325293 | 9776.150048 |

Dữ liệu mẫu có cả giao dịch năm 2019 và 2021. Quên lọc năm thì Scrypt Q4 sẽ cộng thêm mấy giao dịch DOGE tháng 11, 12 năm 2019.

## Advanced 2: số giờ làm cuối tuần

Một bảng `attendance (timestamp, emp_id)`, mỗi dòng là một lần vào hoặc ra. Với mỗi nhân viên, tính tổng số giờ làm vào thứ Bảy và Chủ nhật. Số giờ **mỗi ngày** chỉ lấy phần nguyên: 00:45 đến 10:45 là 10 giờ, 00:46 đến 10:45 là 9 giờ. Sắp xếp giảm dần theo số giờ.

Câu này cần tổng hợp hai tầng: tính giờ từng ngày, cắt phần lẻ, rồi mới cộng.

```sql
SELECT emp_id, SUM(daily_hours) AS work_hours
FROM (
    SELECT emp_id,
           DATE(`timestamp`) AS work_date,
           TIMESTAMPDIFF(HOUR, MIN(`timestamp`), MAX(`timestamp`)) AS daily_hours
    FROM attendance
    WHERE DAYOFWEEK(`timestamp`) IN (1, 7)
    GROUP BY emp_id, DATE(`timestamp`)
) AS daily_attendance
GROUP BY emp_id
ORDER BY work_hours DESC;
```

Tầng trong: `DAYOFWEEK` trả 1 cho Chủ nhật và 7 cho thứ Bảy. Mỗi nhóm (nhân viên, ngày) có `MIN` là giờ vào, `MAX` là giờ ra. `TIMESTAMPDIFF(HOUR, ...)` trả số giờ nguyên đã trôi qua, nên 08:36 đến 17:40 cho 9, không phải 9,07.

Tầng ngoài cộng các số nguyên đó theo nhân viên.

Nếu gộp một tầng, tính tổng phút cả tháng rồi chia 60, kết quả sẽ lớn hơn vì phần lẻ của các ngày cộng dồn lại thành giờ. Đề yêu cầu cắt phần lẻ theo từng ngày, nên phải tách hai tầng.

Câu này có một chỗ đáng chú ý. Dữ liệu mẫu là tháng 7/2021 của nhân viên 747, output mong đợi là `747 | 67`. Mình cộng tay:

| Ngày cuối tuần | Giờ nguyên |
| --- | --- |
| 03, 04, 10, 11 | 9 + 9 + 9 + 8 = 35 |
| 17, 18, 24, 25 | 9 + 8 + 8 + 7 = 32 |
| 31 (thứ Bảy, 08:01–17:54) | 9 |
| Tổng | 76 |

Phần giải thích của đề chỉ cộng tám ngày đầu, ra 67, và bỏ qua ngày 31. Query đúng logic sẽ trả 76. Mình giữ nguyên query, không thêm điều kiện loại ngày 31 cho khớp mẫu. Một điều kiện viết riêng cho dữ liệu mẫu gần như chắc chắn sai với bộ test ẩn.

:::advanced
### Cùng bài, viết bằng window function

Nếu một ngày có nhiều phiên (vào, ra ăn trưa, vào lại, về), `MIN`/`MAX` sẽ tính cả giờ nghỉ. Khi đó phải ghép từng cặp vào/ra. MySQL 8 có window function nên làm được gọn:

```sql
WITH ordered AS (
  SELECT emp_id,
         `timestamp` AS ts,
         DATE(`timestamp`) AS work_date,
         ROW_NUMBER() OVER (
           PARTITION BY emp_id, DATE(`timestamp`)
           ORDER BY `timestamp`
         ) AS rn
  FROM attendance
  WHERE DAYOFWEEK(`timestamp`) IN (1, 7)
),
sessions AS (
  SELECT emp_id, work_date, ts AS time_in,
         LEAD(ts) OVER (PARTITION BY emp_id, work_date ORDER BY ts) AS time_out,
         rn
  FROM ordered
),
daily AS (
  SELECT emp_id, work_date,
         TIMESTAMPDIFF(MINUTE, time_in, time_out) AS minutes
  FROM sessions
  WHERE rn % 2 = 1          -- dòng lẻ là giờ vào, dòng kế tiếp là giờ ra
)
SELECT emp_id, SUM(FLOOR(total_minutes / 60)) AS work_hours
FROM (
  SELECT emp_id, work_date, SUM(minutes) AS total_minutes
  FROM daily
  GROUP BY emp_id, work_date
) AS per_day
GROUP BY emp_id
ORDER BY work_hours DESC;
```

Giả định ở đây là bản ghi vào/ra luôn đi thành cặp. Dữ liệu thật hay thiếu một lần quẹt thẻ, nên trong production mình sẽ thêm cột loại sự kiện (`in`/`out`) thay vì đoán theo thứ tự.

### Pivot khi số cột không cố định

`SUM(CASE WHEN ...)` chỉ hợp khi biết trước các cột (bốn quý). Nếu cột là danh sách động, ví dụ mỗi tháng trong một khoảng do người dùng chọn, MySQL không có `PIVOT` như SQL Server. Lựa chọn thường gặp:

- Trả dữ liệu dạng dài (`algorithm, quarter, total`) và xoay ở tầng ứng dụng. Mình chọn cách này khi kết quả đi thẳng ra frontend vẽ biểu đồ.
- Sinh câu SQL động bằng `GROUP_CONCAT` rồi `PREPARE`/`EXECUTE`. Chạy được, nhưng khó đọc và khó review.

### `GROUP BY` và `ONLY_FULL_GROUP_BY`

Từ MySQL 5.7, `ONLY_FULL_GROUP_BY` bật mặc định. Thử câu này:

```sql
SELECT u.id, u.first_name, COUNT(*)
FROM contact ct JOIN user_account u ON ct.user_account_id = u.id
GROUP BY u.id;
```

MySQL cho qua, vì nó nhận ra `first_name` phụ thuộc hàm vào khóa chính `u.id`. Nhưng khi nhóm theo một cột không phải khóa, hoặc qua subquery, cùng kiểu câu này sẽ báo lỗi. Nên mình vẫn liệt kê đủ cột trong `GROUP BY`: an toàn trên nhiều database hơn, và người đọc không phải đoán.
:::

## Checklist mình dùng trước khi bấm Submit

Thứ tự xử lý logic của một câu `SELECT` giải thích phần lớn lỗi mình từng mắc:

| Bước | Vai trò | Ví dụ trong bài |
| --- | --- | --- |
| `FROM` / `JOIN` | Chọn nguồn, nối bảng | `ON e.employee_ID = b.employee_ID` |
| `WHERE` | Lọc từng dòng | `bonus >= 5000` |
| `GROUP BY` | Gom theo đơn vị báo cáo | `emp_id, work_date` |
| `HAVING` | Lọc nhóm sau khi tổng hợp | `COUNT(*) > 1` |
| `SELECT` | Tính và chọn cột | `SUM(volume)` |
| `ORDER BY` | Sắp xếp kết quả cuối | `total_amount DESC` |

`ORDER BY` chạy sau `SELECT`, nên dùng được alias `total_amount`. `WHERE` chạy trước, nên không dùng được.

Và danh sách kiểm tra nhanh:

1. Đúng số cột, đúng thứ tự cột, không thừa cột debug.
2. JOIN đúng khóa. JOIN sai làm nhân bản dòng, `SUM` và `COUNT` tăng mà không báo lỗi gì.
3. `>` hay `>=`, `ASC` hay `DESC`, đọc lại đề từng chữ.
4. `GROUP BY` đúng đơn vị báo cáo. Lọc dòng dùng `WHERE`, lọc nhóm dùng `HAVING`.
5. Làm tròn ở bước cuối, đúng số chữ số. Kiểm tra ranh giới ngày, tháng, năm.
6. Chạy dữ liệu mẫu, rồi tự nghĩ thêm trường hợp biên: nhóm rỗng, giá trị `NULL`, hai giá bằng nhau.

## Tự luyện thêm

Mỗi bài trên đổi một chi tiết là thành bài mới. Mình dùng mấy biến thể này để ôn:

| Biến thể | Hướng giải |
| --- | --- |
| Thưởng HR trên 5.000, xếp thưởng giảm dần | Đổi `>=` thành `>`, thêm `ORDER BY b.bonus DESC` |
| Cặp liên hệ từ 3 lần trở lên | `HAVING COUNT(*) >= 3` |
| Tổng doanh thu từng thành phố | Bỏ `product` khỏi `GROUP BY`, vẫn `SUM(line_total_price)` |
| Báo cáo coin theo từng tháng | `MONTH(dt)` với 12 cột `SUM(CASE WHEN ...)` |
| Chỉ tính giờ làm Chủ nhật | `DAYOFWEEK(...) = 1` |

## Ba chứng chỉ có đáng không

Với mình thì có, vì mục tiêu rất cụ thể: chứng minh mình viết được SQL không cần ORM. Thi miễn phí, và mỗi chứng chỉ có link xác thực để gắn vào CV.

Nó không thay được kinh nghiệm thiết kế schema, đánh index hay đọc `EXPLAIN` trên dữ liệu thật. Phần đó phải luyện tiếp bằng dự án thật. Nhưng sau sáu bài này, mình đọc một câu query bốn, năm bảng JOIN mà không còn ngại nữa.
