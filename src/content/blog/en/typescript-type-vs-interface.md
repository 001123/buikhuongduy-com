---
title: "TypeScript: type or interface? Both disappear when your code runs"
seoTitle: "TypeScript type vs interface: the real differences"
description: "type and interface both exist only at compile time, so neither can check data at runtime. This post compares them through declaration merging, unions, mapped types, extends versus &, then ends with how to choose and a 30-second interview answer."
pubDate: 2026-12-07T13:00:00+07:00
category: typescript
tags: [typescript, interview, zod]
---

:::tldr
- **`type` and `interface` both belong to the compiler.** After the build they are erased, and the JS output has no trace of them. So neither one can check data at runtime.
- To check data at runtime (API responses, forms, `localStorage`), use a **type guard** (`value is User`) or a schema library like **Zod**, and derive the type from the schema with `z.infer`.
- For object shapes the two are almost interchangeable. The real differences:
  - Only `interface` has **declaration merging** (declare it twice and the declarations combine). That is how you extend `Window` or a library's types.
  - Only `type` can express **unions, tuples, primitive aliases, mapped types, conditional types and template literal types**.
  - `extends` errors as soon as a property conflicts. `&` stays silent and produces `never`.
- My rule: `interface` for object shapes and public APIs, `type` for everything else. What matters most is that the whole team follows one rule.
:::

"What is the difference between type and interface?" sounds like a basic question. Still, I keep seeing people (including folks who have written TypeScript for years) drift into runtime territory when they answer it. Things like "an interface validates what the API returns" or "use `instanceof` with the interface". Both are wrong at the root.

So this post starts with the most common mix-up: where these two actually live. Then it moves on to the real differences and how to pick. Use **TL;DR** above for a quick review, or **Advanced** for the deeper parts.

## The 30-second explanation

Both `type` and `interface` give a name to a shape of data so the compiler can check your code.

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

For an object like this, the result is practically identical. The differences are in everything else:

- `interface` only describes objects (and classes, functions), but it is **open**: declare it again with the same name and the declarations merge.
- `type` is an **alias** (another name) for any type at all: a union, a tuple, a string literal, the output of a mapped type. It is **closed**: declaring the same name twice is an error.

## Both disappear at runtime

This is the most important part of the post. TypeScript has two phases: **compile time** (when `tsc`, Vite or esbuild transforms the code) and **runtime** (when the browser or Node runs the JS file). `type` and `interface` only exist in the first phase. This is called **type erasure**.

Compile this:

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

The JS you get:

```js
export function greet(u, r) { return u.name + r; }
```

No `User`, no `Role`. There is nothing left to check at runtime. Which means these don't work:

```ts
const data: unknown = await res.json();

// Compile error: TS2693 'User' only refers to a type, but is being used as a value here.
if (data instanceof User) {
}
```

`instanceof` needs a real runtime value (a class). `User` doesn't exist at runtime, so TypeScript refuses.

This one compiles, and that's the actual trap:

```ts
// A type assertion: the compiler trusts you and checks nothing
const user = (await res.json()) as User;
user.name.toUpperCase(); // if the server sends name: null, this crashes
```

`as User` is a promise you make to the compiler. If the server changes its format, drops a field or sends `null`, TypeScript has no idea. The error shows up at runtime, wherever the data gets used, far from where the problem started.

### Runtime checks: type guards

The manual approach is a **type guard**, a function that returns `value is User`. Its body is real JavaScript that really runs:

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
  data.name.toUpperCase(); // TypeScript knows data is a User here
}
```

The downside: you write the shape twice (once as `interface User`, once as the check), and nothing forces the two to stay in sync. Add a field to the interface, forget the guard, and the guard starts lying.

### Runtime checks: Zod

For data coming from outside, I use a schema library like **Zod** (or Valibot, ArkType). You write the schema once. It validates at runtime and produces the type:

```ts
import { z } from "zod";

const UserSchema = z.object({
  id: z.number(),
  name: z.string(),
});

// The type is inferred from the schema, no separate interface needed
type User = z.infer<typeof UserSchema>;

const user = UserSchema.parse(await res.json()); // throws right here if the shape is wrong

const result = UserSchema.safeParse(formData); // doesn't throw, returns { success, data | error }
if (!result.success) console.log(result.error.issues);
```

One source of truth. Change the schema and the type follows. The [TypeScript Generics](/en/blog/typescript-generics/) post has a `fetch` wrapper that takes a schema in exactly this way.

Where do you need runtime checks? Anywhere data crosses a system boundary: API responses, request bodies on the server, forms, query strings, `localStorage`, `postMessage` payloads, environment variables. Inside your own code, `type` and `interface` are enough.

## Only `interface`: declaration merging

Declare an `interface` twice with the same name and TypeScript merges them into one. This is **declaration merging**:

```ts
interface Settings {
  theme: string;
}
interface Settings {
  lang: string;
}

// Settings now has both theme and lang
const s: Settings = { theme: "dark" };
// Error: Property 'lang' is missing
```

`type` can't do this:

```ts
type Box = { a: number };
type Box = { b: number }; // Error: Duplicate identifier 'Box'
```

It sounds like trivia, but this is how the whole ecosystem extends library types. For example, adding a global to `window`:

```ts
// global.d.ts
declare global {
  interface Window {
    __APP_VERSION__: string;
  }
}
export {};

window.__APP_VERSION__ = "1.0.0"; // no error
```

Same for adding `user` to Express's `Request`, typing env vars in `ProcessEnv`, or adding a theme to styled-components. All of that is **module augmentation** built on declaration merging, and all of it needs `interface`.

The flip side: merging can also happen **by accident**. Name something `interface Event` or `interface Request` in a global script file (no `import`/`export`) and you are merging into the DOM's built-in types, with very confusing errors as a result. `type` is safe from this because a duplicate name errors immediately.

## Only `type`: everything that isn't an object

`interface` only describes objects. All of these need `type`:

```ts
// Union
type Status = "idle" | "loading" | "success" | "error";

// Discriminated union (common for state and reducer actions)
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; size: number };

// Tuple
type Point = [x: number, y: number];

// Primitive alias
type UserId = string;

// Mapped type
type ReadonlyUser = { readonly [K in keyof User]: User[K] };

// Conditional type
type ApiResult<T> = T extends Error ? { ok: false; error: T } : { ok: true; data: T };

// Template literal type
type EventName = `on${Capitalize<"click" | "focus">}`; // "onClick" | "onFocus"

// Derive a type from an existing value
const config = { retries: 3, timeout: 5000 };
type Config = typeof config;
```

These lines are why many codebases "just use `type` everywhere": once you need a union or a mapped type you have to reach for `type`, so using it for objects too keeps things uniform.

## `extends` vs `&`: what happens on conflict

Both combine types. `interface` uses `extends`, `type` uses `&` (an **intersection**). Normally the result is the same:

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

The difference shows up when two properties share a name but not a type:

```ts
interface A {
  id: string;
}
// Error right here: Interface 'B' incorrectly extends interface 'A'.
// Types of property 'id' are incompatible.
interface B extends A {
  id: number;
}

type C = { id: string } & { id: number };
// No error here. id becomes string & number, which is never

const c: C = { id: 1 }; // Error at the usage site: Type 'number' is not assignable to type 'never'
```

`extends` reports the error **at the declaration**, exactly where you made the mistake. `&` quietly builds a type that no value can satisfy, and the error only appears where it's used, often in another file. That's why I pick `extends` when inheriting an object shape.

On the other hand, an `interface` can't `extends` a union:

```ts
type Shape = { kind: "circle"; radius: number } | { kind: "square"; size: number };

// Error: An interface can only extend an object type or intersection of object types
// with statically known members.
interface ColoredShape extends Shape {
  color: string;
}

// & works, and it distributes over each member of the union
type ColoredShapeT = Shape & { color: string };
```

An `interface` can still extend a `type` as long as that type is an object (`interface Admin extends UserT {}` works fine). Classes follow the same rule: `class U implements UserT` works, `implements Shape` (a union) does not.

## So which one?

The official TypeScript docs suggest using `interface` until you need a feature of `type`. typescript-eslint's `consistent-type-definitions` rule also defaults to `interface`. Plenty of React teams use `type` everywhere and are perfectly fine.

How I choose:

| Case | Use |
| --- | --- |
| Object shapes: props, models, DTOs, responses | `interface` (or `type`, as long as the team agrees) |
| Public types of a library that users may extend | `interface` |
| Extending existing types: `Window`, `ProcessEnv`, `Request` | `interface` (required) |
| Unions, tuples, literals, primitive aliases | `type` (required) |
| Mapped, conditional, template literal, `typeof x` | `type` (required) |
| Outside data that needs a runtime check | Zod schema + `z.infer` |

In code review, what I notice most is mixing. A file with `interface UserProps` next to `type ProductProps = {...}` for no reason makes the reader go looking for a reason. Pick one rule, turn on the lint rule, done.

:::advanced
### Implicit index signatures: a difference few people notice

An object type written with `type` gets an **implicit index signature**. An `interface` does not, because more properties could be merged into it later:

```ts
interface User {
  id: number;
  name: string;
}
type UserT = { id: number; name: string };

const ui: User = { id: 1, name: "a" };
const ut: UserT = { id: 1, name: "a" };

const r1: Record<string, unknown> = ui;
// Error: Index signature for type 'string' is missing in type 'User'.
const r2: Record<string, unknown> = ut; // OK
```

You hit this when passing an object to something that takes `Record<string, unknown>`: a logger, a serializer, or a generic constrained with `T extends Record<string, unknown>`. The fix is to loosen the constraint to `T extends object`, or use `type` for that object.

### Conflicting discriminants turn the whole intersection into `never`

Above, `{ id: string } & { id: number }` is still an object, just with `id: never`. But when the conflicting property is a **literal type** (a discriminant), since TypeScript 3.9 the whole intersection reduces to `never`:

```ts
type K = { kind: "a"; x: number } & { kind: "b" };
// K is never, not just kind
```

Handy for understanding why hovering a combined type sometimes shows a bare `never`.

### Compiler performance

The TypeScript Performance wiki recommends `interface extends` over intersections when composing many object types. Relationships between interfaces are cached by name, while intersections get recomputed and checked member by member every time they are used. On a small codebase you won't notice. In a large monorepo with heavy types like `A & B & C & D` used in hundreds of places, `tsc --extendedDiagnostics` can show a clear gap.

One small extra: errors and tooltips show the interface name (`User`), while an intersection is sometimes expanded into a full block of properties, which is harder to read.

### Merged methods: which overload comes first

When two same-named interfaces declare the same method, the declarations become overloads. **Later** declarations are placed **first**:

```ts
interface Logger {
  log(msg: string): void;
}
interface Logger {
  log(msg: string, level: number): void;
}
// Equivalent to:
// log(msg: string, level: number): void;
// log(msg: string): void;
```

The exception: an overload whose parameter is a single string literal type (like `tag: "div"`) always bubbles to the top. Good to know before augmenting a library type with many overloads.

### Recursive types

There used to be cases where a `type` alias couldn't refer to itself, so people reached for `interface`. Since TypeScript 3.7 both handle recursion:

```ts
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
```

So the old advice "use interface for recursive types" no longer applies.
:::

## If someone asks "type vs interface?"

> Both exist only at compile time and are erased by the build, so neither can check data at runtime. To validate API data I use a type guard or Zod and infer the type with `z.infer`. For object shapes they're almost the same. The differences: `interface` supports declaration merging, which is how you extend `Window` or a library's types, and `extends` errors right away when properties conflict. `type` can express unions, tuples, mapped and conditional types, which `interface` can't. I use `interface` for object shapes and `type` for the rest, and the important part is that the team sticks to one rule.

About 30 seconds spoken aloud. If they want more, that's the time to bring up `&` producing `never` or implicit index signatures.
