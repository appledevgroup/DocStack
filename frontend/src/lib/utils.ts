import { createCn } from "cn/config"

/**
 * Merges Tailwind classes. Import it from here, not from "cn": the plain
 * version doesn't know the custom text sizes in index.css, takes them for
 * colours, and drops real colour classes. Keep this list in step with the
 * --text-* sizes there.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "display-mobile",
            "headline",
            "title",
            "body-lg",
            "body",
            "label",
            "label-md",
            "label-sm",
            "mono-sm",
          ],
        },
      ],
    },
  },
})
