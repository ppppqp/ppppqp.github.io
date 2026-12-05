# Random

An Astro journal with full-screen text over white paper, warm sunlight, a faint cool fill, moving clouds. Only articles with `tag: 'Random'` are published; other original articles remain in `archive/blog/`.

Desktop text uses two columns, and mobile uses one. The wheel, direction keys, or horizontal touch gestures turn pages by fading text out and back in. Content changes position only while invisible; the page never scrolls or slides. Reduced-motion preferences disable fades and cloud animation.

Astro client navigation retains the background scene and cloud animation times between the homepage and articles. Each page initializes its own pagination and cleans up its listeners before the next swap.

Chinese text uses self-hosted Noto Serif SC Variable (WOFF2, loaded by Unicode range), so desktop and mobile do not depend on different locally installed Chinese fonts. Latin text retains Minion. Font downloads trigger pagination remeasurement. The Noto font license is included in `public/fonts/OFL-NotoSerifSC.txt`.

Each cloud mask blends a clearer edge into a diffuse edge in its own direction, while preserving its irregular outline and internal density. Cloud widths span roughly 50–940px depending on viewport, and all retain the shared lower-left to upper-right wind.

The homepage contains article titles and dates. Articles retain their original `/blog/<slug>/` URLs. Absolutely positioned links in the upper-right corner open the directory and the original About content without taking up layout space. Escape also returns from an article to the homepage. `/rand/`, `/tech/`, and `/blog/` redirect there as well. RSS and sitemap contain only published articles.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

`src/layouts/Book.astro` defines the full-screen reading surface, `src/styles/global.css` its typography and light, and `src/scripts/book.ts` pagination, and `src/scripts/sky.ts` persistent sky behavior. GitHub Pages deployment remains in `.github/workflows/main.yml`.
