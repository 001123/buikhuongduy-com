---
title: "10 hiểu lầm TypeScript hay gặp, kèm ví dụ và câu trả lời 30 giây"
seoTitle: "10 hiểu lầm TypeScript hay gặp (kèm ví dụ)"
description: "any với unknown, as không ép kiểu, enum có mặt lúc runtime, structural typing, excess property check, readonly chỉ nông, ?: với | undefined, typeof, satisfies, Omit không kiểm tra key. Mỗi mục có ví dụ chạy thử bằng tsc và một câu trả lời phỏng vấn 30 giây."
pubDate: 2026-12-07T14:00:00+07:00
category: typescript
tags: [typescript, interview]
---

:::tldr
1. **`any`** tắt kiểm tra. **`unknown`** bắt phải **narrowing** mới dùng được. **`never`** là type không có giá trị nào, dùng cho **exhaustive check**.
2. **`as`** không chuyển đổi gì lúc chạy. Nó chỉ bảo compiler "tin mình đi".
3. **`enum`** sinh ra object JS thật, khác với `type` và `interface`. Nhiều team thay bằng `as const` + union.
4. TypeScript so type theo **shape** (structural typing), không theo tên. Cần phân biệt `UserId` với `OrderId` thì dùng **branded type**.
5. **Excess property check** chỉ chạy với object literal viết trực tiếp. Đi qua biến trung gian thì field thừa lọt qua.
6. **`readonly`** và **`as const`** chỉ có lúc compile và chỉ chặn một tầng. Muốn khóa thật lúc chạy thì `Object.freeze`, mà nó cũng chỉ một tầng.
7. **`name?: string`** cho phép thiếu key. **`name: string | undefined`** bắt key phải có.
8. **`typeof`** trong vị trí type lấy type của một biến. **`typeof`** trong code JS trả về chuỗi `"object"`, `"string"`... lúc chạy.
9. **`satisfies`** kiểm tra mà vẫn giữ type hẹp. Annotation `: T` làm type bị **widen** về `T`.
10. **`Omit`** không kiểm tra key có tồn tại. Gõ sai tên key thì không báo lỗi.
:::

Mấy câu dưới đây nghe rất cơ bản. Mình gom lại vì đây là những chỗ mà người viết TypeScript vài năm vẫn trả lời lệch, hoặc trả lời đúng nhưng không giải thích được tại sao. Mỗi mục có một ví dụ ngắn, lỗi compiler trong bài là output thật từ `tsc --strict` (TypeScript 6.0), và một đoạn **trả lời 30 giây** để tập nói thành tiếng.

Bài trước về [type và interface](/blog/typescript-type-vs-interface/) có ý nền cho cả bài này: type chỉ sống lúc compile, build xong là bị xóa (**type erasure**). Rất nhiều hiểu lầm bên dưới bắt nguồn từ việc quên điều đó.

## 1. `any`, `unknown` và `never`

Hiểu lầm hay gặp: "`unknown` cũng giống `any`, chỉ là tên khác". Thật ra hai cái nằm ở hai đầu ngược nhau.

```ts
declare const input: string;

const a: any = JSON.parse(input);
a.foo.bar(); // không lỗi compile, chạy thì có thể crash
const n: number = a; // không lỗi, any gán được vào mọi type

const u: unknown = JSON.parse(input);
u.toUpperCase();
// Lỗi: TS18046 'u' is of type 'unknown'.

if (typeof u === "string") {
  u.toUpperCase(); // OK, sau khi narrowing thì TS biết u là string
}
```

`any` tắt hết kiểm tra, và nó **lây**: gán `any` vào biến `number` thì biến đó mang type `number` nhưng giá trị bên trong có thể là bất cứ thứ gì. `unknown` thì an toàn: gán gì vào cũng được, nhưng muốn dùng thì phải kiểm tra trước bằng `typeof`, `instanceof`, `in` hoặc type guard. Quá trình thu hẹp type đó gọi là **narrowing**.

`never` là type không có giá trị nào. Công dụng thực tế nhất là **exhaustive check** (kiểm tra đã xử lý hết các trường hợp):

```ts
type Status = "idle" | "loading" | "done";

function label(s: Status): string {
  switch (s) {
    case "idle":
      return "Chờ";
    case "loading":
      return "Đang tải";
    default: {
      const check: never = s;
      // Lỗi: TS2322 Type '"done"' is not assignable to type 'never'.
      return check;
    }
  }
}
```

Quên xử lý `"done"` thì compiler chỉ đúng tên case còn thiếu. Sau này ai thêm `"error"` vào `Status` cũng sẽ bị báo lỗi ở đây.

> **Trả lời 30 giây:** `any` tắt kiểm tra type, dùng gì cũng được và lây sang biến khác. `unknown` là phiên bản an toàn: nhận mọi giá trị nhưng phải narrowing bằng `typeof` hay type guard rồi mới dùng, nên mình dùng nó cho dữ liệu từ ngoài vào như `JSON.parse`. `never` là type không có giá trị nào, mình hay dùng trong nhánh `default` của `switch` để compiler báo lỗi khi union có thêm case mà chưa xử lý.

## 2. `as` không phải ép kiểu

Người từ Java hay C# hay đọc `as` như **casting**: chuyển giá trị sang kiểu khác. Trong TypeScript, `as` là **type assertion**. Nó chỉ đổi cách compiler nhìn giá trị, lúc chạy không làm gì cả.

```ts
const input = "42" as unknown;
const n = input as number;

console.log(n + 1); // "421", nối chuỗi chứ không cộng số
console.log(typeof n); // "string"
```

Đây là file JS mà `tsc` sinh ra:

```js
const input = "42";
const n = input;
console.log(n + 1);
console.log(typeof n);
```

`as` biến mất. Không có dòng nào chuyển `"42"` thành `42`. Muốn đổi thật thì phải gọi code thật: `Number(input)`, `parseInt(input, 10)`.

TypeScript có chặn những assertion vô lý nhất:

```ts
const x = "hello" as number;
// Lỗi: TS2352 Conversion of type 'string' to type 'number' may be a mistake...
// If this was intentional, convert the expression to 'unknown' first.

const y = "hello" as unknown as number; // compile được, và đó là vấn đề
```

Chuỗi `as unknown as X` là dấu hiệu mình luôn hỏi lại khi review code. Một ví dụ hay gặp nữa:

```ts
interface User {
  id: number;
  name: string;
}

const u = {} as User; // compile OK
u.name.toUpperCase(); // runtime: TypeError: Cannot read properties of undefined
```

> **Trả lời 30 giây:** `as` là type assertion, không phải casting. Nó chỉ bảo compiler "coi giá trị này là type X", build xong là bị xóa, lúc chạy không chuyển đổi hay kiểm tra gì. `"42" as unknown as number` vẫn là chuỗi `"42"`. Muốn đổi kiểu thật thì dùng `Number()`, muốn kiểm tra dữ liệu thì dùng type guard hoặc Zod. Mình chỉ dùng `as` khi biết chắc hơn compiler, ví dụ `as const`, và coi `as unknown as` là code smell.

## 3. `enum` có mặt lúc chạy

Hầu hết cú pháp TypeScript bị xóa khi build. `enum` là ngoại lệ: nó sinh ra một object JavaScript thật.

```ts
export enum Role {
  Admin,
  User,
}
export enum Dir {
  Up = "UP",
  Down = "DOWN",
}
```

Sau khi compile:

```js
export var Role;
(function (Role) {
    Role[Role["Admin"] = 0] = "Admin";
    Role[Role["User"] = 1] = "User";
})(Role || (Role = {}));
export var Dir;
(function (Dir) {
    Dir["Up"] = "UP";
    Dir["Down"] = "DOWN";
})(Dir || (Dir = {}));
```

Enum số còn có **reverse mapping**: `Role[0]` trả về `"Admin"`. Vì enum là code chạy thật, nó tốn byte trong bundle, và một số công cụ chỉ "xóa type" sẽ không hiểu nó. Ví dụ Node.js chạy file `.ts` ở chế độ strip types:

```text
SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript enum is not supported in strip-only mode
```

Flag `erasableSyntaxOnly` (từ TypeScript 5.8) cũng báo lỗi `TS1294` với `enum`.

`const enum` thì khác: giá trị được **inline** thẳng vào chỗ dùng, enum không còn trong output.

```ts
export const enum Size {
  S = 1,
  M = 2,
}
export const s = Size.M;
// Output: export const s = 2 /* Size.M */;
```

Nghe hay, nhưng `const enum` gặp vấn đề với `isolatedModules` (Vite, esbuild, SWC dịch từng file riêng nên không biết giá trị của enum ở file khác). Vì vậy nhiều team chọn cách này:

```ts
export const ROLE = { Admin: "admin", User: "user" } as const;
export type Role = (typeof ROLE)[keyof typeof ROLE]; // "admin" | "user"

const r: Role = "admin";
const bad: Role = "guest";
// Lỗi: TS2322 Type '"guest"' is not assignable to type 'Role'.
```

Object thường, có mặt lúc chạy để duyệt hay hiển thị, type là union literal, và không cần cú pháp riêng của TypeScript.

> **Trả lời 30 giây:** `type` và `interface` bị xóa khi build, còn `enum` thì sinh ra object JavaScript thật, enum số còn có reverse mapping. Vì nó là code chạy thật nên tăng bundle và không chạy được với công cụ chỉ strip type như Node hay flag `erasableSyntaxOnly`. `const enum` thì inline giá trị nhưng lệch với `isolatedModules`. Nên mình hay dùng object `as const` cộng union lấy từ `keyof typeof`, vừa có giá trị lúc chạy vừa có type chặt.

## 4. TypeScript so type theo shape

TypeScript dùng **structural typing** (so theo cấu trúc). Hai type có cùng shape là gán được cho nhau, tên khác nhau cũng không sao. Java và C# dùng **nominal typing** (so theo tên), nên người từ đó sang hay bất ngờ.

```ts
interface Point2D {
  x: number;
  y: number;
}
interface Vector {
  x: number;
  y: number;
}

const v: Vector = { x: 1, y: 2 };
const p: Point2D = v; // OK, cùng shape

class Cat {
  name = "mèo";
}
class Dog {
  name = "chó";
}
const c: Cat = new Dog(); // cũng OK, class cũng so theo shape
```

Phần lớn thời gian đây là điều tốt: mock trong test dễ, không cần `implements` khắp nơi. Vấn đề xuất hiện với các ID cùng là `string`:

```ts
function getUser(id: string) {}
const orderId = "o-1";
getUser(orderId); // compile OK, truyền nhầm ID mà không ai biết
```

Cách giải là **branded type**: gắn thêm một property "ảo" chỉ tồn tại ở type để hai type có shape khác nhau.

```ts
type UserId = string & { readonly __brand: "UserId" };
type OrderId = string & { readonly __brand: "OrderId" };

// Chỗ duy nhất được tạo UserId, thường đặt sau bước validate
const toUserId = (s: string) => s as UserId;

function getUser(id: UserId) {}

const oid = "o-1" as OrderId;
getUser(oid);
// Lỗi: TS2345 Argument of type 'OrderId' is not assignable to parameter of type 'UserId'.
//   Types of property '__brand' are incompatible.

getUser("u-1");
// Lỗi: TS2345 Argument of type 'string' is not assignable to parameter of type 'UserId'.

getUser(toUserId("u-1")); // OK
```

Lúc chạy `UserId` vẫn chỉ là string, không tốn gì. Zod có sẵn `.brand<"UserId">()` để làm việc này ngay lúc parse.

> **Trả lời 30 giây:** TypeScript dùng structural typing, tức là so type theo shape. Hai interface khác tên nhưng cùng property thì gán cho nhau được, class cũng vậy. Điều này giúp mock và test dễ, nhưng các ID cùng là `string` thì dễ truyền nhầm. Khi cần phân biệt, mình dùng branded type, ví dụ `string & { __brand: "UserId" }`, chỉ tạo qua một hàm sau khi validate. Lúc chạy nó vẫn là string nên không tốn gì.

## 5. Excess property check không phải lúc nào cũng chạy

Gõ sai tên field trong object literal, TypeScript báo lỗi. Nhưng cùng object đó, đi qua một biến trung gian thì lại không lỗi.

```ts
interface Options {
  url: string;
  retries?: number;
}

const o1: Options = { url: "/api", retry: 3 };
// Lỗi: TS2353 Object literal may only specify known properties,
// and 'retry' does not exist in type 'Options'.

const tmp = { url: "/api", retry: 3 };
const o2: Options = tmp; // không lỗi!
```

Lý do: theo structural typing ở mục 4, `tmp` có `url: string` nên vẫn "đủ" cho `Options`, field thừa không làm sai gì về type. **Excess property check** là một luật bổ sung, chỉ áp dụng cho **object literal mới tạo** (fresh object literal), vì lúc đó field thừa gần như chắc chắn là gõ sai. Ở ví dụ trên, `retry` gõ sai từ `retries`, và với `o2` thì `retries` lặng lẽ thành `undefined`.

Truyền vào hàm cũng vậy:

```ts
function call(o: Options) {}

call({ url: "/api", retry: 3 }); // Lỗi TS2353
call(tmp); // không lỗi
```

Cách tránh: khai báo type ngay ở chỗ tạo object (`const tmp: Options = {...}`), hoặc dùng `satisfies Options` (xem mục 9).

> **Trả lời 30 giây:** Excess property check chỉ chạy với object literal viết trực tiếp ở chỗ gán hoặc truyền vào hàm. Nếu gán qua một biến trung gian thì TypeScript quay về structural typing: object có đủ field cần thiết là được, field thừa không bị báo. Nên một lỗi gõ sai như `retry` thay vì `retries` có thể lọt qua. Mình tránh bằng cách đặt type hoặc `satisfies` ngay chỗ tạo object.

## 6. `readonly` và `as const` chỉ nông, và chỉ lúc compile

`readonly` chặn gán lại property **ở tầng đó**, không chặn tầng bên trong:

```ts
interface Config {
  readonly server: { port: number };
  readonly tags: string[];
}

const cfg: Config = { server: { port: 80 }, tags: ["a"] };

cfg.server = { port: 1 };
// Lỗi: TS2540 Cannot assign to 'server' because it is a read-only property.

cfg.server.port = 3000; // OK, port không readonly
cfg.tags.push("b"); // OK, mảng bên trong vẫn sửa được
```

Muốn mảng không sửa được thì dùng `readonly string[]` (hoặc `ReadonlyArray<string>`), lúc đó `push` biến mất khỏi type. Muốn sâu hết các tầng thì phải tự viết `DeepReadonly` hoặc dùng `as const` cho literal.

Phần thứ hai của hiểu lầm: tất cả những thứ này bị xóa khi build. Một assertion là vượt qua được:

```ts
const c2 = { port: 80 } as const;

c2.port = 1;
// Lỗi: TS2540 Cannot assign to 'port' because it is a read-only property.

(c2 as { port: number }).port = 1; // compile OK, chạy OK, giá trị đổi thật
```

Muốn khóa thật lúc chạy thì dùng `Object.freeze`. Nhưng nó cũng chỉ một tầng:

```js
"use strict";
const c3 = Object.freeze({ port: 80, db: { host: "x" } });

c3.db.host = "y"; // chạy được, db không bị freeze
c3.port = 1; // TypeError: Cannot assign to read only property 'port' of object
```

> **Trả lời 30 giây:** `readonly` và `as const` chỉ tồn tại lúc compile, nên một `as` là vượt qua được và lúc chạy object vẫn sửa bình thường. Chúng cũng chỉ nông: `readonly server` chặn gán lại `server` nhưng không chặn `server.port`, mảng `readonly` thì phải khai báo `readonly string[]`. Muốn khóa thật lúc chạy thì `Object.freeze`, mà nó cũng chỉ một tầng, cần sâu thì phải freeze đệ quy.

## 7. `name?: string` khác `name: string | undefined`

Hai cách này nhìn giống nhau, vì đọc `name` ra thì đều có thể là `undefined`. Khác biệt nằm ở **key có bắt buộc hay không**:

```ts
interface A {
  name?: string;
}
interface B {
  name: string | undefined;
}

const a: A = {}; // OK, thiếu key được
const b: B = {};
// Lỗi: TS2741 Property 'name' is missing in type '{}' but required in type 'B'.
const b2: B = { name: undefined }; // OK, key có, giá trị undefined
```

Mặc định thì `A` vẫn nhận `{ name: undefined }`. Khi bật `exactOptionalPropertyTypes` trong `tsconfig`, `?:` nghĩa là "có thể thiếu key" theo đúng nghĩa đen, và gán `undefined` tường minh bị chặn:

```ts
// Với exactOptionalPropertyTypes: true
const a2: A = { name: undefined };
// Lỗi: TS2375 Type '{ name: undefined; }' is not assignable to type 'A'
// with 'exactOptionalPropertyTypes: true'.
```

Chuyện này quan trọng ở chỗ nào? `"name" in obj`, `Object.keys`, spread `{ ...defaults, ...options }` và `JSON.stringify` đều phân biệt "không có key" với "key có giá trị `undefined`". Ví dụ spread `{ name: undefined }` sẽ đè mất giá trị mặc định, còn object thiếu key thì không.

Quy tắc của mình: dùng `?:` cho field thật sự có thể vắng (option, field PATCH). Dùng `| undefined` khi muốn bắt người gọi phải nghĩ tới field đó, dù giá trị là rỗng.

> **Trả lời 30 giây:** `name?: string` nghĩa là key có thể không có. `name: string | undefined` nghĩa là key bắt buộc phải có, chỉ là giá trị được phép `undefined`. Mặc định TypeScript vẫn cho gán `undefined` vào `?:`, nhưng bật `exactOptionalPropertyTypes` thì hai cái tách hẳn. Khác biệt này có thật lúc chạy, vì `in`, `Object.keys` và spread phân biệt thiếu key với key bằng `undefined`.

## 8. `typeof` của type khác `typeof` của JavaScript

Cùng một từ khóa, hai thế giới:

```ts
const config = { port: 3000, host: "localhost" };

// typeof ở vị trí type: lấy type của biến lúc compile
type Config = typeof config; // { port: number; host: string }

// typeof trong code: toán tử JavaScript, chạy lúc runtime, trả về chuỗi
console.log(typeof config); // "object"
```

`typeof` của TypeScript chỉ dùng được với **giá trị** (biến, hàm, import). Đưa type vào thì lỗi:

```ts
type T = typeof Config;
// Lỗi: TS2693 'Config' only refers to a type, but is being used as a value here.
```

Hay đi chung với `typeof` là `keyof` và `in`:

```ts
type Key = keyof Config; // "port" | "host"

function get(obj: Config, k: Key) {
  return obj[k];
}
get(config, "pot");
// Lỗi: TS2345 Argument of type '"pot"' is not assignable to parameter of type '"port" | "host"'.

// in trong mapped type: duyệt qua từng key, khác hẳn toán tử in của JS
type Upper = { [K in Key as Uppercase<K>]: Config[K] };
// { PORT: number; HOST: string }
```

Tương tự, `"port" in obj` trong code là toán tử JavaScript kiểm tra key lúc chạy (và cũng là một cách narrowing), còn `[K in Key]` chỉ sống trong type.

> **Trả lời 30 giây:** `typeof` trong code là toán tử JavaScript, chạy lúc runtime và trả về chuỗi như `"object"` hay `"string"`. `typeof` ở vị trí type là của TypeScript, nó lấy type của một biến lúc compile, ví dụ `type Config = typeof config`. Thường mình ghép với `keyof` để ra union các key, như `keyof typeof ROLE`. `in` cũng vậy: trong code là kiểm tra key, trong mapped type là duyệt key.

## 9. `satisfies` khác annotation `: T`

Annotation `: T` nói "biến này **là** `T`". Sau đó TypeScript quên mất giá trị cụ thể bạn đã gán, chỉ còn nhớ `T`. Hiện tượng này gọi là **widen** (nới rộng type).

```ts
type Route = { path: string; method: "GET" | "POST" };

const r1: Route = { path: "/users", method: "GET" };
const m1: "GET" = r1.method;
// Lỗi: TS2322 Type '"GET" | "POST"' is not assignable to type '"GET"'.

const r2 = { path: "/users", method: "GET" } satisfies Route;
const m2: "GET" = r2.method; // OK, TS vẫn nhớ method là "GET"
```

`satisfies` (từ TypeScript 4.9) kiểm tra giá trị có khớp `T` không, nhưng type của biến vẫn là type suy ra từ giá trị. Nó vẫn bắt lỗi như annotation:

```ts
const r3 = { path: "/users", method: "PUT" } satisfies Route;
// Lỗi: TS2322 Type '"PUT"' is not assignable to type '"GET" | "POST"'.
```

Ví dụ thực tế hơn, khi value là union:

```ts
type Colors = Record<"red" | "green", string | [number, number, number]>;

const c1: Colors = { red: "#f00", green: [0, 255, 0] };
c1.red.toUpperCase();
// Lỗi: TS2339 Property 'toUpperCase' does not exist on type 'string | [number, number, number]'.

const c2 = { red: "#f00", green: [0, 255, 0] } satisfies Colors;
c2.red.toUpperCase(); // OK, TS biết red là string
c2.green.map((n) => n * 2); // OK, TS biết green là tuple
```

Với `c1`, bạn phải narrowing lại cái mà chính mình vừa viết. Với `c2` thì không. `satisfies` cũng bật excess property check (mục 5) nên gõ sai key vẫn bị bắt.

Khi nào vẫn dùng annotation? Khi bạn **muốn** type rộng, ví dụ biến `let` sẽ được gán lại giá trị khác, hoặc type của export public mà bạn không muốn lộ chi tiết bên trong.

> **Trả lời 30 giây:** Annotation `: T` ép biến thành type `T`, nên giá trị cụ thể bị widen, ví dụ `method` từ `"GET"` thành `"GET" | "POST"`. `satisfies T` thì chỉ kiểm tra giá trị khớp `T`, còn type của biến vẫn là type hẹp suy ra từ giá trị. Mình dùng `satisfies` cho config, route map, theme: vừa bắt lỗi sai field, vừa giữ autocomplete và literal type. Annotation dùng khi cố ý muốn type rộng.

## 10. `Partial`, `Pick`, `Omit`, `Record` và cái bẫy của `Omit`

Mấy utility type này không có gì đặc biệt. Chúng là **mapped type** viết bằng generic, bạn tự viết lại được:

```ts
type MyPartial<T> = { [K in keyof T]?: T[K] };
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
type MyRecord<K extends keyof any, V> = { [P in K]: V };
```

Bài [TypeScript Generics](/blog/typescript-generics/) giải thích kỹ cú pháp `K extends keyof T`. Để ý `Pick` có ràng buộc đó. `Omit` thì không:

```ts
interface User {
  id: number;
  name: string;
  email: string;
  password: string;
}

type PublicUser = Omit<User, "password">; // đúng ý

type Oops = Omit<User, "passwrod">; // gõ sai, không lỗi gì cả
const o: Oops = { id: 1, name: "a", email: "e", password: "x" }; // password vẫn còn

type P = Pick<User, "passwrod">;
// Lỗi: TS2344 Type '"passwrod"' does not satisfy the constraint 'keyof User'.
```

Định nghĩa thật của `Omit` trong thư viện chuẩn là `Omit<T, K extends keyof any>`, tức là `K` chỉ cần là `string | number | symbol` bất kỳ. Gõ sai thì `Omit` không bỏ được gì, và `password` vẫn nằm trong `PublicUser`. Lỗi kiểu này nguy hiểm ở chỗ: type nói là "đã bỏ password", dữ liệu thì vẫn gửi password ra API.

Cách mình hay dùng là một `StrictOmit` nhỏ:

```ts
type StrictOmit<T, K extends keyof T> = Omit<T, K>;

type S = StrictOmit<User, "passwrod">;
// Lỗi: TS2344 Type '"passwrod"' does not satisfy the constraint 'keyof User'.
```

`Record` cũng có một điểm hay bị dùng sai. `Record<"admin" | "user", T>` bắt phải có **đủ** key:

```ts
const roles: Record<"admin" | "user", string[]> = { admin: [] };
// Lỗi: TS2741 Property 'user' is missing in type '{ admin: never[]; }'
// but required in type 'Record<"user" | "admin", string[]>'.
```

Còn `Record<string, T>` thì ngược lại, mọi key đều "có", nên `roles["bất kỳ"]` có type `T` thay vì `T | undefined`. Muốn TypeScript nhắc chuyện này thì bật `noUncheckedIndexedAccess`.

> **Trả lời 30 giây:** `Partial`, `Pick`, `Omit`, `Record` là mapped type viết bằng generic, kiểu `{ [K in keyof T]?: T[K] }`, tự viết lại được. Điểm hay bị bỏ qua là `Pick` ràng buộc `K extends keyof T` còn `Omit` thì không, nên `Omit<User, "passwrod">` gõ sai vẫn compile và field không bị bỏ. Mình dùng một `StrictOmit<T, K extends keyof T>` để bắt lỗi đó. `Record` với union key thì bắt đủ key, với `string` thì không.

:::advanced
### `unknown` vs `{}` vs `object`

Ba cái hay bị lẫn. `unknown` nhận mọi thứ kể cả `null` và `undefined`. `{}` nhận mọi thứ **trừ** `null` và `undefined` (nên `const x: {} = 42` hợp lệ, gây bất ngờ cho nhiều người). `object` chỉ nhận giá trị không phải primitive: object, mảng, hàm. Khi viết constraint cho generic nhận "một object bất kỳ", dùng `T extends object`.

### Excess property check và union

Với union, excess property check xem một property là "thừa" khi nó không có trong **bất kỳ** nhánh nào. Nếu union không có discriminant, một object trộn field của hai nhánh có thể lọt qua:

```ts
type Shape = { radius: number } | { width: number; height: number };
const s: Shape = { radius: 1, width: 2 }; // không lỗi
```

Thêm discriminant (`kind: "circle"`) thì TypeScript biết đang xét nhánh nào và báo lỗi đúng chỗ.

### `as const` + `satisfies`

Hai cái ghép với nhau cho kết quả rất gọn: giá trị readonly, literal type đầy đủ, mà vẫn được kiểm tra theo shape.

```ts
const ROUTES = {
  home: "/",
  blog: "/blog",
} as const satisfies Record<string, `/${string}`>;
// typeof ROUTES.blog là "/blog", và route không bắt đầu bằng "/" sẽ bị báo lỗi
```

### Vì sao `Omit` lại lỏng như vậy?

Đội TypeScript cố ý để `K extends keyof any` cho `Omit`. Lý do: `Omit` hay được dùng trên generic `T` mà lúc viết chưa biết hết key, hoặc trên union, nơi `keyof (A | B)` chỉ còn key chung. Ràng buộc chặt sẽ làm nhiều cách dùng hợp lệ bị lỗi. Cũng vì lý do này, `Omit` trên union **không phân phối**: `Omit<A | B, "x">` trả về một object chỉ gồm key chung, các field riêng của từng nhánh biến mất và `kind` không còn giúp narrowing được nữa. Muốn giữ từng nhánh thì viết distributive version:

```ts
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
```

### Numeric enum đã chặt hơn

Trước TypeScript 5.0, `const r: Role = 99` với enum số là hợp lệ (enum số nhận mọi `number`). Từ 5.0, gán literal ngoài danh sách bị lỗi `TS2322 Type '99' is not assignable to type 'Role'`. Nhưng `Role[99]` (reverse mapping) vẫn trả về `undefined` mà không báo gì, và một biến `number` bình thường vẫn gán được vào `Role` mà không lỗi. Thêm một lý do để chọn union literal.
:::

## Ôn nhanh trước buổi phỏng vấn

Nếu chỉ có 5 phút, mình sẽ tập nói thành tiếng 4 câu: `any`/`unknown`/`never`, `as` không phải casting, `enum` có mặt lúc chạy, và `satisfies`. Đây là mấy câu hay bị hỏi nhất ở vòng Senior, và câu nào cũng quay về cùng một ý: TypeScript chỉ kiểm tra lúc compile. Thứ gì cần đúng lúc chạy thì phải có code JavaScript thật đứng sau.

Mỗi đoạn trả lời ở trên dài khoảng 30 giây khi nói. Nói xong thì dừng. Người hỏi muốn đào sâu thì họ sẽ hỏi tiếp, lúc đó phần **Mở rộng** mới có đất dùng.
