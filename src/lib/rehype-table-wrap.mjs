import { visit } from "unist-util-visit";

/**
 * Wraps Markdown `<table>` elements in a horizontally scrollable container so wide tables never
 * overflow the article column or trigger page-level horizontal scroll.
 */
export default function rehypeTableWrap() {
  return (tree) => {
    visit(tree, "element", (node, index, parent) => {
      if (node.tagName !== "table" || !parent || typeof index !== "number") return;
      if (
        parent.type === "element" &&
        parent.tagName === "div" &&
        Array.isArray(parent.properties?.className) &&
        parent.properties.className.includes("table-wrap")
      ) {
        return;
      }

      parent.children[index] = {
        type: "element",
        tagName: "div",
        properties: { className: ["table-wrap"], tabIndex: 0 },
        children: [node],
      };
    });
  };
}
