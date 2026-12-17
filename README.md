# Stately documentation

Next.js and Fumadocs site for Stately's product and package documentation.

## Local development

<!-- runtime and development command matching package.json#engines, packageManager, and scripts.dev -->

Requires Node.js 24 or newer and pnpm 11.

```bash
pnpm install
pnpm dev
```

The Portless URL is printed in the terminal. `pnpm dev` syncs external docs and
rebuilds the search index before starting Next.js.

<!-- AI chat environment from app/api/docs/chat/route.ts -->

Set `OPENAI_API_KEY` to use **Ask AI** locally. Search and the rest of the site
work without it.

## Application routes

<!-- public routes matching app route handlers -->

| Route            | Description                                           |
| ---------------- | ----------------------------------------------------- |
| `app/(home)`     | The route group for the landing page and other pages. |
| `app/docs`       | The documentation layout and pages.                   |
| `/api/search`    | Public documentation search.                          |
| `/api/docs/chat` | Public documentation AI chat.                         |
| `/llms.txt`      | Markdown links by task and the full page index.       |
| `/check`         | Pre-checked XState machine examples (see below).      |

`/check` shows example machines from `app/(home)/check/_examples` with check
results computed ahead of time; the page never checks code itself. After
changing an example, run a local statelyai/viz editor (its `POST /api/proof`,
with `PROOF_ALLOWED_ORIGINS=http://localhost:3000`) and regenerate the results
with `node scripts/build-check-examples.mjs` (set `PROOF_ENDPOINT` if it is not
`http://localhost:3100/api/proof`). The diagrams embed the editor; set
`NEXT_PUBLIC_STATELY_EDITOR_ORIGIN` to point them at a local or preview editor.

## Documentation UI

<!-- docs navigation and UI ownership matching app/docs/layout.tsx, lib/source.ts, and app/layout.tsx -->

The sidebar uses Fumadocs' source page tree. Local `content/docs/**/meta.json`
files define its labels, groups, and order; explicit links preserve flat page
URLs. External sources join the tree through the source manifest.

Search, page actions, buttons, and navigation links use built-in Fumadocs
components. Search keeps the configured production API endpoint. Ask AI is
available on documentation routes; `@fumadocs/ai-chat` provides its panel,
streaming Markdown, draft storage, and keyboard shortcuts. The AI SDK transport
uses `/api/docs/chat`; search tool results link back to documentation pages.

## Search metadata

<!-- search metadata and checks matching lib/seo.ts, lib/blog-aliases.mjs, app/(home)/page.tsx, app/(home)/_landing/sections/Faq.tsx, next.config.mjs, app/sitemap.ts, app/llms.mdx/[[...slug]]/route.ts, and scripts/check-seo.mjs -->

Public HTML routes declare canonical URLs on `https://stately.ai`, with shared
brand defaults and social cards from `lib/seo.ts`. Blog articles also publish
their frontmatter dates and authors as article metadata and BlogPosting
structured data. Markdown responses point to their HTML canonical through the
HTTP `Link` header.

The homepage links to state machine, statechart, and actor model introductions.
`/docs/state-machines-and-statecharts` introduces state machine basics.
`/docs/statecharts` covers statechart definitions, notation, and editable examples,
including the spelling state chart. `/docs/harel-statecharts` is the historical
paper companion. Each keeps its own canonical URL. The old
`/docs/xstate/basics/what-is-a-statechart` route redirects directly to `/docs/statecharts`.
The homepage FAQ structured data uses the same questions and answers as the visible FAQ.
Historical blog URLs in `lib/blog-aliases.mjs` redirect permanently to the
current article URLs. Next.js and the rendered SEO check share this reviewed
list. Article frontmatter changes do not alter these historical redirects.

The sitemap contains unique public page URLs and excludes legacy redirect
sources. It omits modification dates until a source of actual page updates is
available. Build time is not a page modification date.

To check rendered HTML, educational links, FAQ and article data, sitemap URLs,
every historical blog redirect, and Markdown headers, start the app and run:

```bash
pnpm seo:check http://localhost:3000
```

The check also accepts a deployed or preview origin. Expected canonical and
social URLs always use the production domain.
Every blog alias must redirect in one hop to an indexable article with its own
canonical URL. The check rejects duplicate sources, redirect chains, and alias
URLs in the sitemap. Preview deployments that send `noindex` require a local
production build to verify article indexability.

<!-- website analytics matching app/layout.tsx, app/(home)/_landing/shared.tsx, content/components/Embed.tsx, and content/docs/xstate.mdx -->

Production Vercel builds restore the existing `stately.ai` Plausible tracker,
including automatic pageviews and tagged click events. Preview and local builds
omit the script. The landing page editor button and XState overview edit links
use the `Editor CTA` event. Add that exact custom event goal in Plausible to
report these clicks. Signup and activation are separate measures. No prompt
text or user identifiers are added to analytics.

## Multi-Repo Docs Sync

This repo can ingest docs content from other `statelyai/*` repos and mount it
under a configured `stately.ai/docs/...` route.

The external docs manifest lives in `docs-sources.json`:

<!-- docs source manifest matching docs-sources.json -->

```json
[
  {
    "name": "Agent",
    "package": "agent",
    "source": "agent",
    "include": ["docs/**/*.md", "docs/**/*.mdx"],
    "mode": "workspace",
    "ref": "next"
  },
  {
    "name": "Graph",
    "package": "graph",
    "source": "graph",
    "mode": "workspace",
    "ref": "main"
  },
  {
    "name": "XState v6 beta",
    "package": "xstate-v6",
    "source": "xstate",
    "notice": {
      "title": "XState v6 is in beta",
      "description": "APIs and behavior may change before the stable release.",
      "type": "warning"
    },
    "include": [
      "docs/**/*.md",
      "docs/**/*.mdx",
      "packages/xstate-react/docs/**/*.md",
      "packages/xstate-react/docs/**/*.mdx",
      "packages/xstate-vue/docs/**/*.md",
      "packages/xstate-vue/docs/**/*.mdx",
      "packages/xstate-svelte/docs/**/*.md",
      "packages/xstate-svelte/docs/**/*.mdx",
      "packages/xstate-solid/docs/**/*.md",
      "packages/xstate-solid/docs/**/*.mdx",
      "packages/xstate-store/docs/**/*.md",
      "packages/xstate-store/docs/**/*.mdx",
      "packages/xstate-effect/docs/**/*.md",
      "packages/xstate-effect/docs/**/*.mdx"
    ],
    "mode": "workspace",
    "mounts": [
      { "source": "docs", "route": "" },
      {
        "source": "packages/xstate-react/docs",
        "route": "react",
        "title": "React"
      },
      {
        "source": "packages/xstate-vue/docs",
        "route": "vue",
        "title": "Vue"
      },
      {
        "source": "packages/xstate-svelte/docs",
        "route": "svelte",
        "title": "Svelte"
      },
      {
        "source": "packages/xstate-solid/docs",
        "route": "solid",
        "title": "Solid"
      },
      {
        "source": "packages/xstate-store/docs",
        "route": "store",
        "title": "Store"
      },
      {
        "source": "packages/xstate-effect/docs",
        "route": "effect",
        "title": "Effect"
      }
    ],
    "ref": "next",
    "route": "xstate/v6"
  },
  {
    "name": "SDK",
    "package": "sdk",
    "source": "viz/packages/sdk",
    "mode": "snapshot"
  },
  {
    "name": "CLI",
    "package": "cli",
    "source": "viz/packages/cli",
    "mode": "snapshot"
  },
  {
    "name": "MCP",
    "package": "mcp",
    "source": "viz/packages/mcp",
    "mode": "snapshot"
  }
]
```

Each entry means:

- `name`: display name in the docs sidebar
- `package`: stable source key and default route segment
- `source`: repo root or repo subpath to scan for docs content
- `notice`: optional source-wide callout shown on every page
- `ref`: Git branch or tag; defaults to `main`
- `include`: optional Markdown glob allowlist relative to `source`
- `mounts`: optional source-directory to route-directory mappings
- `mode`: optional; `"workspace"` compiles a locked GitHub checkout directly;
  `"snapshot"` commits generated docs for private sources
- `route`: optional public route prefix under `/docs`; defaults to
  `packages/<package>`

### How Sync Works

<!-- docs sync behavior matching scripts/docs-sync.mjs -->

The sync pipeline is implemented in `scripts/docs-sync.mjs`.

For a `"workspace"` source, `pnpm docs:lock` resolves `ref` to an immutable
commit in `docs-sources.lock.json`. Normal syncs check out that commit into
`.cache/docs-sources/<repo>/<commit>`. Fumadocs compiles the allowlisted files
directly as a workspace; the sync does not copy or rewrite Markdown. A clean
checkout already at the locked commit is reused without contacting GitHub.
`pnpm docs:watch` explicitly uses available sibling clones instead, so local
workspace documentation edits appear immediately during development.

To embed a simulation below a workspace Markdown example, add
`stately="Media player"` after `ts` on the opening code fence. Use a title
that identifies the machine. Include its complete definition and import
only from `xstate`. The site opens the simulation with child states expanded.
The installed package shows the same TypeScript example.

Other sources use the compatibility pipeline: resolve `../<repo>` locally,
scan the configured allowlist, flatten pages into a generated workspace, add
missing frontmatter, rewrite links/assets, and derive navigation. The app never
copies external docs into `content/docs`.

Snapshot sources are different: they write to `external-docs/<package>` so the
generated docs can be committed. In CI, if the private local source repo is not
available, the sync step uses the committed snapshot instead of cloning GitHub.

Use `pnpm docs:lock` intentionally to advance workspace sources to the latest
commit on their configured ref. Normal builds only consume the recorded commit,
so a branch update cannot silently change a deployment.

To advance one source, pass `--source <package>`; to pin it to a specific
commit instead of the tip of its ref, also pass `--commit <sha>`:

```sh
node scripts/docs-sync.mjs --update-lock --source xstate-v6 --commit <sha>
```

XState docs follow releases automatically. Every hour, the `Sync XState docs`
workflow reads statelyai/xstate's public GitHub releases. When the latest
`xstate@6.*` release on the ref that `docs-sources.json` tracks is newer than the
pinned commit, it pins `xstate-v6` to that release's commit and opens or updates
a pull request on the `docs-sync/xstate-v6` branch. Merge it to deploy. It never
moves the pin backward, and it needs no token from statelyai/xstate. Run the
workflow by hand from the Actions tab to sync right away, or pass a commit to
pin that commit, including an older one to roll back.

### Routing and Flattening

Workspace sources preserve their relative hierarchy under `route`. When
`mounts` are configured, each source directory maps to its mount route and its
`README.md(x)` maps to that route's index. Nested `docs/meta.json` files control
workspace navigation order and visibility.

Compatibility and snapshot sources flatten pages into their route namespace:

- Root `README.md` becomes the route index.
- Included nested `**/README.md(x)` become their parent path:
  - `src/formats/adjacency-list/README.md` -> `src-formats-adjacency-list.md`
- `docs/**/*.{md,mdx}` flatten into the same route namespace.
- Optional frontmatter `slug` overrides the flattened route segment.
- Duplicate flattened slugs fail the sync.
- A Fumadocs `docs/meta.json` `pages` array controls navigation order and
  visibility using the flattened page slugs.

For synced external docs, the pipeline also derives:

- `title` if frontmatter is missing
- `description` if frontmatter is missing
- `sourcePath` and `sourceUrl` pointing to the original file in GitHub

The first H1 in synced pages is stripped so the page title only renders once.
Linked source files and directories stay on GitHub. Only embedded local images
are copied into `_assets`.

### Overlapping Sources

Sources can overlap inside the same repo. More specific sources win.

Example:

- `{ "name": "SDK", "package": "sdk", "source": "viz/packages/sdk" }`
- `{ "name": "Viz", "package": "viz", "source": "viz" }`

In that case, `viz` automatically skips the `packages/sdk` subtree so the SDK
docs are not indexed twice.

### Commands

<!-- docs sync commands matching package.json#scripts -->

- `pnpm docs:lock`: update immutable workspace revisions, then sync
- `pnpm docs:sync`: sync external workspaces at their recorded revisions
- `pnpm docs:generate`: sync external workspaces and regenerate Fumadocs output
- `pnpm docs:watch`: use and watch available sibling source repos, then regenerate
- `pnpm dev`: run the app after a sync pass
- `pnpm build`: run sync and then a production build

## Illustrated examples

<!-- static example rendering from content/components/StatechartExample.tsx and lib/statechart-examples.ts -->

`StatechartExample` renders a local screenshot, descriptive alt text, and a
caption in the initial HTML. Set `display="inline"` to load the read-only `/viz`
editor as the example approaches the viewport. The image stays visible until
Viz sends `@statelyai.loaded` after its initial layout; iframe `load` alone does
not reveal the editor. Failed loads retain the image and offer a retry. This
mode requires the URL-embed readiness notifications from Viz.

The default `display="on-demand"` loads the editor when its keyboard-accessible
disclosure opens. Both modes allow simulation, parent-state expansion/collapse,
and pan/zoom, with parents initially expanded. Zoom and simulation controls
stay on the canvas; the command bar, breadcrumbs, and side panels are hidden.
Both embed modes use `min(640px, 60svh)`: at most 60% of the small viewport height,
with a 640px ceiling. This leaves room for captions and reading context on phones;
the small viewport unit keeps the canvas stable as browser toolbars retract.
Embeds and direct links follow the docs' resolved light/dark theme, including
manual theme choices. Links default to `theme=system` before hydration. Switching
the docs theme updates the iframe fragment without remounting it. Light and dark
screenshots keep the loading and failure states consistent with the page.
Without JavaScript, the theme-appropriate screenshot and direct link still work.

Coffee examples with a `sourceFile` in the registry also show an edit link and
a JSON download outside the disclosure. The `/embed?machine=…&format=xstate-json&mode=editing`
link carries the same public model as the read-only `/viz` fragment. Editing
requires sign-in and follows the editor account permissions. This standalone
view does not save to a workspace. Readers can export their edits, or import
the downloaded JSON into a project for persistence. Only public example source
belongs in these query URLs, which can appear in request logs. Do not replace
them with a link to the editor homepage that drops the model.

To add an example, put its XState JSON definition in
`public/assets/statecharts/examples`, register it in `lib/statechart-examples.ts`,
and capture its light and dark production editor views. Refresh the dark
capture manifest with `scripts/capture-statechart-dark-examples.mjs`. Use that ID in
`StatechartExample`; its source URL and screenshot dimensions come from the
registry. Asset provenance and capture details are in
`public/assets/statecharts/README.md`.

The Harel paper companion uses the same component with 28 native adaptations
registered in `lib/harel-statechart-examples.ts`. Its section/figure coverage,
model sources, screenshot hashes, capture workflow, and behavior checks are
documented in `public/assets/harel-statecharts/README.md`.

`StatechartActions` keeps each editor invitation in a native paragraph so MDX
cannot turn the link and following punctuation into separate blocks.

After a production build, run `node scripts/check-statecharts.mjs <base-url>`
to verify page roles, metadata, image fallbacks, exact-model edit/download
handoffs, discovery links, redirect, sitemap, and Markdown responses.

## Docs machine embeds

<!-- machine embeds matching content/components/Embed.tsx, content/components/inlineEmbedURL.ts, content/components/statelyVizFrame.ts, and content/docs/xstate.mdx -->

Docs MDX imports a checked-in Digraph, XGraph, or XState source and renders it
with `<Embed machine={machine} />`. Inline previews initialize the editor through
`createStatelyEmbed` from `@statelyai/sdk/embed` with `autoLayout: {}`. The editor
replaces saved canvas geometry after converting the machine. Docs passes the
source definition unchanged, including stored layout and note targets. This
requires SDK 0.54.0 or newer. Resize autopush is disabled for these read-only
previews so it does not move states independently of automatic layout.

The preview remains read-only and uses the SDK's click-to-interact gate. It loads
near the viewport and reports ready after the initial layout. Use
`mode="Simulate"` to include simulation controls. XState code and JSON previews
initially expand their parent states. Note targets and image attachments remain
part of the source example.

Fallback viewing links serialize the same source in the `/viz` URL fragment.
Edit links serialize it in `/embed?mode=editing`. Neither link rewrites layout.
URL-based `StatechartExample` frames retain their existing `/viz` loading path
and use `createStatelyInteractionGate`.

The two XState overview embeds set `editSource="docs-xstate-overview"` to show an
edit link alongside each preview. The `/embed` link uses the same definition
and format as `/viz` and sets `mode=editing`. After a production build, run
`node scripts/check-statecharts.mjs <base-url>` to check both links and their
payloads in the initial page HTML.

Run `node scripts/check-viz-embeds.mjs` to validate inline sources and reject
legacy embeds. Four unlisted case-study machine definitions were recovered from
the Registry database after the normal read API returned 403.

Run `pnpm exec playwright install chromium` once, then `pnpm test:viz-layout`
to check diagram geometry in the public editor. The headless browser loads the
Text, nested Video player and annotated dog-walk fixtures through the same SDK
initialization and iframe mounting code as Docs. It checks stale-coordinate
recovery, state/label overlap, nested child bounds and directional
note placement after images load, the viewport fits to content and layout
settles. It blocks analytics requests and does not create accounts or save models. Set
`VIZ_LAYOUT_ARTIFACT_DIR=/tmp/docs-viz-layout` to retain screenshots.

The annotated dog-walk example uses image attachments with retained size hints
and explicit note targets. Its note positions are layout inputs, so they start
at the origin instead of relying on old coordinates to infer their targets.

The `Docs diagram layout` workflow runs these checks for relevant pull requests
when GitHub Actions is enabled for the repository.
