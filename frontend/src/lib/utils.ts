import { createCn } from "cn/config";

/**
 * Merges Tailwind classes. The plain "cn" package doesn't know the custom text
 * sizes in index.css, takes them for colours, and drops real colour classes.
 * vite.config.ts points "cn" imports here, so shadcn/ui components get this
 * version too. Keep this list in step with the --text-* sizes in index.css.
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
});
