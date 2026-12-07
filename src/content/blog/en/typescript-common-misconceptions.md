---
title: "10 common TypeScript misconceptions, with examples and 30-second answers"
seoTitle: "10 common TypeScript misconceptions (with examples)"
description: "any vs unknown, as is not a cast, enum exists at runtime, structural typing, excess property checks, shallow readonly, ?: vs | undefined, typeof, satisfies, and Omit not checking keys. Each one has an example checked with tsc and a 30-second interview answer."
pubDate: 2026-12-07T14:00:00+07:00
category: typescript
tags: [typescript, interview]
---

:::tldr
1. **`any`** turns checking off. **`unknown`** forces you to **narrow** before use. **`never`** is the type with no values, used for **exhaustive checks**.
2. **`as`** converts nothing at runtime. It only tells the compiler "trust me".
3. **`enum`** emits a real JS object, unlike `type` and `interface`. Many teams replace it with `as const` plus a union.
4. TypeScript compares types by **shape** (structural typing), not by name. To tell `UserId` from `OrderId`, use a **branded type**.
5. The **excess property check** only runs on object literals written in place. Go through an intermediate variable and extra fields slip through.
6. **`readonly`** and **`as const`** exist only at compile time and only guard one level. To lock an object at runtime use `Object.freeze`, which is also one level deep.
7. **`name?: string`** lets the key be missing. **`name: string | undefined`** requires the key.
8. **`typeof`** in a type position gets a variable's type. **`typeof`** in JS code returns a string like `"object"` or `"string"` at runtime.
9. **`satisfies`** checks the value and keeps the narrow type. An annotation `: T` **widens** it to `T`.
10. **`Omit`** does not check that the key exists. A typo in the key name raises no error.
:::

These questions sound basic. I grouped them because they are the spots where people with a few years of TypeScript still answer slightly off, or answer correctly but cannot say why. Each item has a short example. The compiler errors in this post are real output from `tsc --strict` (TypeScript 6.0). Each one also ends with a **30-second answer** you can practice saying out loud.

The previous post on [type vs interface](/en/blog/typescript-type-vs-interface/) sets up the core idea for this one: types only live at compile time and are deleted after the build (**type erasure**). Many of the misconceptions below come from forgetting that.

## 1. `any`, `unknown` and `never`

The common take: "`unknown` is just `any` with another name". They actually sit at opposite ends.

```ts
declare const input: string;

const a: any = JSON.parse(input);
a.foo.bar(); // no compile error, may crash at runtime
const n: number = a; // no error, any is assignable to everything

const u: unknown = JSON.parse(input);
u.toUpperCase();
// Error: TS18046 'u' is of type 'unknown'.

if (typeof u === "string") {
  u.toUpperCase(); // OK, after narrowing TS knows u is a string
}
```

`any` switches off every check, and it **spreads**: assign `any` to a `number` variable and that variable now claims to be a `number` while holding anything at all. `unknown` is the safe one. You can assign anything to it, but to use it you first check with `typeof`, `instanceof`, `in` or a type guard. That process is called **narrowing**.

`never` is the type with no values. Its most practical use is the **exhaustive check**:

```ts
type Status = "idle" | "loading" | "done";

function label(s: Status): string {
  switch (s) {
    case "idle":
      return "Waiting";
    case "loading":
      return "Loading";
    default: {
      const check: never = s;
      // Error: TS2322 Type '"done"' is not assignable to type 'never'.
      return check;
    }
  }
}
```

Forget `"done"` and the compiler names the missing case. Whoever adds `"error"` to `Status` later gets an error right here too.

> **30-second answer:** `any` turns type checking off, lets you do anything, and leaks into other variables. `unknown` is the safe version: it accepts any value, but you have to narrow it with `typeof` or a type guard before using it, so I use it for outside data like `JSON.parse`. `never` is the type with no values. I use it in the `default` branch of a `switch` so the compiler errors when a union gains a case that is not handled yet.

## 2. `as` is not a cast

People coming from Java or C# read `as` as **casting**: turning a value into another type. In TypeScript, `as` is a **type assertion**. It only changes how the compiler sees the value. Nothing happens at runtime.

```ts
const input = "42" as unknown;
const n = input as number;

console.log(n + 1); // "421", string concatenation, not addition
console.log(typeof n); // "string"
```

This is the JS that `tsc` emits:

```js
const input = "42";
const n = input;
console.log(n + 1);
console.log(typeof n);
```

The `as` is gone. No line turns `"42"` into `42`. To convert for real you call real code: `Number(input)`, `parseInt(input, 10)`.

TypeScript does block the most obviously wrong assertions:

```ts
const x = "hello" as number;
// Error: TS2352 Conversion of type 'string' to type 'number' may be a mistake...
// If this was intentional, convert the expression to 'unknown' first.

const y = "hello" as unknown as number; // compiles, and that is the problem
```

`as unknown as X` is something I always ask about in code review. Another common one:

```ts
interface User {
  id: number;
  name: string;
}

const u = {} as User; // compiles
u.name.toUpperCase(); // runtime: TypeError: Cannot read properties of undefined
```

> **30-second answer:** `as` is a type assertion, not a cast. It only tells the compiler "treat this value as type X". It is erased in the build and performs no conversion or check at runtime, so `"42" as unknown as number` is still the string `"42"`. To convert I use `Number()`, to validate data I use a type guard or Zod. I only reach for `as` when I know more than the compiler, like `as const`, and I treat `as unknown as` as a code smell.

## 3. `enum` exists at runtime

Most TypeScript syntax disappears in the build. `enum` is the exception: it emits a real JavaScript object.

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

After compiling:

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

Numeric enums also get a **reverse mapping**: `Role[0]` returns `"Admin"`. Because an enum is real code, it costs bytes in the bundle, and tools that only "strip types" do not understand it. For example, Node.js running a `.ts` file in strip-types mode:

```text
SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript enum is not supported in strip-only mode
```

The `erasableSyntaxOnly` flag (TypeScript 5.8+) also reports `TS1294` on `enum`.

`const enum` is different: values are **inlined** where they are used, and the enum is gone from the output.

```ts
export const enum Size {
  S = 1,
  M = 2,
}
export const s = Size.M;
// Output: export const s = 2 /* Size.M */;
```

Sounds great, but `const enum` clashes with `isolatedModules` (Vite, esbuild and SWC compile one file at a time, so they cannot know the value of an enum declared in another file). That is why many teams go with this:

```ts
export const ROLE = { Admin: "admin", User: "user" } as const;
export type Role = (typeof ROLE)[keyof typeof ROLE]; // "admin" | "user"

const r: Role = "admin";
const bad: Role = "guest";
// Error: TS2322 Type '"guest"' is not assignable to type 'Role'.
```

A plain object you can loop over or display at runtime, a union of literals as the type, and no TypeScript-only syntax.

> **30-second answer:** `type` and `interface` are erased in the build, but `enum` emits a real JavaScript object, and numeric enums add a reverse mapping. Since it is real code it adds to the bundle and does not work with strip-only tools like Node or the `erasableSyntaxOnly` flag. `const enum` inlines values but does not play well with `isolatedModules`. So I usually use an object with `as const` and a union derived via `keyof typeof`: a runtime value and a strict type in one.

## 4. TypeScript compares types by shape

TypeScript uses **structural typing**. Two types with the same shape are assignable to each other, whatever their names. Java and C# use **nominal typing** (compare by name), so people from those languages are often surprised.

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
const p: Point2D = v; // OK, same shape

class Cat {
  name = "cat";
}
class Dog {
  name = "dog";
}
const c: Cat = new Dog(); // also OK, classes are compared by shape too
```

Most of the time that is a good thing: mocks in tests are easy and you do not need `implements` everywhere. The trouble shows up with IDs that are all `string`:

```ts
function getUser(id: string) {}
const orderId = "o-1";
getUser(orderId); // compiles, wrong ID passed and nobody notices
```

The fix is a **branded type**: add a "phantom" property that exists only in the type so the two shapes differ.

```ts
type UserId = string & { readonly __brand: "UserId" };
type OrderId = string & { readonly __brand: "OrderId" };

// The only place a UserId is created, usually right after validation
const toUserId = (s: string) => s as UserId;

function getUser(id: UserId) {}

const oid = "o-1" as OrderId;
getUser(oid);
// Error: TS2345 Argument of type 'OrderId' is not assignable to parameter of type 'UserId'.
//   Types of property '__brand' are incompatible.

getUser("u-1");
// Error: TS2345 Argument of type 'string' is not assignable to parameter of type 'UserId'.

getUser(toUserId("u-1")); // OK
```

At runtime a `UserId` is still just a string, so it costs nothing. Zod has `.brand<"UserId">()` to do this at parse time.

> **30-second answer:** TypeScript uses structural typing, meaning it compares types by shape. Two interfaces with different names but the same properties are assignable to each other, and classes work the same way. That makes mocks and tests easy, but IDs that are all `string` are easy to mix up. When I need to tell them apart I use a branded type, like `string & { __brand: "UserId" }`, created only through one function after validation. At runtime it is still a string, so it costs nothing.

## 5. The excess property check does not always run

Misspell a field in an object literal and TypeScript errors. Pass the same object through an intermediate variable and it does not.

```ts
interface Options {
  url: string;
  retries?: number;
}

const o1: Options = { url: "/api", retry: 3 };
// Error: TS2353 Object literal may only specify known properties,
// and 'retry' does not exist in type 'Options'.

const tmp = { url: "/api", retry: 3 };
const o2: Options = tmp; // no error!
```

Why: by structural typing (item 4), `tmp` has `url: string`, so it is "enough" for `Options`. An extra field does not break the type. The **excess property check** is an extra rule that only applies to **fresh object literals**, because at that moment an extra field is almost certainly a typo. In the example, `retry` is a typo for `retries`, and for `o2` the `retries` option silently ends up `undefined`.

Function arguments behave the same way:

```ts
function call(o: Options) {}

call({ url: "/api", retry: 3 }); // Error TS2353
call(tmp); // no error
```

To avoid it, put the type where the object is created (`const tmp: Options = {...}`), or use `satisfies Options` (see item 9).

> **30-second answer:** The excess property check only runs on object literals written directly at the assignment or call site. Through an intermediate variable, TypeScript falls back to structural typing: the object has the required fields, so extra fields are not reported. That is how a typo like `retry` instead of `retries` can slip through. I avoid it by putting the type or `satisfies` right where the object is created.

## 6. `readonly` and `as const` are shallow and compile-time only

`readonly` blocks reassigning a property **at that level**. It does not protect anything inside:

```ts
interface Config {
  readonly server: { port: number };
  readonly tags: string[];
}

const cfg: Config = { server: { port: 80 }, tags: ["a"] };

cfg.server = { port: 1 };
// Error: TS2540 Cannot assign to 'server' because it is a read-only property.

cfg.server.port = 3000; // OK, port is not readonly
cfg.tags.push("b"); // OK, the inner array is still mutable
```

For an immutable array, use `readonly string[]` (or `ReadonlyArray<string>`), and `push` disappears from the type. For every level, write a `DeepReadonly` helper or use `as const` on a literal.

The second half of the misconception: all of this is erased in the build. One assertion gets you past it:

```ts
const c2 = { port: 80 } as const;

c2.port = 1;
// Error: TS2540 Cannot assign to 'port' because it is a read-only property.

(c2 as { port: number }).port = 1; // compiles, runs, the value really changes
```

To lock an object at runtime, use `Object.freeze`. It is also one level deep:

```js
"use strict";
const c3 = Object.freeze({ port: 80, db: { host: "x" } });

c3.db.host = "y"; // works, db is not frozen
c3.port = 1; // TypeError: Cannot assign to read only property 'port' of object
```

> **30-second answer:** `readonly` and `as const` only exist at compile time, so a single `as` gets past them and the object is still mutable at runtime. They are also shallow: `readonly server` blocks reassigning `server` but not `server.port`, and an array needs `readonly string[]` to lose `push`. To lock it at runtime I use `Object.freeze`, which is also one level deep, so deep immutability needs a recursive freeze.

## 7. `name?: string` is not `name: string | undefined`

They look alike, because reading `name` can give `undefined` either way. The difference is **whether the key is required**:

```ts
interface A {
  name?: string;
}
interface B {
  name: string | undefined;
}

const a: A = {}; // OK, the key can be missing
const b: B = {};
// Error: TS2741 Property 'name' is missing in type '{}' but required in type 'B'.
const b2: B = { name: undefined }; // OK, the key is there, the value is undefined
```

By default `A` still accepts `{ name: undefined }`. Turn on `exactOptionalPropertyTypes` in `tsconfig` and `?:` literally means "the key may be absent", so an explicit `undefined` is rejected:

```ts
// With exactOptionalPropertyTypes: true
const a2: A = { name: undefined };
// Error: TS2375 Type '{ name: undefined; }' is not assignable to type 'A'
// with 'exactOptionalPropertyTypes: true'.
```

Where does it matter? `"name" in obj`, `Object.keys`, spreading `{ ...defaults, ...options }` and `JSON.stringify` all treat "no key" differently from "key set to `undefined`". Spreading `{ name: undefined }` wipes out the default, while an object without the key leaves it alone.

My rule: `?:` for fields that can genuinely be absent (options, PATCH bodies). `| undefined` when I want callers to think about the field, even if the value is empty.

> **30-second answer:** `name?: string` means the key may be missing. `name: string | undefined` means the key must be present, its value just may be `undefined`. By default TypeScript still lets you assign `undefined` to an optional property, but with `exactOptionalPropertyTypes` the two split completely. The difference is real at runtime, because `in`, `Object.keys` and spread treat a missing key differently from a key set to `undefined`.

## 8. TypeScript's `typeof` is not JavaScript's `typeof`

Same keyword, two worlds:

```ts
const config = { port: 3000, host: "localhost" };

// typeof in a type position: gets the variable's type at compile time
type Config = typeof config; // { port: number; host: string }

// typeof in code: the JavaScript operator, runs at runtime, returns a string
console.log(typeof config); // "object"
```

TypeScript's `typeof` only works on **values** (variables, functions, imports). Give it a type and it errors:

```ts
type T = typeof Config;
// Error: TS2693 'Config' only refers to a type, but is being used as a value here.
```

`keyof` and `in` often come along with it:

```ts
type Key = keyof Config; // "port" | "host"

function get(obj: Config, k: Key) {
  return obj[k];
}
get(config, "pot");
// Error: TS2345 Argument of type '"pot"' is not assignable to parameter of type '"port" | "host"'.

// in inside a mapped type: iterates over keys, nothing like the JS in operator
type Upper = { [K in Key as Uppercase<K>]: Config[K] };
// { PORT: number; HOST: string }
```

In the same way, `"port" in obj` in code is the JavaScript operator that checks for a key at runtime (and narrows), while `[K in Key]` lives only in types.

> **30-second answer:** `typeof` in code is the JavaScript operator. It runs at runtime and returns a string like `"object"` or `"string"`. `typeof` in a type position belongs to TypeScript and gets a variable's type at compile time, like `type Config = typeof config`. I often pair it with `keyof` to get a union of keys, as in `keyof typeof ROLE`. `in` is similar: in code it checks for a key, in a mapped type it iterates over keys.

## 9. `satisfies` is not an annotation

An annotation `: T` says "this variable **is** a `T`". After that, TypeScript forgets the specific value you assigned and only remembers `T`. That is called **widening**.

```ts
type Route = { path: string; method: "GET" | "POST" };

const r1: Route = { path: "/users", method: "GET" };
const m1: "GET" = r1.method;
// Error: TS2322 Type '"GET" | "POST"' is not assignable to type '"GET"'.

const r2 = { path: "/users", method: "GET" } satisfies Route;
const m2: "GET" = r2.method; // OK, TS still knows method is "GET"
```

`satisfies` (TypeScript 4.9+) checks that the value matches `T`, but the variable keeps the type inferred from the value. It still catches mistakes like an annotation does:

```ts
const r3 = { path: "/users", method: "PUT" } satisfies Route;
// Error: TS2322 Type '"PUT"' is not assignable to type '"GET" | "POST"'.
```

A more realistic example, where the value type is a union:

```ts
type Colors = Record<"red" | "green", string | [number, number, number]>;

const c1: Colors = { red: "#f00", green: [0, 255, 0] };
c1.red.toUpperCase();
// Error: TS2339 Property 'toUpperCase' does not exist on type 'string | [number, number, number]'.

const c2 = { red: "#f00", green: [0, 255, 0] } satisfies Colors;
c2.red.toUpperCase(); // OK, TS knows red is a string
c2.green.map((n) => n * 2); // OK, TS knows green is a tuple
```

With `c1` you have to narrow what you just wrote yourself. With `c2` you do not. `satisfies` also triggers the excess property check (item 5), so misspelled keys are still caught.

When do I still annotate? When I **want** the wide type, for example a `let` that will be reassigned, or a public export whose internal details I do not want to leak.

> **30-second answer:** An annotation `: T` makes the variable type `T`, so the specific value gets widened, like `method` going from `"GET"` to `"GET" | "POST"`. `satisfies T` only checks that the value matches `T`, and the variable keeps the narrow type inferred from the value. I use `satisfies` for config, route maps and themes: it catches wrong fields and keeps autocomplete and literal types. I annotate when I deliberately want the wider type.

## 10. `Partial`, `Pick`, `Omit`, `Record` and the `Omit` trap

These utility types are nothing special. They are **mapped types** written with generics, and you can write them yourself:

```ts
type MyPartial<T> = { [K in keyof T]?: T[K] };
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
type MyRecord<K extends keyof any, V> = { [P in K]: V };
```

The [TypeScript Generics](/en/blog/typescript-generics/) post explains the `K extends keyof T` syntax in detail. Notice that `Pick` has that constraint. `Omit` does not:

```ts
interface User {
  id: number;
  name: string;
  email: string;
  password: string;
}

type PublicUser = Omit<User, "password">; // as intended

type Oops = Omit<User, "passwrod">; // typo, no error at all
const o: Oops = { id: 1, name: "a", email: "e", password: "x" }; // password is still there

type P = Pick<User, "passwrod">;
// Error: TS2344 Type '"passwrod"' does not satisfy the constraint 'keyof User'.
```

The real definition of `Omit` in the standard library is `Omit<T, K extends keyof any>`, so `K` can be any `string | number | symbol`. With a typo, `Omit` removes nothing and `password` stays in `PublicUser`. That is the dangerous part: the type says "password removed" while the data still sends the password out through the API.

I usually add a small `StrictOmit`:

```ts
type StrictOmit<T, K extends keyof T> = Omit<T, K>;

type S = StrictOmit<User, "passwrod">;
// Error: TS2344 Type '"passwrod"' does not satisfy the constraint 'keyof User'.
```

`Record` has a commonly misused corner too. `Record<"admin" | "user", T>` requires **every** key:

```ts
const roles: Record<"admin" | "user", string[]> = { admin: [] };
// Error: TS2741 Property 'user' is missing in type '{ admin: never[]; }'
// but required in type 'Record<"user" | "admin", string[]>'.
```

`Record<string, T>` is the opposite: every key "exists", so `roles["anything"]` has type `T` instead of `T | undefined`. Turn on `noUncheckedIndexedAccess` if you want TypeScript to remind you.

> **30-second answer:** `Partial`, `Pick`, `Omit` and `Record` are mapped types built with generics, like `{ [K in keyof T]?: T[K] }`, and you can write them yourself. The part people miss is that `Pick` constrains `K extends keyof T` while `Omit` does not, so `Omit<User, "passwrod">` with a typo still compiles and removes nothing. I use a `StrictOmit<T, K extends keyof T>` to catch that. `Record` with a union of keys requires every key, with `string` it does not.

:::advanced
### `unknown` vs `{}` vs `object`

These three get mixed up a lot. `unknown` accepts everything, including `null` and `undefined`. `{}` accepts everything **except** `null` and `undefined` (so `const x: {} = 42` is valid, which surprises many people). `object` only accepts non-primitive values: objects, arrays, functions. For a generic constraint meaning "any object", use `T extends object`.

### Excess property checks and unions

With a union, the excess property check treats a property as "extra" only when it is missing from **every** member. If the union has no discriminant, an object mixing fields from two members can slip through:

```ts
type Shape = { radius: number } | { width: number; height: number };
const s: Shape = { radius: 1, width: 2 }; // no error
```

Add a discriminant (`kind: "circle"`) and TypeScript knows which member it is checking and reports the error in the right place.

### `as const` + `satisfies`

Together they give a neat result: a readonly value with full literal types that is still checked against a shape.

```ts
const ROUTES = {
  home: "/",
  blog: "/blog",
} as const satisfies Record<string, `/${string}`>;
// typeof ROUTES.blog is "/blog", and a route not starting with "/" is an error
```

### Why is `Omit` so loose?

The TypeScript team made `Omit` use `K extends keyof any` on purpose. `Omit` is often used on a generic `T` whose keys are not all known yet, or on unions, where `keyof (A | B)` only has the shared keys. A strict constraint would break many valid uses. For the same reason, `Omit` on a union **does not distribute**: `Omit<A | B, "x">` returns one object with only the shared keys, the member-specific fields disappear and `kind` no longer narrows anything. To keep each member, write a distributive version:

```ts
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
```

### Numeric enums got stricter

Before TypeScript 5.0, `const r: Role = 99` on a numeric enum was valid (numeric enums accepted any `number`). Since 5.0, assigning a literal outside the list errors with `TS2322 Type '99' is not assignable to type 'Role'`. But `Role[99]` (reverse mapping) still returns `undefined` silently, and a plain `number` variable is still assignable to `Role`. One more reason to prefer a literal union.
:::

## A quick review before an interview

With only 5 minutes, I would practice four of these out loud: `any`/`unknown`/`never`, `as` is not a cast, `enum` exists at runtime, and `satisfies`. Those come up most in senior rounds, and they all come back to the same idea: TypeScript only checks at compile time. Anything that must hold at runtime needs real JavaScript behind it.

Each answer above takes about 30 seconds to say. Say it and stop. If the interviewer wants to dig deeper they will ask, and that is when the **Advanced** section earns its place.
