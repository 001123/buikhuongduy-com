const SCRIPT_JSON_ESCAPE_RE = /[<>&\u2028\u2029]/g;

const SCRIPT_JSON_ESCAPES: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

/** Serialize a JSON value for safe embedding inside an HTML `<script>` element. */
export function serializeJsonForScript(value: object | string | number | boolean | null): string {
  const json = JSON.stringify(value);
  if (json === undefined) {
    throw new TypeError("serializeJsonForScript received a value that cannot be serialized to JSON");
  }
  return json.replace(SCRIPT_JSON_ESCAPE_RE, (ch) => SCRIPT_JSON_ESCAPES[ch] ?? ch);
}
