# AGENTS.md

Alex Shvachko's portfolio: a static site served by GitHub Pages at alexshvachko.com (`CNAME`, `.nojekyll`). Pushing `main` is the deploy.

`CLAUDE.md` carries the same instructions. Change both together.

## Commands

There is no `package.json`, build step, linter, test suite or CI. HTML, CSS and JS are hand-written and served from the repo root.

- **Preview:** `Preview Website.cmd`, or `node tools/preview-server.mjs [port]` (default `4174`). Don't use `file://`: the page needs an import map, an ES module and HTTP Range requests for the videos. `Preview Website.cmd` leaves a hidden `node` server running and reuses it next time.
- **Verify a change:** load the page and watch the console. Check desktop, a narrow phone width, and `prefers-reduced-motion: reduce`, and scroll the whole page in each.

## Architecture

**Three generations share the repo.** The current site is `index.html` with `assets/story/`. It reuses `assets/motion/project-media.js` and `assets/motion/model-viewer.js`. The rest of `assets/motion/`, `assets/hairline/` and `assets/particles/` is the previous line-drawn site. `projects/`, `services/` and `coming-soon/` are older still. `index.html` links to none of those.

**One avatar, four parts:** Home, Path, Projects, Contact, on one page. A fixed canvas holds Alex's 3D avatar and scroll moves one camera around it.

- `story.js` reads the scroll. Each `[data-shot]` element names a camera shot in `WIDE` (desktop) and `TALL` (phone) and the shots blend between them. It also sets the ground tint, lands the patches and picks the animation. The loop sleeps while the projects cover the avatar.
- `avatar.js` loads `alex-avatar.glb` (needs `MeshoptDecoder`), lights it, and exposes `wanted` (the camera target), `play`, `face` and `aimAt`.
- `rig.js` is minified code lifted from `AlexAvatar.html`: hair and cloth springs, gaze and facial expressions. Don't edit it by hand.
- `patches.js` draws the patches and bends them onto the face. A patch's place is a `SEATS` entry measured on this model, so a new avatar model needs new seats.
- `projects.js` runs the filters, row previews, wall videos and the project viewer.

**Content lives in `index.html`.**

- A place on the path is an `article.stop`. Its `id` must match a key in `DRAW` and `PATCHES` (`patches.js`), and in `WIDE`, `TALL` and `TINT` (`story.js`). The stops and the first entries of `PATCHES` are matched by order.
- A project is an `li` in `.rows`. `data-open` is its key in `project-media.js`, and the wall buttons open the same key. Filters are built from `data-category`.

**Avatar source:** `AlexAvatar.zip` (Blender file, textures, demo page) is ignored by git because it is over GitHub's file limit.

**Self-contained pieces:** `assets/butterfly-experience/` is a compiled bundle with no source here, so replace it whole. Each folder in `assets/motion-ads/` is a standalone film with its own entry page.

**Secrets:** `.env` is ignored and `.env.example` holds the empty `HF_API_KEY` placeholder. This repo is published as a website, so no key belongs in any committed file or browser asset.

## Design

`DESIGN.md` is the source of truth for the current look. The rules that most affect code:

- Every effect has a `prefers-reduced-motion` path, and every loop sleeps when off screen.
- Words never sit on the face. On phones they go below it, and they fade before they scroll over it.
- The page keeps its four parts and their order.

## Local skills

`.claude/skills/` is gitignored, so these exist only on machines where they were installed: `design-taste-frontend`, `ui-ux-pro-max`, `antialgorithm`, `scrolltide-ai-studio`. `DESIGN.md` wins over a skill's style advice unless the task is to change the design.
