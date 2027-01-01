import { mark, logo } from "./src/brand.mjs";
import { writeFileSync, readFileSync } from "node:fs";
writeFileSync(
  "www/index.html",
  readFileSync("src/index.html", "utf8")
    .replace("<!--logo-->", logo)
    .replace("icon-data", "data:image/svg+xml," + encodeURIComponent(logo)),
);
writeFileSync(
  "res/drawable/icon.xml",
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="96dp" android:height="96dp" android:viewportWidth="60" android:viewportHeight="60">
<path android:fillColor="#242320" android:pathData="M0 0h60v60H0z"/>
<group android:translateX="6" android:translateY="9">
${mark.map(([color, d]) => `<path android:fillColor="${color}" android:pathData="${d}"/>`).join("\n")}
</group></vector>
`,
);
