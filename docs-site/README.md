# Docker, Explained — Docs Site

A Nextra-based documentation site for the "Docker, Explained" guide.

## Run Locally

```bash
cd docs-site
npm install
npm run dev
```

Then open <http://localhost:3000>.

## Build for Production

```bash
npm run build
```

This generates a static export in `out/` (because `next.config.mjs` has `output: 'export'`) — ready to deploy anywhere that serves static files.

## Project Layout

```
docs-site/
├── package.json
├── next.config.mjs          # Nextra + Next.js config
├── theme.config.tsx         # site title, logo, footer, theme tweaks
├── tsconfig.json
├── pages/
│   ├── _meta.json           # top-level sidebar order
│   ├── index.mdx            # home page
│   ├── concepts/            # "why and how" pages
│   │   ├── _meta.json
│   │   └── *.mdx
│   └── commands/            # CLI reference pages
│       ├── _meta.json
│       └── *.mdx
└── public/                  # static assets (favicon, images)
```

## Adding a New Page

1. Create `pages/<section>/my-page.mdx` with your content.
2. Add `"my-page": "Sidebar Label"` to the matching `_meta.json` to control the order and label.
3. Save — the dev server hot-reloads.

## Deploying

The simplest path:

1. Push this repo to GitHub.
2. Import it on [Vercel](https://vercel.com/new) — it auto-detects Next.js.
3. Done. Every push to `main` redeploys.

Other options that serve static sites equally well:

- **Cloudflare Pages** — connect repo, build command `npm run build`, output dir `out`.
- **Netlify** — same.
- **GitHub Pages** — build locally or via Actions, push `out/` to `gh-pages` branch.

## Customizing the Theme

Edit `theme.config.tsx`:

- `logo` — text + emoji shown top-left
- `project.link` and `docsRepositoryBase` — point to your GitHub repo
- `footer` — bottom of every page
- `primaryHue` / `primarySaturation` — accent color
- `banner` — the dismissible top banner (delete to remove)

## Source Markdown

The original long-form notes live one level up at:

- `../Docker.md` — the conceptual deep dive
- `../Command.Docker.md` — the CLI reference

The MDX pages in this site are derived from those.
