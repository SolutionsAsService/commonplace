# The Commonplace website

A static site: plain HTML, one stylesheet, one small script. No build step, no framework, no dependencies.

```
site/
  index.html          the home page (hero, play frame, the world, gallery, how it works, make it yours, contribute, roadmap)
  contribute/         the full contributing guide
  play/index.html     the game itself (copied from prototype/dist/commonplace.html by tools/build-site.mjs)
  img/                screenshots (WebP, plus 720 px thumbnails) and og.jpg for link previews
  assets/             site.css, site.js
  404.html, favicon.svg, robots.txt, sitemap.xml, vercel.json, _headers
```

## Build and look

```sh
cd prototype
node tools/build.mjs                   # the game
node tools/build-site.mjs              # copies the game to site/play/ and checks every local link and image
node tools/build-site.mjs --serve 8080 # then browse http://localhost:8080
```

`build-site.mjs` fails if any page links to something that does not exist, or to a heading anchor that is missing.

## Deploy

Any static host works; the folder to publish is `site/`.

- **Vercel**: import the repository and leave the *Root Directory* blank, no build command. The repo-root `vercel.json` points at `site/` with an empty install and build; `site/vercel.json` does the same if the Root Directory is set to `site`. Both work.
- **Netlify**: publish directory `site`, no build command (`_headers` is included).
- **GitHub Pages**: publish the `site/` folder (for example with an action that uploads it as the Pages artifact). Pages serves a project site from a sub-path, and every link in the pages is relative, so it works there.
- **Anywhere else**: copy the folder, or open the repo-root `index.html`, which redirects to `site/`.

The site's default live address is `https://commonplace.shadw.app/`: canonical URLs, `og:url`, the sitemap and the structured data use it. `og:image` is absolute for the same reason.

## Update the screenshots

```sh
cd prototype
node tools/build.mjs
node tools/site-shots.cjs /tmp/raw      # needs Playwright; takes fresh screenshots of the built game
python3 tools/site-images.py /tmp/raw ../site/img   # needs Pillow; writes the WebP and og.jpg
```

## Editing

The look is the game's own: cream paper, a dark-navy ink line, slate buttons and a yellow active state (see `prototype/THEME.md`). It follows the visitor's light or dark preference, works at phone width, and respects reduced motion. Keep new pages to the same two stylesheet variables and the same buttons.
