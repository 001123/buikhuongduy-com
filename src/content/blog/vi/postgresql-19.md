---
title: "PostgreSQL 19 có gì mới? Những thay đổi đáng chú ý cho dev và vận hành"
seoTitle: "PostgreSQL 19 có gì mới? REPACK, WAIT FOR LSN, DO SELECT"
description: "Tóm tắt PostgreSQL 19: REPACK (CONCURRENTLY) dọn table bloat không chặn đọc ghi, WAIT FOR LSN cho read-your-writes trên standby, INSERT ... ON CONFLICT DO SELECT, COPY ra JSON, window function hỗ trợ IGNORE NULLS, pg_plan_advice/pg_stash_advice, bật logical replication không cần restart, cùng loạt cải thiện hiệu năng và thay đổi mặc định."
pubDate: 2026-12-13T00:25:00+07:00
category: devops
tags: [postgresql, database, sql, release]
---

:::tldr
- **PostgreSQL 19** phát hành ngày 19/11/2026.
- **`REPACK (CONCURRENTLY)`** dọn table bloat và sắp xếp lại bảng theo index mà vẫn cho đọc/ghi bình thường, thay cho `VACUUM FULL` và `CLUSTER`.
- **`INSERT ... ON CONFLICT DO SELECT`** xử lý mẫu "get or create" trong một câu SQL duy nhất.
- **`WAIT FOR LSN`** giúp session đọc trên standby chờ WAL chạy tới đúng điểm vừa ghi ở primary (read-your-writes).
- **`pg_plan_advice`** và **`pg_stash_advice`** cho phép cố định query plan theo `query_id` mà không cần sửa code ứng dụng.
- Bật **logical replication** không cần restart khi `wal_level = replica`, đồng bộ được cả `SEQUENCE`, và `FOR ALL TABLES` có thêm mệnh đề `EXCEPT`.
- `COPY ... TO` xuất thẳng JSON (`FORMAT json`, `FORCE_ARRAY`); 5 hàm window hỗ trợ `IGNORE NULLS`; `random()` sinh được `date` và `timestamp`.
- Bulk insert có foreign key nhanh hơn gần 2 lần trong thử nghiệm; worker của Async I/O tự co giãn (`io_min_workers`, `io_max_workers`); planner chuyển `NOT IN` sang anti-join và gộp sớm (eager aggregation) trước khi join.
- Đổi mặc định quan trọng: tắt **`jit`**, đổi nén TOAST mặc định sang **`lz4`**, cảnh báo khi dùng mật khẩu MD5, bỏ RADIUS, và thêm TLS SNI qua `pg_hosts.conf`.
:::

Ngày 19/11/2026, PostgreSQL Global Development Group phát hành [PostgreSQL 19](https://www.postgresql.org/about/news/postgresql-19-released-3449/). Bản này chạm trúng khá nhiều chuyện hay gặp khi chạy Postgres thật: bảng phình vì bloat nhưng khó chạy `VACUUM FULL`, đọc replica bị lệch dữ liệu vừa ghi, query plan đột nhiên đổi sang chậm, hay chuyện viết "get or create" vốn hay phải đi đường vòng.

Mình đọc qua thông báo phát hành và tài liệu chính thức của bản 19, lọc lại những thay đổi dễ chạm tới hằng ngày nhất. Phần đầu dành cho code SQL và app dev, phần sau đi vào replication, vận hành và các mặc định mới cần để ý trước khi nâng cấp.

## `INSERT ... ON CONFLICT DO SELECT`: get-or-create trong một lượt query

Đây là thứ mình thấy dev ứng dụng sẽ dùng nhiều nhất. Trước bản 19, khi muốn "thêm nếu chưa có, có rồi thì trả về dòng đang tồn tại", ai dùng Postgres cũng từng vướng ở `ON CONFLICT DO NOTHING RETURNING *`. Nếu bị trùng khóa, câu đó trả về 0 dòng.

Thế là phải chọn một trong hai cách lách: hoặc chạy thêm một câu `SELECT` phía sau (tốn thêm một vòng mạng và dễ đụng race condition), hoặc viết `ON CONFLICT (...) DO UPDATE SET col = EXCLUDED.col RETURNING *` để ép nó trả dữ liệu. Cách sau ghi thêm WAL, tạo dead tuple và kích hoạt trigger `UPDATE` dù chẳng sửa gì thật.

PostgreSQL 19 thêm `DO SELECT`:

```sql
-- Tạo tag mới nếu chưa có, trùng slug thì trả về dòng cũ
INSERT INTO tags (slug, label)
VALUES ('postgresql', 'PostgreSQL')
ON CONFLICT (slug) DO SELECT
RETURNING *;
```

Nếu sau đó bạn cần khóa dòng vừa tìm thấy trong cùng transaction để cập nhật tiếp, thêm `FOR UPDATE` (hoặc `NO KEY UPDATE`, `SHARE`, `KEY SHARE`) ngay sau `DO SELECT`:

```sql
INSERT INTO wallets (user_id, balance)
VALUES (42, 0)
ON CONFLICT (user_id) DO SELECT FOR UPDATE
RETURNING id, balance;
```

Mệnh đề `WHERE` cũng dùng được ở đây (ví dụ `ON CONFLICT (id) DO SELECT WHERE d.name != EXCLUDED.name`), giống cách lọc của `DO UPDATE`.

## Tiện ích SQL mới: `COPY` ra JSON, `IGNORE NULLS`, `random()` cho ngày giờ

Bản 19 bổ sung vài món nhỏ giúp câu SQL gọn hơn hẳn, nhất là lúc viết báo cáo hoặc script xuất dữ liệu.

**`COPY ... TO` hỗ trợ `FORMAT json`.** Trước đây muốn xuất bảng ra JSON từ `psql` thường phải bọc `row_to_json()` hoặc kéo qua tool ngoài. Giờ `COPY TO` xuất thẳng mỗi dòng là một JSON object (kiểu NDJSON), hoặc gom cả kết quả vào một mảng duy nhất bằng `FORCE_ARRAY`:

```sql
-- Xuất thành một mảng JSON hợp lệ
COPY (SELECT id, email FROM users WHERE active)
TO STDOUT (FORMAT json, FORCE_ARRAY);
```

Lưu ý nhỏ trong tài liệu: `FORMAT json` hiện chỉ áp dụng cho chiều xuất (`COPY TO`). Ngoài ra, cả `NULL` của SQL lẫn giá trị `null` bên trong cột `json`/`jsonb` đều được in ra là `null` nên không phân biệt được hai trường hợp này trong file xuất.

**Window function hỗ trợ `IGNORE NULLS`.** Năm hàm `lead()`, `lag()`, `first_value()`, `last_value()` và `nth_value()` giờ chấp nhận `IGNORE NULLS` hoặc `RESPECT NULLS` (mặc định). Bài toán hay gặp như điền tiếp giá trị gần nhất không rỗng (forward-fill) gọn đi rất nhiều:

```sql
SELECT
  recorded_at,
  last_value(price) IGNORE NULLS OVER (
    PARTITION BY sku
    ORDER BY recorded_at
  ) AS latest_price
FROM price_ticks;
```

Ngoài ra, ngôn ngữ **SQL/JSON path** có thêm các hàm xử lý chuỗi quen thuộc: `lower()`, `upper()`, `replace()`, `split_part()` và `btrim()`. Hàm **`random(min, max)`** cũng đã sinh được giá trị ngẫu nhiên cho `date`, `timestamp` và `timestamptz`, tiện khi tạo dữ liệu giả để test.

## `WAIT FOR LSN`: đọc trên standby thấy ngay dữ liệu vừa ghi

Hệ thống tách đọc/ghi (ghi vào primary, đọc từ async read replica) luôn có một lỗi khó chịu: người dùng vừa tạo bài viết hoặc sửa hồ sơ, trang reload lại gọi vào standby, và dữ liệu mới vẫn chưa thấy đâu vì replica trễ WAL vài chục mili-giây.

PostgreSQL 19 đưa lệnh `WAIT FOR LSN` vào thẳng core để giải bài toán read-your-writes. Luồng chạy khá thẳng:

```mermaid
sequenceDiagram
  participant App
  participant Primary
  participant Standby
  App->>Primary: UPDATE / INSERT rồi COMMIT
  App->>Primary: SELECT pg_current_wal_insert_lsn()
  Primary-->>App: LSN 0/0306EE20
  App->>Standby: WAIT FOR LSN '0/0306EE20' WITH (TIMEOUT '100ms', NO_THROW)
  Standby-->>App: status = success
  App->>Standby: SELECT dữ liệu vừa ghi
```

Ví dụ theo đúng tài liệu Postgres 19:

```sql
-- Trên primary (sau khi transaction ghi đã commit)
UPDATE orders SET status = 'paid' WHERE id = 1001;
SELECT pg_current_wal_insert_lsn();
-- Giả sử trả về: 0/0306EE20

-- Trên standby, chờ WAL được replay tới vị trí đó rồi mới đọc
WAIT FOR LSN '0/0306EE20' WITH (TIMEOUT '100ms', NO_THROW);
SELECT status FROM orders WHERE id = 1001;
```

Mặc định lệnh chạy ở chế độ `standby_replay` (chờ áp dụng dữ liệu xong). Bạn cũng có thể đổi `MODE` sang `standby_write`, `standby_flush` hoặc `primary_flush` tùy mức đảm bảo cần thiết. Nếu thêm `NO_THROW`, lệnh trả về trạng thái `success`, `timeout` hoặc `not in recovery` thay vì ném lỗi, để app tự quyết định thử lại hay fallback về primary.

Có hai giới hạn kỹ thuật cần nhớ khi tích hợp vào app hoặc connection pooler: `WAIT` phải là lệnh top-level (không gọi được bên trong function, procedure hay `DO` block), và phải chạy ngoài transaction hoặc làm câu lệnh đầu tiên của transaction trước khi phiên đó giữ bất kỳ snapshot hay lock nào.

## `REPACK (CONCURRENTLY)`: dọn table bloat không chặn đọc ghi

Bảng nào nhận nhiều `UPDATE` và `DELETE` lâu ngày sẽ tích tụ khoảng trống chết (bloat). File bảng trên đĩa phình to, kéo theo scan chậm và tốn cache.

Trước đây, Postgres có sẵn `VACUUM FULL` và `CLUSTER`, nhưng cả hai đều giữ khóa `ACCESS EXCLUSIVE` suốt thời gian viết lại bảng. Trên production, chạy chúng đồng nghĩa với dừng toàn bộ đọc/ghi vào bảng đó. Muốn dọn online thì phải cài thêm extension ngoài như `pg_repack`.

PostgreSQL 19 tích hợp thẳng lệnh **`REPACK`** vào core. Nó thay thế vai trò của cả `VACUUM FULL` lẫn `CLUSTER` (hai lệnh cũ vẫn giữ lại để tương thích ngược). Khi thêm tùy chọn `CONCURRENTLY`, bảng vẫn cho đọc và ghi trong suốt phần lớn quá trình:

```sql
-- Viết lại bảng để thu hồi dung lượng trống, không chặn đọc ghi
REPACK (CONCURRENTLY) events;

-- Vừa dọn bloat vừa sắp xếp vật lý theo một index (giống CLUSTER)
REPACK (CONCURRENTLY) events USING INDEX events_created_at_idx;
```

Bạn cần quyền `MAINTAIN` trên bảng để chạy, và có thể theo dõi tiến độ qua view `pg_stat_progress_repack`.

:::advanced
### Những lưu ý trước khi chạy `REPACK (CONCURRENTLY)` trên production

Lệnh này tiện, nhưng không phải bấm là xong ở mọi trường hợp. Tài liệu chính thức ghi rõ mấy điều kiện sau:

- **Dung lượng đĩa trống**: `REPACK` tạo bản sao mới cho toàn bộ bảng và tất cả index rồi mới tráo file, nên đĩa cần còn trống tối thiểu bằng tổng kích thước bảng cộng index (nếu có `USING INDEX` mà planner chọn scan rồi sort thì cần thêm chỗ cho file sort tạm).
- **Điều kiện bảng**: chế độ `CONCURRENTLY` yêu cầu bảng có primary key hoặc index-based replica identity, và không dùng được cho bảng partitioned, bảng `UNLOGGED`, materialized view, hoặc khi nằm trong transaction block.
- **Vẫn có khóa ngắn ở cuối**: suốt quá trình sao chép, lệnh chỉ giữ `SHARE UPDATE EXCLUSIVE` và dùng logical decoding để gom các thay đổi phát sinh. Ở bước tráo file cuối cùng, nó vẫn cần `ACCESS EXCLUSIVE` trong thời gian ngắn để áp nốt thay đổi còn lại.
- **Không dùng để chống transaction ID wraparound**: tài liệu khuyên vẫn dùng `VACUUM` cho wraparound vì `REPACK` chạy lâu như một transaction dài và có thể fail giữa chừng nếu bảng đang ghi quá nhiều (vượt khoảng 104 triệu dòng update/delete đồng thời) hoặc có DDL xen vào.
- **MVCC**: `REPACK (CONCURRENTLY)` không MVCC-safe với các transaction đang mở sẵn snapshot từ trước lúc repack bắt đầu. Sau khi repack commit, những transaction cũ đó có thể thấy bảng rỗng.
:::

## `pg_plan_advice` và `pg_stash_advice`: cố định query plan không cần sửa app

Query planner của Postgres thường chọn tốt, nhưng thỉnh thoảng dữ liệu đổi phân bố hoặc thống kê lệch làm planner đột ngột đổi từ Index Scan sang Seq Scan, hay đổi thứ tự join. Khi production đang chậm vì một câu query nằm sâu trong ORM, việc sửa SQL rồi build deploy lại thường quá chậm.

Bản 19 thêm hai extension đi cặp: **`pg_plan_advice`** và **`pg_stash_advice`**.

Đầu tiên, khi load `pg_plan_advice`, `EXPLAIN` có thêm tùy chọn `PLAN_ADVICE` để in ra chuỗi mô tả các quyết định của planner bằng một ngôn ngữ ngắn gọn:

```sql
EXPLAIN (COSTS OFF, PLAN_ADVICE)
SELECT * FROM join_fact f JOIN join_dim d ON f.dim_id = d.id;
```

Output sẽ kèm đoạn advice sinh tự động, ví dụ `JOIN_ORDER(f d)`, `HASH_JOIN(d)`, `SEQ_SCAN(f d)`, `NO_GATHER(f d)`. Bạn có thể lấy đúng phần mình muốn giữ (ví dụ chỉ giữ thứ tự join) và thử ngay trong phiên bằng `SET pg_plan_advice.advice = 'JOIN_ORDER(f d)';`. Bên dưới, extension chỉ thu hẹp tập lựa chọn của planner. Nhờ vậy nó không bao giờ ép được một plan sai ngữ nghĩa.

Khi đã chốt được chuỗi advice tốt, **`pg_stash_advice`** (nạp qua `shared_preload_libraries`) cho phép lưu chuỗi đó gắn với `query_id` trong bộ nhớ dùng chung, có thể tự lưu xuống đĩa (`pg_stash_advice.tsv`):

```sql
SELECT pg_create_advice_stash('prod_hotfixes');
SELECT pg_set_stashed_advice('prod_hotfixes', 1234567890, 'JOIN_ORDER(f d)');
ALTER DATABASE app_db SET pg_stash_advice.stash_name = 'prod_hotfixes';
```

Từ lúc đó, mọi câu query khớp `query_id` sẽ tự nhận plan advice mà bạn không phải đụng một dòng code ứng dụng nào. Chính tài liệu cũng nhắc nên dùng dè dặt: chỉ áp cho câu query thật sự gặp rủi ro chọn sai plan, và chỉ khóa đúng phần cần thiết, vì khóa chặt quá sẽ cản planner thích nghi khi dữ liệu lớn lên.

## Logical replication và foreign tables gọn hơn nhiều

Nhiều thứ trước đây phải thao tác thủ công hoặc chịu downtime giờ đã có sẵn:

- **Bật logical replication không cần restart.** Nếu server đang chạy `wal_level = replica` (mặc định), việc tạo logical replication slot đầu tiên sẽ tự nâng mức WAL hiệu lực lên `logical`. Bạn kiểm tra trạng thái thực tế bằng tham số mới `effective_wal_level`.
- **Đồng bộ được cả `SEQUENCE`.** Khi nâng cấp major version hoặc chuyển hệ thống bằng logical replication, trước đây luôn phải viết script đồng bộ giá trị sequence riêng để tránh lỗi trùng ID sau khi cắt traffic. Giờ `CREATE PUBLICATION` hỗ trợ `FOR ALL SEQUENCES` (và kết hợp được thành `FOR ALL TABLES, ALL SEQUENCES`).
- **Loại trừ bảng khi publish toàn bộ.** `CREATE PUBLICATION` thêm mệnh đề `EXCEPT`, hợp khi muốn replicate gần hết database trừ vài bảng log hay bảng tạm:

```sql
CREATE PUBLICATION app_pub
FOR ALL TABLES EXCEPT (TABLE audit_logs, TABLE temp_imports), ALL SEQUENCES;
```

Ở phía subscriber, `CREATE SUBSCRIPTION` có thể lấy thông tin kết nối từ một foreign server (như server khai báo qua `postgres_fdw`) bằng mệnh đề `SERVER`, đỡ phải lặp lại chuỗi kết nối và thông tin đăng nhập. Tùy chọn mới `retain_dead_tuples` trên subscription cũng giúp phát hiện xung đột giữa update và delete đồng thời, đếm trực tiếp trong `pg_stat_subscription_stats`.

Với **`postgres_fdw`**, tùy chọn `import_stats` cho phép `ANALYZE` lấy thẳng bảng thống kê từ server nguồn thay vì kéo mẫu dữ liệu về tự tính. Plan cho các câu query chạm vào foreign table nhờ vậy sát thực tế hơn và chạy `ANALYZE` nhanh hơn.

## Hiệu năng, Async I/O và Autovacuum

Ngay cả khi bạn chưa đụng tới cú pháp SQL mới nào, nâng lên bản 19 vẫn cải thiện tốc độ ở khá nhiều workload phổ biến:

- Kiểm tra foreign key được tối ưu lại; trong bài test của team phát triển, thao tác bulk insert vào bảng có foreign key nhanh hơn gần 2 lần.
- Mệnh đề `NOT IN` được planner chuyển sang anti-join hiệu quả hơn khi biết chắc không có giá trị `NULL`. Planner cũng thêm **eager aggregation** (`enable_eager_aggregate`) để gộp dữ liệu một phần trước khi join, giảm số dòng phải kéo qua bước join.
- Hệ thống Async I/O (ra mắt từ bản 18) giờ tự co giãn số worker khi `io_method = worker` (mặc định), nằm trong khoảng `io_min_workers` đến `io_max_workers`. Tham số `io_workers` cũ đã bị thay thế.
- `LISTEN` và `NOTIFY` chịu tải tốt hơn khi hệ thống mở nhiều channel cùng lúc.

Ở mảng bảo trì và giám sát, **autovacuum** trên hệ thống bận rộn được nâng cấp rõ rệt. Nó có thể vacuum các index song song bằng nhiều worker (`autovacuum_max_parallel_workers`), và chọn thứ tự xử lý bảng dựa trên hệ thống chấm điểm ưu tiên mới (xem điểm qua `pg_stat_autovacuum_scores`). Các câu query đọc bảng bình thường giờ cũng tự đánh dấu page đã `all-visible` trong visibility map ngay lúc chạy, bớt gánh nặng cho các lượt vacuum sau. Lệnh `vacuumdb --analyze-only` khi không chỉ định bảng cụ thể cũng đã tự phân tích cả các bảng partitioned.

Để soi hiệu năng sâu hơn, bản 19 thêm các view `pg_stat_lock` (thống kê theo từng loại lock), `pg_stat_recovery` (trạng thái recovery), tùy chọn `IO` cho `EXPLAIN ANALYZE` (kèm `auto_explain.log_io`) để xem hoạt động Async I/O, và báo cáo lượng WAL sinh ra từ full-page images trong `pg_stat_wal`, `EXPLAIN (ANALYZE, WAL)` lẫn log của vacuum/analyze.

## Thay đổi mặc định, bảo mật và lưu ý khi nâng cấp

Một vài thay đổi ở bản 19 ảnh hưởng thẳng tới cấu hình đang chạy, nên cần kiểm tra trước khi upgrade.

Đầu tiên là **`jit` tắt mặc định**. Trước đây JIT tự bật theo ước lượng chi phí của planner, nhưng thực tế ước lượng này hay lệch và làm nhiều câu query OLTP chậm đi. Nếu hệ thống của bạn chủ yếu chạy query phân tích lớn (OLAP), nhớ bật lại `jit = on`. Cùng lúc đó, nếu Postgres được build kèm LZ4, phương thức nén TOAST mặc định (`default_toast_compression`) chuyển từ `pglz` sang **`lz4`**, nén và giải nén nhanh hơn hẳn.

Về bảo mật và kết nối, bản 19 thêm **TLS SNI phía server** qua file cấu hình `pg_hosts.conf`. Một instance Postgres giờ trả được các chứng chỉ TLS khác nhau tùy theo hostname client kết nối tới, khá tiện khi chạy nhiều domain hoặc multi-tenant trên cùng một cụm. Xác thực RADIUS đã bị gỡ bỏ hoàn toàn (Postgres trước đây chỉ hỗ trợ RADIUS qua UDP, vốn khó đảm bảo an toàn).

Với mật khẩu, đăng nhập bằng `md5` đã bị đánh dấu deprecated từ bản 18; sang bản 19 mỗi lần đăng nhập MD5 thành công sẽ ghi cảnh báo. Bạn có thể tắt tạm bằng `md5_password_warnings` nếu log bị ngập, nhưng nên chuyển dần sang `scram-sha-256`. Tham số mới `password_expiration_warning_threshold` (mặc định 7 ngày) cũng tự báo trước khi mật khẩu sắp hết hạn.

Trong [release notes mục Migration](https://www.postgresql.org/docs/19/release-19.html), có thêm vài điểm tương thích cần rà soát nếu nâng từ bản cũ: `standard_conforming_strings` giờ luôn bật ở server (file dump cũ tạo khi tắt option này sẽ không nạp đúng), tham số `io_workers` của bản 18 cần đổi sang `io_min_workers`/`io_max_workers`, và `pg_upgrade` sẽ chặn nâng cấp nếu tên database/role/tablespace có ký tự xuống dòng hoặc cụm còn dùng index `btree_gist` cũ cho kiểu `inet`/`cidr`.

## Điểm nào đáng để ý trước?

Tùy vai trò của bạn với Postgres mà thứ tự quan tâm sẽ khác nhau:

| Nhu cầu thực tế | Tính năng ở PostgreSQL 19 | Ghi chú nhanh |
|---|---|---|
| Viết get-or-create gọn, ít round trip | `INSERT ... ON CONFLICT DO SELECT` | Dùng được ngay trong app mới, đỡ lách bằng `DO UPDATE` giả |
| App tách đọc/ghi primary và standby | `WAIT FOR LSN` | Cân nhắc đưa vào tầng DB client hoặc pooler, nhớ đặt `TIMEOUT` |
| Dọn bloat không dừng dịch vụ | `REPACK (CONCURRENTLY)` | Thay dần `pg_repack` cho bảng thường có primary key |
| Khóa query plan bị tụt hiệu năng gấp | `pg_plan_advice` + `pg_stash_advice` | Chỉ dùng làm phao cứu sinh cho query lỗi plan, đừng khóa tràn lan |
| Nâng cấp zero-downtime bằng logical replication | Không cần restart + `FOR ALL SEQUENCES` | Bớt được hai bước phiền nhất khi setup logical replication |
| Đang nâng từ bản 18 trở xuống | `jit = off`, `lz4`, cảnh báo MD5, `io_min/max_workers` | Rà `postgresql.conf` và phương thức auth trước khi chạy `pg_upgrade` |

Với mình, PostgreSQL 19 là một bản phát hành rất thực dụng. Hầu hết tính năng lớn đều nhắm thẳng vào những chỗ mà trước đây team nào chạy Postgres đủ lâu cũng phải tự viết workaround hoặc cài thêm tool ngoài.

Nguồn tham khảo: [thông báo phát hành PostgreSQL 19](https://www.postgresql.org/about/news/postgresql-19-released-3449/), [Release Notes bản 19](https://www.postgresql.org/docs/19/release-19.html), cùng tài liệu chi tiết của [`REPACK`](https://www.postgresql.org/docs/19/sql-repack.html), [`WAIT`](https://www.postgresql.org/docs/19/sql-wait.html), [`INSERT`](https://www.postgresql.org/docs/19/sql-insert.html), [`COPY`](https://www.postgresql.org/docs/19/sql-copy.html) và [`pg_plan_advice`](https://www.postgresql.org/docs/19/pgplanadvice.html).
