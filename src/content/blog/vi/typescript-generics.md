---
title: "TypeScript Generics: giải thích trong 30 giây, rồi đi sâu dần"
seoTitle: "TypeScript Generics giải thích dễ hiểu"
description: "Generic là tham số cho type. Bài này bắt đầu bằng một câu định nghĩa và một ví dụ, rồi đi tiếp tới constraint, default, suy luận type, utility type, ví dụ React và API, và phần nâng cao cho ai muốn đào sâu."
pubDate: 2026-11-29T15:00:00+07:00
category: typescript
tags: [typescript, generics, react, interview]
---

:::tldr
- **Generic là tham số cho type.** Hàm nhận giá trị qua tham số, generic nhận type qua `<T>`. Một đoạn code chạy được cho nhiều type mà vẫn giữ đúng thông tin type.
- Ví dụ: `function first<T>(items: T[]): T | undefined`. Truyền `number[]` thì nhận lại `number`, truyền `User[]` thì nhận lại `User`.
- Khác `any`: `any` bỏ kiểm tra type, generic giữ kiểm tra type.
- **Dùng khi** type của input quyết định type của output (collection, wrapper API, component list, hook). **Không dùng khi** type chỉ xuất hiện một lần. Khi đó viết type cụ thể là đủ.
- Thường không cần tự ghi `<T>`, TypeScript tự suy ra từ tham số.
:::

Trong một buổi phỏng vấn gần đây, mình được hỏi "Generics là gì?". Mình biết dùng nó mỗi ngày, nhưng lúc trả lời lại nói lan sang conditional type với `infer`, còn câu định nghĩa đơn giản nhất thì nói không gọn.

Nên bài này đi theo thứ tự ngược lại: câu trả lời 30 giây trước, phần sâu để sau. Nếu bạn chỉ cần ôn nhanh, bấm **TL;DR** ở trên. Muốn đọc phần chuyên sâu thì chọn **Mở rộng**.

## Giải thích trong 30 giây

**Generic là tham số cho type.** Hàm bình thường nhận giá trị qua tham số. Generic cho hàm (hoặc interface, class, component) nhận thêm một type qua tham số, thường đặt tên là `T`.

```ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}

const n = first([1, 2, 3]); // n: number | undefined
const u = first([{ name: "Duy" }]); // u: { name: string } | undefined
```

Một hàm, viết một lần, dùng cho mọi loại mảng. Và TypeScript vẫn biết chính xác `n` là `number`.

Thử viết bằng `any` để thấy khác biệt:

```ts
function firstAny(items: any[]): any {
  return items[0];
}

const x = firstAny([1, 2, 3]); // x: any
x.toUpperCase(); // không báo lỗi, chạy thì crash
```

`any` chấp nhận mọi thứ và quên luôn type. Generic cũng chấp nhận mọi thứ, nhưng **nhớ** type đã nhận để trả lại đúng type đó.

## Khi nào nên dùng, khi nào không

Dấu hiệu nên dùng generic: **type của input quyết định type của output**, hoặc hai tham số phải cùng type với nhau.

- Hàm xử lý collection: `first`, `groupBy`, `uniqBy`.
- Wrapper gọi API: dữ liệu trả về khác nhau theo endpoint.
- Component nhận danh sách: `<List items={users} renderItem={...} />`.
- Hook: `useState`, `useLocalStorage<T>`.

Không nên dùng khi type parameter chỉ xuất hiện đúng một lần:

```ts
// Thừa: T chỉ dùng một chỗ, không liên kết gì với ai
function logValue<T>(value: T): void {
  console.log(value);
}

// Đủ dùng
function logValue(value: unknown): void {
  console.log(value);
}
```

Quy tắc mình hay nhắc bản thân: **một type parameter phải xuất hiện ít nhất hai lần** (ví dụ ở tham số và ở kiểu trả về). Nếu không, nó chỉ làm code khó đọc hơn.

## Giới hạn T bằng `extends`

Đôi khi `T` không thể là "bất cứ thứ gì". Bạn cần nó có ít nhất một thuộc tính nào đó. `extends` đặt điều kiện cho `T`:

```ts
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

longest("abc", "de"); // OK, string có length
longest([1, 2], [3]); // OK, mảng có length
longest(10, 20); // Lỗi: number không có length
```

Kết hợp với `keyof` để lấy thuộc tính an toàn:

```ts
function getProp<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const user = { id: 1, name: "Duy" };
getProp(user, "name"); // string
getProp(user, "email"); // Lỗi: "email" không có trong user
```

`K extends keyof T` nghĩa là `K` chỉ được là một trong các key của `T`. Còn `T[K]` là type của giá trị ở key đó, nên `"name"` trả về `string`, `"id"` trả về `number`.

## Giá trị mặc định cho T

Giống tham số hàm, type parameter cũng có default:

```ts
interface ApiResponse<T = unknown> {
  data: T;
  error: string | null;
}

type Raw = ApiResponse; // data: unknown
type Users = ApiResponse<User[]>; // data: User[]
```

Mình hay để default là `unknown` thay vì `any`. Ai quên truyền type sẽ phải kiểm tra trước khi dùng `data`, thay vì vô tình dùng sai.

## TypeScript tự suy ra T

Phần lớn thời gian bạn không cần viết `first<number>(...)`. TypeScript nhìn tham số và tự suy ra `T`. Chỉ phải ghi rõ khi giá trị ban đầu không đủ thông tin:

```ts
const [user, setUser] = useState(null); // user: null, setUser(userObj) báo lỗi
const [user, setUser] = useState<User | null>(null); // đúng ý
```

`useState(null)` chỉ thấy `null`, nên đoán `T` là `null`. Ghi `<User | null>` để nói rõ state này sau này sẽ chứa `User`.

## Ví dụ thật: gọi API

Một wrapper `fetch` có generic để nơi gọi nhận đúng type:

```ts
async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

const users = await getJson<User[]>("/api/users"); // users: User[]
```

Cần nói thật một điều: `as Promise<T>` là **lời hứa của bạn với compiler**, server trả về gì TypeScript không kiểm tra được. Với dữ liệu từ ngoài vào, mình truyền schema (Zod, Valibot) để vừa kiểm tra lúc chạy vừa suy ra type:

```ts
import { z } from "zod";

async function getJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return schema.parse(await res.json());
}

const User = z.object({ id: z.number(), name: z.string() });
const users = await getJson("/api/users", z.array(User)); // tự suy ra { id: number; name: string }[]
```

Lần này không cần ghi `<T>` nữa. Type đi theo schema.

## Ví dụ thật: component React

Component list nhận bất kỳ loại item nào, và `renderItem` biết chính xác item là gì:

```tsx
interface ListProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => React.ReactNode;
}

function List<T>({ items, getKey, renderItem }: ListProps<T>) {
  return (
    <ul>
      {items.map((item) => (
        <li key={getKey(item)}>{renderItem(item)}</li>
      ))}
    </ul>
  );
}

<List
  items={users}
  getKey={(u) => u.id}
  renderItem={(u) => u.name} // u: User, gõ u. là có gợi ý
/>;
```

Nếu viết bằng arrow function trong file `.tsx`, cú pháp `<T>` bị hiểu nhầm thành thẻ JSX. Thêm dấu phẩy: `const List = <T,>(props: ListProps<T>) => ...`.

## Utility type có sẵn cũng là generic

Mấy type bạn dùng hằng ngày đều là generic viết sẵn trong TypeScript:

| Type | Làm gì | Ví dụ |
| --- | --- | --- |
| `Partial<T>` | Mọi thuộc tính thành optional | Form sửa một phần `User` |
| `Required<T>` | Mọi thuộc tính thành bắt buộc | Config sau khi đã gộp default |
| `Pick<T, K>` | Giữ vài key | `Pick<User, "id" \| "name">` |
| `Omit<T, K>` | Bỏ vài key | `Omit<User, "password">` |
| `Record<K, V>` | Object với key K, value V | `Record<Status, string>` |
| `ReturnType<F>` | Type trả về của hàm | Type của kết quả một hàm có sẵn |
| `Awaited<T>` | Lấy type bên trong Promise | `Awaited<ReturnType<typeof getUser>>` |

Hiểu generic rồi thì đọc định nghĩa của chúng không còn khó. `Partial` chỉ có một dòng:

```ts
type Partial<T> = { [K in keyof T]?: T[K] };
```

:::advanced
### Conditional type và `infer`

Conditional type là câu `if` ở tầng type: `T extends U ? X : Y`. Thêm `infer` để "bắt" một phần của type:

```ts
type ElementOf<T> = T extends (infer E)[] ? E : never;

type A = ElementOf<string[]>; // string
type B = ElementOf<number>; // never
```

`ReturnType` và `Awaited` có sẵn trong TypeScript được viết đúng theo cách này.

Một chi tiết hay bị hỏi: khi `T` là union, conditional type **phân phối** qua từng thành viên. Muốn tắt hành vi đó, bọc hai vế trong ngoặc vuông:

```ts
type ToArray<T> = T extends unknown ? T[] : never;
type C = ToArray<string | number>; // string[] | number[]

type ToArrayAll<T> = [T] extends [unknown] ? T[] : never;
type D = ToArrayAll<string | number>; // (string | number)[]
```

### Mapped type với `as` để đổi tên key

```ts
type Getters<T> = {
  [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K];
};

type UserGetters = Getters<{ name: string; age: number }>;
// { getName: () => string; getAge: () => number }
```

`string & K` cần vì `keyof T` có thể chứa `number` hoặc `symbol`, còn `Capitalize` chỉ nhận `string`.
:::

:::advanced
### `const` type parameter (TypeScript 5.0)

Mặc định TypeScript nới type literal ra type rộng. Thêm `const` trước `T` để giữ nguyên literal:

```ts
function routes<const T extends readonly string[]>(paths: T): T {
  return paths;
}

const r = routes(["/", "/blog", "/about"]);
// r: readonly ["/", "/blog", "/about"]
// Không có const: string[]
```

Hữu ích khi viết router, i18n key, event name, nơi bạn muốn autocomplete đúng từng giá trị.

### `NoInfer` (TypeScript 5.4)

Khi `T` xuất hiện ở nhiều tham số, TypeScript gom tất cả để suy ra. Đôi khi bạn muốn chỉ một tham số quyết định:

```ts
function createFsm<S extends string>(states: S[], initial: NoInfer<S>) {}

createFsm(["idle", "loading"], "idle"); // OK
createFsm(["idle", "loading"], "done"); // Lỗi: "done" không có trong states
```

### Vài lỗi mình từng gặp

- Trả về `T` nhưng thật ra tạo object mới: `function withId<T>(obj: T): T & { id: string }` mới đúng. Viết `: T` rồi `return { ...obj, id }` thì mất `id`.
- Generic quá nhiều tầng làm thông báo lỗi dài cả màn hình. Nếu người dùng hàm phải đọc 20 dòng lỗi để hiểu, nên đơn giản hóa API hoặc thêm overload.
- `T extends object` vẫn nhận mảng và function. Đừng nghĩ nó chỉ nhận object thường.
:::

## Câu trả lời phỏng vấn mình sẽ dùng lần sau

> Generic là tham số cho type. Hàm nhận giá trị qua tham số, generic nhận type qua `<T>`, nên một hàm hay component dùng được cho nhiều type mà vẫn giữ đúng thông tin type, khác với `any` là bỏ hẳn kiểm tra. Ví dụ `useState<User | null>(null)` hay một component `List<T>` mà `renderItem` biết item là `User`. Mình dùng khi type đầu vào quyết định type đầu ra, và thêm `extends` khi cần giới hạn T. Nếu T chỉ xuất hiện một lần thì mình bỏ generic, viết type cụ thể cho dễ đọc.

Khoảng 30 giây nói thành tiếng. Nếu người hỏi muốn nghe thêm, lúc đó mới kể tới constraint, utility type hay `infer`.
