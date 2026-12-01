import { createCn } from "cn/config";

/**
 * Class merging that knows our design tokens. Without this, `text-body` (a
 * font size) is mistaken for a text colour and wipes out `text-surface`.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "body", "title", "heading", "display"] }],
      rounded: [{ rounded: ["panel", "inner", "control"] }],
    },
  },
});
