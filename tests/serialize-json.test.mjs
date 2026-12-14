import test from "node:test";
import assert from "node:assert/strict";
import { serializeJsonForScript } from "../src/lib/json.ts";

test("escapes script breakout and HTML/JS unsafe characters while preserving valid JSON", () => {
  const payload = {
    description: "</script><meta name='inert-jsonld-marker' content='1'>",
    mixedCase: "</ScRiPt><!-- comment -->",
    amp: "a & b > c < d",
    separators: "line\u2028sep\u2029end",
  };

  const serialized = serializeJsonForScript(payload);

  assert.equal(/[<>&\u2028\u2029]/.test(serialized), false);
  assert.match(serialized, /\\u003c\/script\\u003e/);
  assert.match(serialized, /\\u003c\/ScRiPt\\u003e/);
  assert.match(serialized, /\\u003c!--/);
  assert.match(serialized, /\\u0026/);
  assert.match(serialized, /\\u2028/);
  assert.match(serialized, /\\u2029/);
  assert.deepEqual(JSON.parse(serialized), payload);
});

test("keeps script tag intact when embedded in an HTML document", () => {
  const marker = "</script><meta name='inert-jsonld-marker' content='1'>";
  const html = `<script type="application/ld+json">${serializeJsonForScript({ description: marker })}</script>`;

  const startIdx = html.indexOf('<script type="application/ld+json">');
  const afterStart = html.slice(startIdx + '<script type="application/ld+json">'.length);
  const closeMatch = afterStart.match(/<\/script>/i);
  assert.ok(closeMatch && closeMatch.index !== undefined);

  const scriptContent = afterStart.slice(0, closeMatch.index);
  const parsed = JSON.parse(scriptContent);
  assert.equal(parsed.description, marker);
});

test("throws TypeError for values JSON.stringify cannot serialize", () => {
  assert.throws(() => serializeJsonForScript(() => {}), TypeError);
});
