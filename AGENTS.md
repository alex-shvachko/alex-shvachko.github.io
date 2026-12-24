# AGENTS.md

Alex Shvachko's portfolio: a static site served by GitHub Pages at alexshvachko.com (`CNAME`, `.nojekyll`). Pushing `main` is the deploy.

`CLAUDE.md` carries the same instructions. Change both together.

## Commands

There is no `package.json`, build step, linter, test suite or CI. HTML, CSS and JS are hand-written and served from the repo root.

- **Preview:** `Preview Website.cmd`, or `node tools/preview-server.mjs [port]` (default `4174`). Don't use `file://`: the page needs an import map, an ES module and HTTP Range requests for the videos. `Preview Website.cmd` leaves a hidden `node` server running and reuses it next time.
- **Verify a change:** load the page and watch the console. Check light and dark (`data-theme` on `<html>`), a narrow phone width, and `prefers-reduced-motion: reduce`.
- **Dust particle count:** `?dust=N` overrides it.

## Architecture

**Two generations share the repo.** The current site is `index.html` with `assets/hairline/`, `assets/motion/` and `assets/particles/`. `projects/`, `services/` and `coming-soon/` are the earlier site, using `assets/css/styles.css`, `assets/js/` and CDN scripts. `index.html` doesn't link to them.

**Script order is the dependency graph.** `index.html` loads classic `defer` scripts that talk through `window` globals:

1. `hairline/kernel.js` defines `window.HL`, the vendored [hairline](https://github.com/lucasmarkes/hairline) package. Don't edit it.
2. `forest.js` and `cosmos.js` define the factories `HLForest` and `HLCosmos`.
3. `world.js` owns the fixed `.world` SVG, camera and animation loop, and publishes `window.World`. `particles/dust.js` and `motion/connectors.js` need it, so they load after it.
4. The rest work on the page's DOM. `figures-mount.js` is the only `type="module"` script.

**One world, four stages:** Home, Journey, Projects, Contact, on one page over one line-drawn world. Scroll steers a single camera. Read it from `window.World` and don't add a second one. Theme tokens are in `assets/motion/portfolio.css`; each stage has its own CSS file in `assets/motion/`.

**Theme:** an inline script in `<head>` reads `localStorage.theme` and defaults to light whatever the OS says. `hairline/chrome.js` owns the switch.

**Content lives in `index.html`.**

- The five `.journey-card`s drive the trail markers in `world.js` and the skill groups in `motion/journey.js`, matched by index. `world.js` lays out the wide trail only when there are exactly five, so changing the count means changing all three.
- A project is a `.project-tile` with `data-category` and `data-order`. The same tiles feed the folder archive (`hairline/archive.js`, on the `projects:render` event from `motion/projects.js`) and the grid. `data-category` must match a `data-filter` button exactly.
- A tile's gallery is in `motion/project-media.js`, keyed by `data-order` as a string. `data-preview` plays a live iframe in the archive.

**Self-contained pieces:** `assets/butterfly-experience/` is a compiled bundle with no source here, so replace it whole. Each folder in `assets/motion-ads/` is a standalone film with its own entry page.

**Secrets:** `.env` is ignored and `.env.example` holds the empty `HF_API_KEY` placeholder. This repo is published as a website, so no key belongs in any committed file or browser asset.

## Design

`DESIGN.md` is the source of truth for the current look. The rules that most affect code:

- Every effect has a `prefers-reduced-motion` path, and every loop sleeps when off screen or at rest.
- Redraw only what changed, and never write a per-frame value to `<html>`.
- Restyling keeps the four stages, their order and their content.
- Line drawings get no fills, gradients, glows or coloured shadows. Words go in labels outside them. Blue (`accent`) marks only the live point.

`DESIGN.md` mentions a sound switch that `chrome.js` doesn't implement. Trust the code where they disagree.

## Local skills

`.claude/skills/` is gitignored, so these exist only on machines where they were installed: `design-taste-frontend`, `ui-ux-pro-max`, `antialgorithm`, `scrolltide-ai-studio`. `DESIGN.md` wins over a skill's style advice unless the task is to change the design.
