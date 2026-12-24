<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/hero-still.webp">
  <img src="docs/hero.webp" alt="69 Wörter Spanisch kann Kevin. Stand 1. November 2026" width="100%">
</picture>

<h3 align="center"><a href="https://wiegutkannkevinspanisch.de">wiegutkannkevinspanisch.de</a></h3>

<p align="center">A deadpan tracker of kevin's active spanish vocabulary.<br>No opinions, only receipts: every word links back to the moment it was said.</p>

<a href="https://wiegutkannkevinspanisch.de"><img src="docs/site.webp" alt="the site: all words, all episodes, and a soundboard" width="100%"></a>

## how it counts

<img src="docs/count.webp" alt="listen to the german subtitles, filter out loanwords, a human checks who said it, publish as static files" width="100%">

<details>
<summary><b>the same thing in scripts</b></summary>
<br>

```
podcast · youtube      german auto-subtitles via yt-dlp (never the translated "es" track)
  → build-data         every episode        scan-channels   last N videos
  → lib/spanish.mjs    real words count; loanwords (burrito, tapas …) don't
  → speaker check      subtitles don't know who's talking, a human decides per hit
  → src/lib/data.js    → esbuild + tailwind → static files
```

</details>

## run it

```bash
npm install
npm run dev        # watch + dev server on :5500
```

Fully static, no backend, no cookies, nothing loaded from a CDN.

<details>
<summary><b>all commands</b></summary>
<br>

```bash
npm install
npm run dev        # watch + dev server on :5500
npm run build      # app.js, styles.css, cache stamp in index.html
npm run serve      # zero-dependency static server (PORT overrides)

npm run og         # share image, icons, meta (after every data pass)
npm run zitate     # verbatim quotes → src/lib/zitate.js
npm run luecken    # searched but never found → src/lib/luecken.js (part of build)
npm run extract    # one episode: -- <url | file.vtt> [--folge N]
```

Needs Node 18+. The data scripts also need `yt-dlp` on the path.
Routing is hash-based (`#/…`), so the host needs no rewrites.

</details>

<details>
<summary><b>structure</b></summary>
<br>

```
index.html          shell, theme tokens, meta
src/
  app.jsx           router, nav, theme, footer
  pages/            home, wortschatz, folgen, soundboard
  lib/              data, zitate, ui, theme, ostereier
scripts/
  build-data.mjs    podcast → data.js
  scan-*.mjs        channel scan and speaker review
  lib/spanish.mjs   the dictionary that decides what counts
  lib/folgen.mjs    subtitle cache, one episode at a time
  lib/urteile.mjs   carries speaker verdicts over a rescan
  test/             offline tests, `npm test`
  og.mjs            share image
  data/             reviewed hits
assets/fonts/       schibsted grotesk, martian mono
app.js, styles.css  build output, deployed as-is
```

Design: [DESIGN.md](DESIGN.md) · Product: [PRODUCT.md](PRODUCT.md)

</details>

<sub>Parody, not affiliated with Papaplatte.</sub>
