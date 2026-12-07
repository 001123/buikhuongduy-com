---
title: "TypeScript: type hay interface? Cả hai đều biến mất khi code chạy"
seoTitle: "TypeScript type vs interface: khác nhau ở đâu"
description: "type và interface đều chỉ tồn tại lúc compile, nên không cái nào kiểm tra được dữ liệu lúc chạy. Bài này so sánh hai cái qua declaration merging, union, mapped type, extends với &, rồi chốt bằng cách chọn và một câu trả lời phỏng vấn 30 giây."
pubDate: 2026-12-07T13:00:00+07:00
category: typescript
tags: [typescript, interview, zod]
---

:::tldr
- **`type` và `interface` đều là thứ của compiler.** Build xong là bị xóa sạch, file JS không còn dòng nào. Vì vậy cả hai đều **không** kiểm tra được dữ liệu lúc chạy (runtime).
- Muốn kiểm tra lúc chạy (dữ liệu từ API, form, `localStorage`) thì dùng **type guard** (`value is User`) hoặc schema như **Zod**, rồi suy type từ schema bằng `z.infer`.
- Với object, hai cách gần như thay thế được cho nhau. Khác biệt thật:
  - Chỉ `interface` có **declaration merging** (khai báo hai lần thì tự gộp). Dùng để mở rộng `Window`, type của thư viện.
  - Chỉ `type` viết được **union, tuple, primitive alias, mapped type, conditional type, template literal type**.
  - `extends` báo lỗi ngay khi property xung đột. `&` không báo lỗi mà ra `never`.
- Quy tắc của mình: object shape và public API dùng `interface`, còn lại dùng `type`. Quan trọng nhất là cả team theo cùng một quy tắc.
:::

Câu "type với interface khác gì nhau?" nghe rất cơ bản, nhưng mình thấy nhiều người (kể cả người viết TypeScript lâu năm) trả lời lẫn sang chuyện runtime. Kiểu như "interface để kiểm tra dữ liệu API trả về" hoặc "dùng `instanceof` với interface". Cả hai câu đó đều sai, và sai từ gốc.

Nên bài này bắt đầu từ chỗ hay nhầm nhất: hai cái này sống ở đâu. Sau đó mới tới khác biệt thật và cách chọn. Ai chỉ cần ôn nhanh thì bấm **TL;DR** ở trên, muốn đọc phần chuyên sâu thì chọn **Mở rộng**.

## Giải thích trong 30 giây

Cả `type` và `interface` đều đặt tên cho một hình dạng dữ liệu để compiler kiểm tra code của bạn.

```ts
interface User {
  id: number;
  name: string;
}

type UserT = {
  id: number;
  name: string;
};
```

Với object như trên, hai cách cho kết quả gần như y hệt. Khác biệt nằm ở phần còn lại:

- `interface` chỉ mô tả object (và class, function), nhưng **mở**: khai báo lại cùng tên thì tự gộp.
- `type` là **alias** (tên gọi khác) cho bất kỳ type nào: union, tuple, string literal, kết quả của mapped type... nhưng **đóng**: khai báo lại cùng tên là lỗi.

## Cả hai đều biến mất khi chạy

Đây là phần quan trọng nhất của bài. TypeScript có hai giai đoạn: **compile time** (lúc `tsc`, Vite hay esbuild dịch code) và **runtime** (lúc trình duyệt hoặc Node chạy file JS). `type` và `interface` chỉ sống ở giai đoạn đầu. Quá trình này gọi là **type erasure** (xóa type).

Thử compile đoạn này:

```ts
interface User {
  id: number;
  name: string;
}
type Role = "admin" | "user";

export function greet(u: User, r: Role): string {
  return u.name + r;
}
```

File JS nhận được:

```js
export function greet(u, r) { return u.name + r; }
```

Không còn `User`, không còn `Role`. Lúc chạy chẳng có gì để kiểm tra. Hệ quả là mấy cách dùng sau đều không hoạt động:

```ts
const data: unknown = await res.json();

// Lỗi compile: TS2693 'User' only refers to a type, but is being used as a value here.
if (data instanceof User) {
}
```

`instanceof` cần một giá trị có thật lúc chạy (một class). `User` không tồn tại lúc chạy nên TypeScript chặn luôn.

Còn cách này thì compile được, và đó mới là cái bẫy:

```ts
// Ép type: compiler tin bạn, không kiểm tra gì cả
const user = (await res.json()) as User;
user.name.toUpperCase(); // server trả name: null thì crash ở đây
```

`as User` là lời hứa của bạn với compiler. Server đổi format, thiếu field, trả `null`, TypeScript đều không biết. Lỗi nổ ra lúc chạy, ở chỗ dùng dữ liệu, cách xa chỗ gây ra lỗi.

### Kiểm tra lúc chạy: type guard

Cách thủ công là viết một **type guard**, một hàm trả về `value is User`. Bên trong là JavaScript thật, chạy thật:

```ts
function isUser(value: unknown): value is User {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

const data: unknown = await res.json();
if (isUser(data)) {
  data.name.toUpperCase(); // ở đây TypeScript biết data là User
}
```

Nhược điểm: bạn phải viết hai lần (một lần `interface User`, một lần hàm kiểm tra), và không ai bắt bạn giữ hai cái khớp nhau. Thêm field vào interface mà quên sửa hàm là type guard nói dối.

### Kiểm tra lúc chạy: Zod

Với dữ liệu từ ngoài vào, mình dùng schema library như **Zod** (hoặc Valibot, ArkType). Viết schema một lần, nó vừa kiểm tra lúc chạy, vừa sinh ra type:

```ts
import { z } from "zod";

const UserSchema = z.object({
  id: z.number(),
  name: z.string(),
});

// Type được suy ra từ schema, không cần viết interface riêng
type User = z.infer<typeof UserSchema>;

const user = UserSchema.parse(await res.json()); // sai format thì throw ngay tại đây

const result = UserSchema.safeParse(formData); // không throw, trả về { success, data | error }
if (!result.success) console.log(result.error.issues);
```

Một nguồn sự thật duy nhất. Sửa schema thì type tự đổi theo. Bài [TypeScript Generics](/blog/typescript-generics/) có ví dụ wrapper `fetch` nhận schema theo đúng cách này.

Chỗ nào cần kiểm tra lúc chạy? Mọi chỗ dữ liệu đi vào từ ranh giới hệ thống: response API, body request phía server, form, query string, `localStorage`, message từ `postMessage`, biến môi trường. Bên trong code của bạn thì `type`/`interface` là đủ.

## Chỉ `interface` làm được: declaration merging

Khai báo `interface` hai lần cùng tên, TypeScript gộp lại thành một. Hiện tượng này gọi là **declaration merging** (gộp khai báo):

```ts
interface Settings {
  theme: string;
}
interface Settings {
  lang: string;
}

// Settings giờ có cả theme và lang
const s: Settings = { theme: "dark" };
// Lỗi: Property 'lang' is missing
```

Với `type` thì không được:

```ts
type Box = { a: number };
type Box = { b: number }; // Lỗi: Duplicate identifier 'Box'
```

Nghe như chi tiết vặt, nhưng đây là cách cả hệ sinh thái mở rộng type của thư viện. Ví dụ thêm biến global vào `window`:

```ts
// global.d.ts
declare global {
  interface Window {
    __APP_VERSION__: string;
  }
}
export {};

window.__APP_VERSION__ = "1.0.0"; // không lỗi
```

Hoặc thêm `user` vào `Request` của Express, khai báo biến môi trường trong `ProcessEnv`, thêm theme cho styled-components. Tất cả đều là **module augmentation** dựa trên declaration merging, và đều cần `interface`.

Mặt trái: merging cũng có thể xảy ra **ngoài ý muốn**. Đặt tên `interface Event` hay `interface Request` trong file global script (không có `import`/`export`) là bạn đang gộp vào type có sẵn của DOM, và lỗi sinh ra rất khó hiểu. `type` không bị chuyện này vì trùng tên là báo lỗi ngay.

## Chỉ `type` làm được: mọi thứ không phải object

`interface` chỉ mô tả object. Những thứ sau phải dùng `type`:

```ts
// Union
type Status = "idle" | "loading" | "success" | "error";

// Union có discriminant (rất hay dùng cho state, reducer action)
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; size: number };

// Tuple
type Point = [x: number, y: number];

// Alias cho primitive
type UserId = string;

// Mapped type
type ReadonlyUser = { readonly [K in keyof User]: User[K] };

// Conditional type
type ApiResult<T> = T extends Error ? { ok: false; error: T } : { ok: true; data: T };

// Template literal type
type EventName = `on${Capitalize<"click" | "focus">}`; // "onClick" | "onFocus"

// Lấy type từ giá trị có sẵn
const config = { retries: 3, timeout: 5000 };
type Config = typeof config;
```

Mấy dòng này là lý do nhiều codebase "dùng `type` cho mọi thứ": một khi cần union hay mapped type, bạn buộc phải dùng `type`, nên dùng luôn cho object cũng tiện.

## `extends` và `&`: khác nhau khi xung đột

Cả hai đều dùng để "ghép" type. `interface` dùng `extends`, `type` dùng `&` (**intersection**). Bình thường kết quả như nhau:

```ts
interface Animal {
  name: string;
}
interface Dog extends Animal {
  bark(): void;
}

type AnimalT = { name: string };
type DogT = AnimalT & { bark(): void };
```

Khác biệt lộ ra khi property bị trùng tên mà khác type:

```ts
interface A {
  id: string;
}
// Lỗi ngay tại đây: Interface 'B' incorrectly extends interface 'A'.
// Types of property 'id' are incompatible.
interface B extends A {
  id: number;
}

type C = { id: string } & { id: number };
// Không lỗi ở đây. id có type string & number, tức là never

const c: C = { id: 1 }; // Lỗi ở chỗ dùng: Type 'number' is not assignable to type 'never'
```

`extends` báo lỗi **ở chỗ khai báo**, đúng nơi bạn viết sai. `&` im lặng tạo ra một type không thể có giá trị nào, và lỗi chỉ hiện ra ở chỗ dùng, thường ở file khác. Đây là lý do mình chọn `extends` khi muốn kế thừa một object shape.

Ngược lại, `interface` không `extends` được union:

```ts
type Shape = { kind: "circle"; radius: number } | { kind: "square"; size: number };

// Lỗi: An interface can only extend an object type or intersection of object types
// with statically known members.
interface ColoredShape extends Shape {
  color: string;
}

// Dùng & thì được, & phân phối vào từng nhánh của union
type ColoredShapeT = Shape & { color: string };
```

`interface` vẫn `extends` được một `type` miễn type đó là object (`interface Admin extends UserT {}` chạy bình thường). Class cũng vậy: `class U implements UserT` được, `implements Shape` (union) thì không.

## Vậy chọn cái nào?

Tài liệu chính thức của TypeScript gợi ý dùng `interface` cho tới khi cần tính năng của `type`. Rule `consistent-type-definitions` của typescript-eslint cũng mặc định là `interface`. Nhưng nhiều team React dùng `type` cho mọi thứ và vẫn ổn.

Cách mình chọn:

| Trường hợp | Dùng |
| --- | --- |
| Object shape: props, model, DTO, response | `interface` (hoặc `type`, miễn cả team thống nhất) |
| Type public của thư viện, cần cho người dùng mở rộng | `interface` |
| Mở rộng type có sẵn: `Window`, `ProcessEnv`, `Request` | `interface` (bắt buộc) |
| Union, tuple, literal, primitive alias | `type` (bắt buộc) |
| Mapped, conditional, template literal, `typeof x` | `type` (bắt buộc) |
| Dữ liệu từ ngoài vào cần kiểm tra lúc chạy | Zod schema + `z.infer` |

Trong code review, thứ mình để ý nhất là sự trộn lẫn. Một file có `interface UserProps` cạnh `type ProductProps = {...}` không có lý do gì thì người đọc sẽ đi tìm lý do. Chọn một quy tắc, bật lint rule, xong.

:::advanced
### Implicit index signature: chỗ `type` và `interface` khác nhau mà ít ai để ý

Object viết bằng `type` được coi là có **index signature ngầm**. `interface` thì không, vì nó có thể bị merge thêm property sau này:

```ts
interface User {
  id: number;
  name: string;
}
type UserT = { id: number; name: string };

const ui: User = { id: 1, name: "a" };
const ut: UserT = { id: 1, name: "a" };

const r1: Record<string, unknown> = ui;
// Lỗi: Index signature for type 'string' is missing in type 'User'.
const r2: Record<string, unknown> = ut; // OK
```

Hay gặp khi truyền object vào hàm nhận `Record<string, unknown>`, ví dụ hàm log, hàm serialize, hoặc generic `T extends Record<string, unknown>`. Cách sửa: đổi constraint thành `T extends object`, hoặc dùng `type` cho object đó.

### Intersection có discriminant xung đột thì cả type thành `never`

Ở trên, `{ id: string } & { id: number }` vẫn là một object, chỉ có `id: never`. Nhưng nếu property xung đột là **literal type** (kiểu discriminant), từ TypeScript 3.9 cả intersection bị rút gọn thành `never`:

```ts
type K = { kind: "a"; x: number } & { kind: "b" };
// K là never, không chỉ kind là never
```

Hữu ích để hiểu tại sao đôi khi hover vào một type ghép thấy `never` trơn trọi.

### Hiệu năng của compiler

Wiki Performance của TypeScript khuyên dùng `interface extends` thay cho intersection khi ghép nhiều object type. Lý do: quan hệ giữa các interface được cache theo tên, còn intersection phải tính lại và kiểm tra từng thành phần mỗi lần dùng. Với codebase nhỏ thì không thấy khác biệt. Với monorepo lớn, type nặng như `A & B & C & D` dùng ở hàng trăm chỗ thì `tsc --extendedDiagnostics` có thể cho thấy chênh lệch rõ.

Thêm một điểm nhỏ: thông báo lỗi và tooltip hiển thị tên interface (`User`), còn intersection đôi khi bị bung ra thành cả khối property, đọc mệt hơn.

### Merging method: overload nào được ưu tiên

Khi hai interface cùng tên có method trùng tên, các khai báo được gộp thành overload. Khai báo **sau** được xếp lên **trước**:

```ts
interface Logger {
  log(msg: string): void;
}
interface Logger {
  log(msg: string, level: number): void;
}
// Tương đương:
// log(msg: string, level: number): void;
// log(msg: string): void;
```

Ngoại lệ: overload có tham số là một string literal (ví dụ `tag: "div"`) luôn được đẩy lên đầu danh sách. Biết để không bất ngờ khi augment type của thư viện có nhiều overload.

### Recursive type

Ngày xưa `type` alias không tự tham chiếu được trong vài trường hợp, nên người ta phải dùng `interface`. Từ TypeScript 3.7 trở đi cả hai đều đệ quy được:

```ts
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
```

Nên lời khuyên cũ "dùng interface cho type đệ quy" không còn đúng.
:::

## Nếu được hỏi "type với interface khác gì nhau?"

> Cả hai đều chỉ tồn tại lúc compile, build xong là bị xóa, nên không cái nào kiểm tra được dữ liệu lúc chạy. Muốn kiểm tra dữ liệu API thì mình dùng type guard hoặc Zod rồi suy type bằng `z.infer`. Với object, hai cái gần như như nhau. Khác biệt là `interface` có declaration merging, nên dùng để mở rộng `Window` hay type của thư viện, và `extends` báo lỗi ngay khi property xung đột. Còn `type` thì viết được union, tuple, mapped type, conditional type mà `interface` không làm được. Mình dùng `interface` cho object shape và `type` cho phần còn lại, quan trọng là cả team theo một quy tắc.

Khoảng 30 giây nói thành tiếng. Người hỏi muốn đào thêm thì lúc đó mới kể tới `&` ra `never` hay implicit index signature.
