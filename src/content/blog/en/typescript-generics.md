---
title: "TypeScript Generics: a 30-second explanation, then deeper"
seoTitle: "TypeScript Generics Explained Simply"
description: "A generic is a parameter for a type. This post starts with a one-line definition and one example, then moves on to constraints, defaults, inference, utility types, React and API examples, and an advanced section for deeper reading."
pubDate: 2026-11-29T15:00:00+07:00
category: typescript
tags: [typescript, generics, react, interview]
---

:::tldr
- **A generic is a parameter for a type.** A function takes values through its parameters, a generic takes a type through `<T>`. One piece of code works for many types and still keeps the exact type information.
- Example: `function first<T>(items: T[]): T | undefined`. Pass `number[]` and you get `number` back. Pass `User[]` and you get `User`.
- Versus `any`: `any` turns type checking off, a generic keeps it on.
- **Use one when** the input type decides the output type (collections, API wrappers, list components, hooks). **Skip it when** the type parameter appears only once. A concrete type is enough there.
- You rarely write `<T>` yourself. TypeScript infers it from the arguments.
:::

Generics are easier to use than to explain. Everyone is used to writing `useState<User>`, but when you have to answer "What are generics?" out loud, it is easy to drift into conditional types and `infer` and skip the simple definition.

So this post goes in the opposite order: the 30-second answer first, the deep parts later. For a quick review, pick **TL;DR** above. For the deep dives, pick **Advanced**.

## The 30-second explanation

**A generic is a parameter for a type.** A normal function takes values as parameters. A generic lets a function (or an interface, class or component) also take a type as a parameter, usually named `T`.

```ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}

const n = first([1, 2, 3]); // n: number | undefined
const u = first([{ name: "Duy" }]); // u: { name: string } | undefined
```

One function, written once, works for every kind of array. And TypeScript still knows `n` is a `number`.

Write it with `any` to see the difference:

```ts
function firstAny(items: any[]): any {
  return items[0];
}

const x = firstAny([1, 2, 3]); // x: any
x.toUpperCase(); // no error here, crashes at runtime
```

`any` accepts everything and forgets the type. A generic also accepts everything, but it **remembers** the type it got and hands back that same type.

## When to use it, when not to

The sign you need a generic: **the input type decides the output type**, or two parameters must share the same type.

- Collection helpers: `first`, `groupBy`, `uniqBy`.
- API wrappers, where the response shape depends on the endpoint.
- Components that take a list: `<List items={users} renderItem={...} />`.
- Hooks: `useState`, `useLocalStorage<T>`.

Skip it when the type parameter shows up only once:

```ts
// Pointless: T is used once and links nothing
function logValue<T>(value: T): void {
  console.log(value);
}

// Good enough
function logValue(value: unknown): void {
  console.log(value);
}
```

The rule I keep in mind: **a type parameter should appear at least twice** (for example in a parameter and in the return type). Otherwise it only makes the code harder to read.

## Limiting T with `extends`

Sometimes `T` cannot be "anything". It needs at least some property. `extends` puts a condition on `T`:

```ts
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

longest("abc", "de"); // OK, strings have length
longest([1, 2], [3]); // OK, arrays have length
longest(10, 20); // Error: number has no length
```

Combine it with `keyof` for safe property access:

```ts
function getProp<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const user = { id: 1, name: "Duy" };
getProp(user, "name"); // string
getProp(user, "email"); // Error: "email" is not a key of user
```

`K extends keyof T` means `K` can only be one of the keys of `T`. `T[K]` is the type of the value at that key, so `"name"` returns `string` and `"id"` returns `number`.

## Default values for T

Like function parameters, type parameters can have defaults:

```ts
interface ApiResponse<T = unknown> {
  data: T;
  error: string | null;
}

type Raw = ApiResponse; // data: unknown
type Users = ApiResponse<User[]>; // data: User[]
```

I default to `unknown` rather than `any`. Whoever forgets to pass a type has to check `data` before using it, instead of misusing it by accident.

## TypeScript infers T for you

Most of the time you do not write `first<number>(...)`. TypeScript looks at the arguments and infers `T`. You only spell it out when the initial value does not carry enough information:

```ts
const [user, setUser] = useState(null); // user: null, setUser(userObj) is an error
const [user, setUser] = useState<User | null>(null); // what you meant
```

`useState(null)` only sees `null`, so it guesses `T` is `null`. Writing `<User | null>` says this state will hold a `User` later.

## A real example: calling an API

A generic `fetch` wrapper so callers get the right type:

```ts
async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

const users = await getJson<User[]>("/api/users"); // users: User[]
```

To be honest about it: `as Promise<T>` is **your promise to the compiler**. TypeScript cannot check what the server actually sends. For data coming from outside, I pass a schema (Zod, Valibot) so it is validated at runtime and the type is inferred:

```ts
import { z } from "zod";

async function getJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return schema.parse(await res.json());
}

const User = z.object({ id: z.number(), name: z.string() });
const users = await getJson("/api/users", z.array(User)); // inferred as { id: number; name: string }[]
```

No `<T>` to write this time. The type follows the schema.

## A real example: a React component

A list component that takes any kind of item, where `renderItem` knows exactly what the item is:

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
  renderItem={(u) => u.name} // u: User, autocomplete works on u.
/>;
```

With an arrow function in a `.tsx` file, `<T>` gets parsed as a JSX tag. Add a comma: `const List = <T,>(props: ListProps<T>) => ...`.

## Built-in utility types are generics too

The types you use every day are generics that ship with TypeScript:

| Type | What it does | Example |
| --- | --- | --- |
| `Partial<T>` | Makes every property optional | A form that edits part of a `User` |
| `Required<T>` | Makes every property required | Config after merging defaults |
| `Pick<T, K>` | Keeps some keys | `Pick<User, "id" \| "name">` |
| `Omit<T, K>` | Drops some keys | `Omit<User, "password">` |
| `Record<K, V>` | Object with keys K and values V | `Record<Status, string>` |
| `ReturnType<F>` | Return type of a function | The result type of an existing function |
| `Awaited<T>` | Type inside a Promise | `Awaited<ReturnType<typeof getUser>>` |

Once generics click, their definitions are easy to read. `Partial` is a single line:

```ts
type Partial<T> = { [K in keyof T]?: T[K] };
```

:::advanced
### Conditional types and `infer`

A conditional type is an `if` at the type level: `T extends U ? X : Y`. Add `infer` to "capture" part of a type:

```ts
type ElementOf<T> = T extends (infer E)[] ? E : never;

type A = ElementOf<string[]>; // string
type B = ElementOf<number>; // never
```

The built-in `ReturnType` and `Awaited` are written exactly this way.

A detail that comes up in interviews: when `T` is a union, a conditional type **distributes** over each member. To turn that off, wrap both sides in square brackets:

```ts
type ToArray<T> = T extends unknown ? T[] : never;
type C = ToArray<string | number>; // string[] | number[]

type ToArrayAll<T> = [T] extends [unknown] ? T[] : never;
type D = ToArrayAll<string | number>; // (string | number)[]
```

### Mapped types with `as` to rename keys

```ts
type Getters<T> = {
  [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K];
};

type UserGetters = Getters<{ name: string; age: number }>;
// { getName: () => string; getAge: () => number }
```

`string & K` is needed because `keyof T` can include `number` or `symbol`, and `Capitalize` only takes `string`.
:::

:::advanced
### `const` type parameters (TypeScript 5.0)

By default TypeScript widens literal types. Put `const` before `T` to keep the literals:

```ts
function routes<const T extends readonly string[]>(paths: T): T {
  return paths;
}

const r = routes(["/", "/blog", "/about"]);
// r: readonly ["/", "/blog", "/about"]
// Without const: string[]
```

Handy for routers, i18n keys and event names, anywhere you want autocomplete on each exact value.

### `NoInfer` (TypeScript 5.4)

When `T` appears in several parameters, TypeScript uses all of them to infer it. Sometimes you want only one parameter to decide:

```ts
function createFsm<S extends string>(states: S[], initial: NoInfer<S>) {}

createFsm(["idle", "loading"], "idle"); // OK
createFsm(["idle", "loading"], "done"); // Error: "done" is not in states
```

### Mistakes I have made

- Returning `T` when the function builds a new object: `function withId<T>(obj: T): T & { id: string }` is right. Typing it `: T` and returning `{ ...obj, id }` loses `id` for the caller.
- Too many layers of generics turn error messages into a full screen of text. If callers need to read 20 lines of error to understand a mistake, simplify the API or add overloads.
- `T extends object` still accepts arrays and functions. Do not assume it means plain objects only.
:::

## If someone asks "What are generics?"

> A generic is a parameter for a type. A function takes values as parameters, a generic takes a type through `<T>`, so one function or component works for many types and still keeps the exact type, unlike `any`, which turns checking off. For example `useState<User | null>(null)`, or a `List<T>` component where `renderItem` knows the item is a `User`. I use one when the input type decides the output type, and add `extends` when I need to limit T. If T shows up only once, I drop the generic and write a concrete type so it stays readable.

That is about 30 seconds out loud. If they want more, that is the moment for constraints, utility types or `infer`.
