import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Resolve extensionless relative TS imports (used by Astro/Vite) when running under Node's test runner.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL && !/\.[a-z0-9]+$/i.test(specifier)) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { structuredData } = await import("../src/lib/seo.ts");

const site = new URL("https://buikhuongduy.com");
const image = new URL("/og-image.jpg", site);
const avatar = new URL("/avatar.webp", site);

test("homepage ProfilePage binds Person entity to root URL with bilingual alternate names", () => {
  const graph = structuredData({
    lang: "vi",
    site,
    pageUrl: new URL("/", site),
    title: "Bùi Khương Duy – Lead/Senior Frontend & Full-Stack Engineer",
    description: "Test description",
    pageType: "ProfilePage",
    image,
    avatar,
    dates: {
      created: new Date("2026-11-05T00:00:00.000Z"),
      modified: new Date("2026-12-27T00:00:00.000Z"),
    },
  })["@graph"];

  const person = graph.find((node) => node["@type"] === "Person");
  const website = graph.find((node) => node["@type"] === "WebSite");
  const page = graph.find((node) => node["@type"] === "ProfilePage");

  assert.ok(person);
  assert.equal(person.url, "https://buikhuongduy.com/");
  assert.equal(person.identifier, "buikhuongduy");
  assert.equal(person.name, "Bùi Khương Duy");
  assert.deepEqual(person.alternateName, ["Bui Khuong Duy", "buikhuongduy", "Timi"]);
  assert.equal(person.sameAs.includes("https://kd.io.vn/"), false);
  assert.equal(person.sameAs.includes("https://github.com/001123"), true);

  assert.ok(website);
  assert.deepEqual(website.alternateName, ["Bui Khuong Duy", "buikhuongduy.com"]);

  assert.ok(page);
  assert.deepEqual(page.mainEntity, { "@id": "https://buikhuongduy.com/#person" });
  assert.equal(page.about, undefined);
  assert.equal(page.dateCreated, "2026-11-05T00:00:00.000Z");
  assert.equal(page.dateModified, "2026-12-27T00:00:00.000Z");
});

test("AboutPage links about Person and emits BreadcrumbList back to root", () => {
  const graph = structuredData({
    lang: "vi",
    site,
    pageUrl: new URL("/about/", site),
    title: "Giới Thiệu · Bùi Khương Duy",
    description: "About description",
    pageType: "AboutPage",
    image,
    avatar,
    breadcrumbs: [{ name: "Giới Thiệu", path: "/about/" }],
  })["@graph"];

  const page = graph.find((node) => node["@type"] === "AboutPage");
  const breadcrumbs = graph.find((node) => node["@type"] === "BreadcrumbList");

  assert.ok(page);
  assert.deepEqual(page.about, { "@id": "https://buikhuongduy.com/#person" });
  assert.equal(page.mainEntity, undefined);

  assert.ok(breadcrumbs);
  assert.equal(breadcrumbs.itemListElement.length, 2);
  assert.equal(breadcrumbs.itemListElement[0].item, "https://buikhuongduy.com/");
  assert.equal(breadcrumbs.itemListElement[1].item, "https://buikhuongduy.com/about/");
});
