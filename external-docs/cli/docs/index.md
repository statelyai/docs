---
title: "statelyai"
description: "statelyai discovers local machine source files and can connect them to Stately Studio. Use it locally to inventory machines, or connect a project to open, compare, push, and pull machines."
sourcePath: "packages/cli/README.md"
sourceUrl: "https://github.com/statelyai/docs/blob/main/external-docs/cli/docs/index.md"
---

`statelyai` discovers local machine source files and can connect them to
Stately Studio. Use it locally to inventory machines, or connect a project to
open, compare, push, and pull machines.

## Run the CLI



Run without installing:

```bash
npx statelyai --help
```

Or install it globally:

```bash
npm install --global statelyai
```

## Choose a workflow



| Goal                                  | Command                                                                                                      | Writes                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| Measure source transition outcomes    | `statelyai coverage model.ts --execute --cases cases.json`                                                   | Coverage report and optional Viz graph                   |
| Render a machine as SVG              | `statelyai render machine.ts -o machine.svg`                                                                | SVG file                                                 |
| List local machines                   | `statelyai scan`                                                                                             | Nothing                                                  |
| Export a machine for documentation    | `statelyai export machine.ts --format mermaid --out docs/machine.mmd`                                         | Artifact file, when `--out` is supplied                   |
| Edit local machines visually          | `statelyai open [file]`                                                                                      | Local source, when you save in the editor                |
| Set up or update a project            | `statelyai init --local`                                                                                     | `statelyai.json` and safe tooling setup (see `init`)     |
| Set up project sync                   | `statelyai init`                                                                                             | Remote project, plus everything `init --local` writes    |
| Inspect project machines              | `statelyai status`                                                                                           | Nothing                                                  |
| Connect to a Studio project           | `statelyai link --project <id>`                                                                              | Project association in `statelyai.json`                  |
| Associate an existing machine         | `statelyai link <file> --machine <id>`                                                                       | Selected source machine ID comment                       |
| Preview project uploads               | `statelyai push --dry-run`                                                                                   | Nothing                                                  |
| Upload local machines                 | `statelyai push [file]`                                                                                      | Remote machines and local `@statelyai` IDs               |
| Download project machines             | `statelyai pull`                                                                                             | Linked local files and new files under `newMachinesDir`  |
| Compare two machines                  | `statelyai diff <source> <target>`                                                                           | Nothing                                                  |
| Fail on differences in CI             | `statelyai diff <source> <target> --fail-on-changes`                                                         | Nothing                                                  |

## Quick start



For hosted Stately, authenticate once:

```bash
statelyai login
```

Initialize local discovery, then choose the Studio project:

```bash
statelyai init --local
statelyai link --project <project-id-or-url>
```

`init` scans for machines, proposes `include` globs and other setup, and asks
before each change. See [`init`](#init) for everything it sets up.

For local discovery without authentication or a Studio project:

```bash
statelyai init --local
statelyai status
```

Run `statelyai link` later to choose a Studio project without losing discovery
globs. Plain `init` still supports the existing connected setup for compatibility.

To list machines without creating any config:

```bash
statelyai scan
```

Preview the files and remote operations:

```bash
statelyai push --dry-run
```

Then push and pull:

```bash
statelyai push
statelyai pull
```

`push` creates remote machines for unlinked source machines, updates already
linked machines, and writes returned IDs into source comments. Updating a
linked machine preserves Studio layout, colors, and annotations for unchanged
states while applying local structural changes. New states use default layout.
`pull` updates linked files. If `newMachinesDir` is configured, it also creates
local files for machines that exist only in the Studio project.
Push re-reads and retries when it observes a concurrent Studio edit. Registry
updates do not yet expose an atomic revision precondition, so avoid editing the
same machine in Studio during a push.

`open` restores layout, colors, annotations, and canvas assets from Studio for
machines with an `@statelyai id`. Unlinked machines keep only non-inferable
presentation values (canonical coordinates, colors, annotations, and canvas
assets) in `.statelyai/local.json` at the project root; machine structure is
not duplicated. The CLI uses Git's repository-local `.git/info/exclude`
mechanism for this local-only file. It is available to the CLI and VS Code on
this checkout, and file locking preserves both hosts' concurrent updates, but
it is not shared until the machine is linked to Studio. Linked presentation
saves merge into Studio's current structure with an atomic `updatedAt` guard.
Outside a Git repository, run `statelyai open` from the VS Code workspace root
so both hosts use the same sidecar.
Where unambiguous, older CLI sidecars keyed by display name are read and
migrated to the shared machine key on the next save.
New states keep their generated coordinates when clear, or move beside
existing states when they would overlap restored layout.

`statelyai open ./machines.ts` supports local editing without linking or a
Studio account. Files using runtime aliases such as `@airconsole/xstate6` can
contain multiple machines. Select a machine in the project panel before editing.
The browser URL identifies the selected machine as `/machines/<source-reference>`.
Unnamed machines and duplicate source references use an encoded machine ID.
Copy the URL to reopen the same machine while the CLI is running. Editor query
parameters, including open panels and view settings, remain in the URL. Back and
Forward switch machines without reloading the editor. Credentials are excluded.
Static actor registrations such as `actors: { child: childMachine }` link an
invocation to `childMachine` in the same source file.
The page remains within the viewport; Code and inspector panels scroll internally.

Open sessions follow named source machines when declarations move. If a source
symbol is removed or renamed,
reopen the file to refresh the project.
Saving applies source edits to that machine and stores visual changes, including
screenshots, separately. Visual edits show the same Save action as source edits;
a successful visual save reports "Visual changes saved." Presentation follows
unchanged state keys. Renaming state keys outside the editor can require
reattaching visual settings.

Inline child machines can be selected and saved independently. Machines declared
after an inline child retain their source identity.

Save uses the current diagram while its generated code preview is updating.
Manually applied source edits remain part of the saved file.

Empty event schemas inferred by the editor do not block source saves. Authored
and nonempty schemas remain protected by source verification.
When verification rejects a save, its error identifies the differing configuration
path. The source file remains unchanged.

Linking associates local source with a Studio machine. Push uploads machine
structure; pull downloads it. These commands are optional for local editing and
inspection. Local presentation data stays in this checkout until linked.

## Local setup and Studio linking



Local editing with `open` needs no Studio association. `link --project` selects
the project used by `push` and `pull`. `link <file> --machine` associates one
source machine with an existing Studio machine. Linking changes associations;
it does not compare definitions or transfer layouts.

An invocation that opens another machine from the same source file is a source
actor reference. Actor registrations resolve these references without Studio.

Local configuration, Studio association, and data sync are separate steps:

```bash
statelyai init --local
statelyai login
statelyai link --project <project-id-or-url>
statelyai push --dry-run
statelyai push
```

`link` without flags offers a project picker in an interactive terminal. In
scripts, pass `--project` or explicitly create a project:

```bash
statelyai link --create --name "Checkout" --visibility Private
```

Link an existing remote machine to local source without uploading or downloading
its definition:

```bash
statelyai link ./test.ts --machine <machine-id-or-url>
```

The remote machine must belong to the connected project. For a file containing
multiple machines, select one with `--machine-index 0` (zero-based). This changes
only the selected machine's `@statelyai id` comment. It does not compare or
reconcile the two definitions. Review `push --dry-run` and choose `push` or `pull`
when ready to sync; `linked` describes association, not equality.

An inline child machine shares its parent's source declaration, so it cannot own
an independent `@statelyai id` comment. Move the child to its own top-level
declaration before linking it. The CLI can still open an unlinked inline child;
its presentation stays in the local sidecar.

Use `--force` to replace an existing project or machine association. Changing the
project retains existing source machine IDs. `link` preserves discovery globs and
local writeback settings; it does not scan or include new files automatically.
Plain `init` retains its existing Studio-connected behavior for compatibility.
The executable remains `statelyai`.

```mermaid
stateDiagram-v2
    [*] --> Unconfigured
    Unconfigured --> Local: init --local
    Unconfigured --> Connected: init (compatibility)
    Unconfigured --> Connected: link
    Local --> Connected: link
    state Connected {
        [*] --> LocalOnly
        LocalOnly --> Linked: link file --machine (association only)
        LocalOnly --> Linked: push (create remote + upload + ID)
        Linked --> Linked: push (upload)
        Linked --> Linked: pull (download)
    }
```

Authentication is independent of this state machine. `open`, `scan`, and
`push --dry-run` do not establish machine links. `init` proposes source globs
from the machines it finds. Project-wide `pull` creates
remote-only files only when `newMachinesDir` is configured.

## Authentication



Browser OAuth is the default:

```bash
statelyai login
```

Use an API key instead:

```bash
statelyai login --api-key
```

Create or manage keys in [Stately API key settings](https://stately.ai/registry/user/my-settings?tab=API+Key).

For noninteractive input:

```bash
printf '%s\n' "$STATELY_API_KEY" | statelyai login --stdin
```

For automation, prefer an environment variable instead of storing a
credential. By default, resolution order is:

1. `STATELY_ACCESS_TOKEN`
2. `STATELY_API_KEY`
3. `NEXT_PUBLIC_STATELY_API_KEY`
4. the credential stored by `statelyai login`

The CLI loads `.env.local` from the current directory before resolving these
variables. Only Stately settings are read from it (`STATELY_*`,
`NEXT_PUBLIC_STATELY_*`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_BETA_EDITOR_URL`),
and only when the shell has not set them. Other variables, such as
`STATELYAI_CONFIG_DIR`, `XDG_CONFIG_HOME` or `GIT_*`, are ignored.

A stored credential is sent only to the host it was issued for. A credential
from a hosted Stately login works with `stately.ai` and `editor.stately.ai`.
Credentials stored by earlier CLI versions count as hosted Stately credentials.
When a command targets another host, it stops with an error instead of sending
the stored credential. `open` withholds the stored credential from another
editor host and offers sign-in to that host. Credentials from environment
variables are sent to whichever host the command targets.

After browser sign-in while `open` is running, that editor session uses the
current stored credential instead of a rejected environment credential.
Sign-in prints an authorization URL only if automatic browser opening fails.

Use `statelyai status --auth` to report the selected source without printing
the credential. `statelyai logout` removes stored credentials but does not modify
environment variables.

Stored credentials use macOS Keychain or Linux Secret Service when available,
with a private config file as fallback. Set `STATELYAI_CREDENTIALS_BACKEND=file`
to force file storage, or `STATELYAI_CONFIG_DIR` to choose its directory.
Stored OAuth sessions refresh automatically before expiration. If the OAuth
server rejects the refresh token, the CLI removes the unusable credential and
directs you to run `npx statelyai login`. Transient refresh failures preserve
the credential so a later command can retry.

## `statelyai.json`



`push` and `pull` use `statelyai.json` from the current directory unless
`--config` supplies another path.

```json
{
  "$schema": "https://stately.ai/schemas/statelyai.json",
  "version": "1.0.0",
  "projectId": "project_123",
  "studioUrl": "https://stately.ai",
  "defaultXStateVersion": 5,
  "sourceUpdateStrategy": "preserve",
  "include": ["src/**/*.ts"],
  "exclude": ["**/*.test.*", "**/*.spec.*"],
  "newMachinesDir": "src/machines"
}
```

| Field                  | Purpose                                                                 |
| ---------------------- | ----------------------------------------------------------------------- |
| `$schema`              | Published JSON Schema URL.                                              |
| `version`              | Config format version. Currently `1.0.0`.                               |
| `projectId`            | Remote Studio project ID. Omitted for local-only projects.              |
| `studioUrl`            | Studio API origin. Omitted for local-only projects.                     |
| `defaultXStateVersion` | XState version used when creating remote machines. Minimum `5`.         |
| `sourceUpdateStrategy` | Visual writeback mode: `preserve` or `rewrite`. Defaults to `preserve`. |
| `hooks.afterSync`      | Command `open` runs after writing source, e.g. a formatter.             |
| `include`              | Source globs used by project-wide `push` and `pull`.                    |
| `exclude`              | Globs removed from discovery. Defaults to tests and specs.              |
| `newMachinesDir`       | Destination for remote-only machines created by `pull`.                 |
| `storage`              | `local` keeps models and specs in `.statelyai/`. Defaults to `hosted`.  |

Project-wide discovery identifies configured JavaScript and TypeScript files
that import XState and call `createMachine(...)` or `.createMachine(...)`.



Remote commands call the server-owned `/api/v1` resource contract on the editor
API server. Existing configs need no change: a `studioUrl` pointing at hosted
Stately (`stately.ai` or `www.stately.ai`) resolves to
`https://editor.stately.ai` at request time, and the file is never rewritten for
this. Any other `studioUrl`, such as a self-hosted origin, is used as-is.

Mutating project commands rewrite legacy configs with one `sources` entry to
the current top-level shape. `status` and `push --dry-run` normalize legacy
config in memory without writing it. Multiple legacy entries cannot be merged
safely and require manual migration.

## Commands



### `export`



Convert a source file or stdin through the Stately conversion API. Application
code is parsed statically. This command sends the original source and reachable
dependency snapshots to the conversion API and requires a running conversion
service.

```bash
statelyai export machine.ts --format mermaid
statelyai export machine.ts --format mermaid --out docs/machine.mmd
statelyai export machine.ts --format mermaid --out docs/machine.mmd --check --json
cat machine.scxml | statelyai export - --from scxml --format mermaid
statelyai export machines.ts --machine-index 1 --format mermaid --json
statelyai export machine.ts --format tla --rules machine.rules.json --out spec/Machine.tla
```

`--format` is required: `mermaid`, `d2`, `scxml`, `xgraph`, `xstate`, or `tla`.
The input format is inferred from its extension or content; `--from` overrides
inference. Input formats are `xstate`, `xgraph`, `digraph`, `mermaid`, `scxml`,
`d2`, and `structurizr-json`. JSON input defaults to XGraph, or Digraph when it
contains `rootNode`. A file containing several machines requires the zero-based
`--machine-index`. Source extraction respects its importing package's XState
version and retains supplied imports. XGraph output keeps positions and routing
styles and omits cached transition paths.

Without `--out`, stdout contains only the artifact. Warnings go to stderr.
With `--out`, the artifact is replaced atomically and the status goes to stderr.
`--json` instead prints `{ ok, format, content, warnings, status }` to stdout.
With `--out`, it returns `out` and the artifact byte count (`bytes`) instead of
repeating the file content. Mermaid output omits behavior it cannot represent;
inspect `warnings` before treating it as a complete model.

`--format tla` requires `--rules` and an `--out` path ending in `.tla`. The
rules file uses the
native rules format
and supplies context domains, guard and action expressions, and the rules to
check. The file name without `.tla` becomes the module name, because TLC
requires them to match. The command writes the TLC configuration beside the
module (`spec/Machine.cfg`), and `--check` compares both files. `--json` output
also includes `config` and the rule `manifest`.

`export` defaults to `https://editor.stately.ai`. It does not read `studioUrl`
from repository configuration. Pass `--base-url` to select another origin.

`--check` requires `--out` and compares exact artifact bytes without writing.
A missing output is stale. Exit codes are `0` for success or matching output,
`1` for stale output, and `2` for a usage or conversion error. In JSON mode,
errors return `{ ok: false, error: { code, message, status?, retryable?, issues? } }`.
Requests time out after 30 seconds. Existing credentials are optional for
anonymous conversion; larger source snapshots require authentication. See the
Convert API limits.

### `coverage`

Extract source outcomes without executing the model, or add `--execute --cases
cases.json` to search and replay witnesses. See [Source transition
coverage](#source-transition-coverage) for dependency requirements and outputs.

### `login`

Store an OAuth credential or API key.

```bash
statelyai login
statelyai login --api-key
```

Flags: `--api-key`, `--stdin`, `--base-url`.

### `logout`

```bash
statelyai logout
```

`logout` deletes stored credentials. Environment variables are unchanged.

### `status`

Inspect the configured project and classify local and remote machines:

```bash
statelyai status
```

Statuses are `linked`, `local-only`, `remote-only`, and `missing-remote`.
Local-only configs require no credentials and never contact Studio.
Use `--json` for automation or `--auth` to show only credential resolution.
`status` is read-only and never migrates `statelyai.json`.

Flags: `--config <path>`, `--base-url <url>`, `--json`, `--auth`.

### `link`

Connect to Studio without moving machine definitions:

```bash
statelyai link --project <project-id-or-url>
statelyai link --create --name "Checkout"
statelyai link ./test.ts --machine <machine-id-or-url>
```

Flags: `--project <id|url>` or `--create`, `--name`, `--visibility`,
`--machine <id|url>`, `--machine-index <zero-based-index>`, `--config`,
`--base-url`, `--force`. See [Local setup and Studio linking](#local-setup-and-studio-linking).

### `init`



Set up Stately in a project, or update the setup later. `init` writes
`statelyai.json` (local, or connected to a Studio project), then makes the
changes it can make safely and asks before each one:

```bash
statelyai init --local      # local config, no account needed
statelyai init              # create or reuse a Studio project
statelyai init --yes        # apply every safe change without asking
```

| Detects                                                    | Change                                                                           |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Files with XState machines                                 | Adds `include` globs (and `newMachinesDir` on a new config)                      |
| Prettier, Biome or dprint; ESLint                          | Sets `hooks.afterSync`, e.g. `npx prettier --write {files} && npx eslint --fix {files}` |
| ESLint with `eslint.config.*` exporting an array, `defineConfig()` or `tseslint.config()` | Adds `@statelyai/eslint-plugin`'s `configs.recommended` and the dev dependency |
| `.gitignore` without `.statelyai/`                         | Adds `.statelyai/`                                                               |

Run `init` again at any time. It reuses `statelyai.json` and proposes only
what is new: globs for machines that are not included yet, an `afterSync`
change when the formatter changed (a hand-written command is kept), and
whatever ESLint or `.gitignore` setup is missing. It lists include globs that
no longer match any machine but does not remove them. It never edits through a
symlink, adds the ESLint import only together with the dev dependency, and
leaves a config with several legacy `sources` entries for you to merge.

`init` ends with a report: what it did, what was already set up, and a
**Left to do** list of anything it could not do safely, such as running your
package manager's install, a legacy `.eslintrc` or an ESLint config shared from
a monorepo root, or more than one formatter. Without an interactive terminal
and without `--yes`, it only prints the changes it would make.

For state machine review comments on pull requests, install the
[StatelyAI GitHub App](https://github.com/apps/statelyai); `init` suggests it
when the repository has a GitHub remote.

With `--yes` and no sign-in, `init` sets up a local config and adds
`statelyai login` and `statelyai link` to the list.

To have a coding agent finish the setup, give it this prompt:

```text
Run `npx statelyai init --yes` in this project. Then finish every item it lists under "Left to do", and show me the changes.
```

Flags:

- `--yes`, `-y` applies every safe change without asking.
- `--local` skips authentication and remote project creation.
- `--name <name>` sets the remote project name.
- `--visibility Private|Public|Unlisted` defaults to `Private`.
- `--force` replaces an existing config.
- `--base-url <url>` overrides the Studio API origin.

`--scan` is still accepted; `init` always scans now.

### Alternate XState runtimes



`open` recognizes v6 transition-function syntax in alternate runtimes such as
`@airconsole/xstate6`, including named `setup` variables. A separate `xstate` v5
dependency does not determine the version of a machine using that runtime.
Importing a machine for visualization does not execute its authored actions or
async actor implementation.

### `render`



Render a local XState source file or JSON config as a self-contained SVG:

```bash
statelyai render src/checkout.machine.ts -o checkout.svg
statelyai render machine.json --direction right > machine.svg
cat machine.json | statelyai render - > machine.svg
```

The command shares the editor's presentation model, CSS color palette,
typography, effect sections, tags, branch labels, icons, layout engine, and
router. Native Canvas measures text; Pretext wraps descriptions. The SVG
embeds Inter's Latin font. It does not require Chromium, a running server,
or authentication. The API, SDK `visualize` method, and MCP diagram tools
use the same native renderer for SVG and PNG.

Source is read statically without executing application code. Use a file
containing one machine. Relative imported state definitions are resolved with
the local editor source resolver. Multi-target transitions draw every
destination, with cards marked as simultaneous branches. Dynamic source may
produce warnings or fail to convert. `--direction` accepts `down` or `right`.

The native renderer measures and paints the same content blocks. Browser and
native text rasterization and compound-state spacing can still differ. Rich
Markdown, structured parameters, context updates, metadata, and embedded assets
do not have full visual parity. Other writing systems use an available
fallback font. See the editor comparisons.

For CI, install the CLI and render the source in a build step:

```yaml
- run: npm install --global statelyai
- run: statelyai render src/checkout.machine.ts -o docs/checkout.svg
```

### `scan`

List every local XState machine without authentication or `statelyai.json`:

```bash
statelyai scan
statelyai scan --json
```

The output includes the machine symbol, source file, line, and linked Stately
ID when present.

### `open`

Start a local bridge and open every machine in one source file as a workspace:

```bash
statelyai open src/checkout.machine.ts
```

The workspace also includes machines from local files that the file imports,
directly or indirectly, so opening a root actor shows every actor it uses.
Pass a folder to open every machine in it, or omit the path to discover every
machine in the current worktree:

```bash
statelyai open src/game
statelyai open
```

For registered source formats, run `npx statelyai open` in the project folder.
You do not need a project configuration file or a separate parser install.
The CLI checks file extensions and text markers locally against Stately's
signed adapter catalog at `/api/adapters/v1/index.json` on the editor host.
It downloads matching parsers by digest. Registry
requests contain no source text or local paths.

The CLI checks for catalog updates after 24 hours. If the registry is
unavailable, it can reuse a verified catalog and cached parsers. The editor
still needs its usual connection. A parser receives the basename and text of
one file at a time, up to 2 MiB. It runs without filesystem or network access.

Select a transition. If the adapter supports reconnecting it and you have
edit access, drag the target handle to an existing state. Dropping it saves
the new target in the source file.

To rename a supported state, select it, press Enter, type the new name and
press Enter again. The editor updates the declaration and its references in
that machine. Press Escape to cancel before saving.

The CLI checks both edits before writing and skips the afterSync hook.
If the source changed on disk,
refresh the diagram before retrying. For other edits, change the source and
save to refresh the diagram. Native machines in the same workspace keep their
usual editing and simulation permissions. The `scan`, `link`, `push` and `pull` commands
do not load adapters.

The workspace sidebar starts collapsed. Select a machine there without opening
a separate browser tab.



Choose the initial machine by its source symbol or display name:

```bash
statelyai open src/checkout.machine.ts --machine checkoutMachine
statelyai open src/checkout.machine.ts --machine-index 1
```

The index is zero-based and requires a file. Both options retain the other
machines. Unknown or ambiguous names produce an error. Use one selector.
Without a selector, the editor starts on the system's root actor: the one
machine that uses other opened machines and that no opened machine uses. When
there is no single root, it starts on the first machine.
The editor follows the system color scheme by default.

To inspect a running application in the same CLI page, pass the inspector URL
provided by your application's inspector, or a direct WebSocket relay URL:

```bash
statelyai open src/checkout.machine.ts --inspect "wss://relay.example/?r=checkout"
```

Inspector views require a loopback host such as `127.0.0.1` or `localhost`.
The local page contains no viewer ticket. Its inspector route resolves the
viewer URL when opened. Hosted SDK links are claimed once per CLI process;
reloads and Open inspector separately reuse the claimed viewer URL. If its
ticket expires, use a fresh viewer link. For account-restricted links, sign in
through the hosted link in your browser and pass the resolved inspector URL.

Editor and Inspector buttons switch views without closing either session or
losing unsaved edits. Runtime snapshots do not write to the source file. Start
your application with inspection enabled; this option creates a viewer and does
not start actors. The viewer needs access to the relay and any required viewer
ticket. Use an HTTP editor URL for a local `ws://` relay because browsers block
insecure WebSocket connections from HTTPS pages. An inspector page that cannot
be framed can be opened with Open inspector separately.
See actor inspection.

### Sharing layouts and screenshots



For Git-based sharing of existing local layouts, explicitly track the sidecar:

```bash
git add -f .statelyai/local.json
git commit -m "Share machine presentation"
```

The default exclusion applies to untracked files. Once tracked, later changes
appear in Git normally. Commit the source with the sidecar. Repository-relative
machine paths and source symbols must match across checkouts. Saved metadata
includes coordinates, colors, annotations, and canvas assets such as screenshots.
Resolve concurrent JSON edits before reopening the editor.

For Studio-based sharing, link each source machine to its Studio machine before
editing presentation. Visual saves then use Studio metadata, which other linked
checkouts can load. Project linking alone does not link individual machines.
Neither `link` nor `push` migrates existing `.statelyai/local.json` presentation.

### Saving values and editing schemas



Save in the editor before checking action parameters or actor input in the
source file. A successful save updates the selected machine. Validation and
source-preservation errors leave the file unchanged.

Literal actor inputs open as fields. Use code mode for expressions such as
`({ context }) => ({ userId: context.userId })`. Object schemas open in Fields
mode. JSON mode supports required fields and advanced constraints. Schemas that
cannot be represented as fields, including typeless properties and name-dependent
constraints, open in JSON mode. Async actor previews show retained implementation
source, input, schemas, and handlers without running application code.

Root input, output, and event schemas in XState v6 save back to their authored
`setup` or `createMachine` definition. Field renames preserve unchanged validators
and comments. Deleting a field also removes its required entry. JavaScript
schema generation uses an existing Zod import. Shared setup bindings, dynamic validators, and unsupported schema
expressions require source edits. A refused save leaves the source unchanged.

### Running a formatter after sync



Set `hooks.afterSync` in `statelyai.json` to run a command after the editor
writes source files, such as your formatter or linter:

```json
{
  "hooks": {
    "afterSync": "npx prettier --write {files} && npx eslint --fix {files}"
  }
}
```

The command runs from the project root through your shell. `{files}` expands
to the changed files, quoted, and `STATELY_CHANGED_FILES` lists them one per
line. The save completes first, so a failing hook never undoes it; the failure
is printed in the terminal. The editor reloads whatever the hook rewrites. Hooks
run for `statelyai open` only, and time out after 60 seconds.

Because the command comes from the repository, `open` asks before running it
the first time in a folder, and again whenever the command changes. Your answer
is saved in your Stately config folder (`trusted-hooks.json`), not in the
repository. Without an interactive terminal, an unapproved hook is skipped.



Open an XState v6 MachineJSON export as a read-only diagram:

```bash
statelyai open ./door.machine.json --format xstate-v6-json
```

Pass the machine definition itself. The CLI converts it locally, including
invoke timeout transitions and event match conditions. For Plusthree, write
the value returned by `machine.to_json().to_value()` to the file.



In an interactive terminal, `open` checks editor access and opens browser sign-in
when needed, then loads the machine automatically. If sign-in fails after the
editor opens, click **Log in to Stately** to sign in and retry in the same tab.
You can also run `npx statelyai login` in another terminal and click
**Reload editor**; the bridge reads the new stored credential without restarting.
`--no-open` starts the bridge without opening a browser or starting automatic
sign-in. Temporary access failures appear in the editor and can be retried by
reloading.



Saved file changes refresh the editor. For editable formats, saving visual edits
writes them back to the source file. Editor Sync loads the opened file, its
reachable relative imports, and ancestor package manifests locally. The CLI
checks access once per session and verifies the editor
protocol before exchanging machine data. Parsing and writeback run locally.
By default, the CLI loads up to 1,000 reachable files and 64 MiB of source;
`STATELY_SYNC_MAX_FILES` and `STATELY_SYNC_MAX_BYTES` adjust these limits.
If a visual edit cannot be written or a saved source change cannot be parsed,
the editor keeps the current graph visible and offers retry, copy-details, and
diagnostic-download actions. Use `--debug` to include the structured diagnostic
in the CLI's redacted editor protocol log.

Source updates default to `preserve`, which keeps existing formatting and
comments with focused edits. Use `--source-update rewrite` or set
`"sourceUpdateStrategy": "rewrite"` in `statelyai.json` to regenerate the
selected machine from its semantic model. Rewrite may change formatting and
comments inside that machine. When preserve cannot safely apply an edit, the
editor offers `Rewrite machine` without discarding the visual changes.

Flags:

- `--format xstate-v6-json` opens one MachineJSON file in read-only mode.
- `--editor-url <url>` selects the editor origin. Default:
  `https://editor.stately.ai`.
- `--host <host>` sets the local bridge host. Default: `127.0.0.1`.
- `--port <port>` selects a port. Default: a random available port.
- `--no-open` starts the bridge without launching a browser.
- `--debug` logs editor protocol messages with credentials redacted.
- `--source-update <preserve|rewrite>` overrides the configured source update strategy.

### `diff`

Compare two locators after normalizing them to graph form:

```bash
statelyai diff src/checkout.machine.ts machine_123 --fail-on-changes
```

Locators may be:

- a local JavaScript or TypeScript machine file
- a local XState JSON, Stately graph JSON, or Studio digraph JSON file
- a Studio machine ID
- a Studio machine URL

`--fail-on-changes` exits with status `1` when machine semantics differ.
Entity IDs and presentation-only layout or color fields do not count as
changes. Use `--base-url` for remote IDs at another Studio origin. `plan`
remains a hidden compatibility alias for `diff`.

### `push`

Push every discovered machine in `statelyai.json`:

```bash
statelyai push
```

Push one file while still using the project and defaults from the config:

```bash
statelyai push src/checkout.machine.ts
```

Preview discovery and link/update decisions without a credential:

```bash
statelyai push --dry-run
```

`--dry-run` does not create or update machines, write `@statelyai` IDs, or
migrate legacy configuration.

For linked machines, `push` reads the current remote definition before updating
it. Local source remains authoritative for structure; Studio presentation for
unchanged states and transitions is preserved.
Push re-reads before writing and retries if it observes a remote change.
Registry updates do not yet expose an atomic revision precondition, so avoid
editing the same machine in Studio during a push.

Flags: `--config <path>`, `--base-url <url>`, `--dry-run`.

### `pull`

Pull all linked files from the configured project:

```bash
statelyai pull
```

Pull a linked file using its `@statelyai` ID:

```bash
statelyai pull src/checkout.machine.ts
```

Pull a machine ID or URL to an explicit target:

```bash
statelyai pull machine_123 src/checkout.machine.ts
```

New targets support JavaScript/TypeScript, `.digraph.json`, and `.graph.json`.
For existing JSON targets, the current file shape determines the output format.
Existing JavaScript and TypeScript targets are updated through surgical graph
patches so surrounding comments, imports, helpers, and implementation bodies
survive. New source files and JSON targets are generated as complete files.

Project-wide pull skips linked files with uncommitted Git changes. Pass
`--force` to overwrite them. If an existing source file cannot be updated
safely, pull leaves it unchanged and exits nonzero; `--force` explicitly allows
complete regeneration, which discards comments, imports, and helper code around
the machine. `--force` enables both behaviors together, so use it only when full
regeneration is acceptable. Every linked machine in a multi-machine source file
is pulled independently. Remote-only machines are skipped until
`newMachinesDir` is set.

Flags: `--config <path>`, `--base-url <url>`, `--force`.

### `spec export`

Print a project's feature spec (user stories, features and requirements with
acceptance criteria, sources and bound states and transitions), or write it to
a file:

```bash
statelyai spec export
statelyai spec export --format json --out docs/spec.json
```

The default format is Markdown. JSON is a versioned envelope
(`schemaVersion: 1`, or `2` when an acceptance criterion carries a `rule`) that
`spec import` reads. Output is sorted by id and name,
so a committed file changes only when the spec does. A linked repository needs
no flags: the project comes from `statelyai.json`, and `storage: "local"` reads
`.statelyai/` without credentials.

Flags: `--project <id|url>`, `--format markdown|json`, `--out <file>`,
`--storage hosted|local`, `--config <path>`, `--base-url <url>`.

### `spec import`

Merge a JSON export back into a project:

```bash
statelyai spec import docs/spec.json
```

Entries merge by id. New entries, and entries that changed in any authored
field, become drafts for a person to confirm in Stately; unchanged entries keep
their status. Features are not imported. Statuses in the file
are ignored, and retired entries in the file are skipped, so an import never
confirms or retires anything. Requirements are matched to machines by id, then
by machine name.

Flags: `--project <id|url>`, `--storage hosted|local`, `--config <path>`,
`--base-url <url>`, `--json`.

## CI examples



Fail when a local machine differs from Studio:

```bash
npx statelyai diff src/checkout.machine.ts machine_123 --fail-on-changes
```

Provide `STATELY_API_KEY` or `STATELY_ACCESS_TOKEN` through the CI runner's
secret environment.

Check project discovery without network credentials or writes:

```bash
npx statelyai scan
npx statelyai push --dry-run
```

Set `NO_COLOR=1` or `CI=true` for plain output.

## Common problems



- **The server returns `401`:** run `statelyai login`, or set
  `STATELY_ACCESS_TOKEN` or `STATELY_API_KEY`.
- **A remote command says `Not logged in`:** run `statelyai login`, then retry,
  or use `statelyai init --local` for a local-only project. Add `--force` to
  replace an existing config.
- **`push` finds no files:** check `include` and `exclude`, or run
  `statelyai init` again to add globs for machines it finds.
- **You only need local inventory:** run `statelyai scan` or initialize with
  `statelyai init --local`; neither requires authentication.
- **`push` matches files but finds no machines:** project discovery currently
  requires XState imports plus `createMachine(...)` or
  `setup(...).createMachine(...)`.
- **Remote-only machines are skipped:** set `newMachinesDir`, then run
  `statelyai pull` again.
- **`pull` refuses to overwrite a file:** commit or stash its changes, or pass
  `--force` if overwriting is intentional.
- **A linked remote machine was deleted or is inaccessible:** interactive
  `push` offers to relink it as a new remote machine and replaces the local ID.

Run `statelyai <command> --help` for generated command syntax and flags.

## Source transition coverage



`statelyai coverage model.ts` extracts a JSON obligation manifest without
executing application code. Use `--export name` or `--machine-index 0` to limit
extraction to one machine. The report goes to stdout by default. Use
`--report manifest.json` to write it to a file.

Add `--execute --cases cases.json` to search for
witnesses using the model project's v6 runtime, source-coverage graph planner and
`@xstate/test` adapter. `--replay report.json` rechecks retained witnesses;
`--graph coverage.graph.json` writes a source-linked Viz coverage graph.
Execution runs trusted local code with ordinary permissions in a worker with a
deadline. It requires Node.js 24 and project builds with the graph planner and
test session APIs. Check the missing API in the CLI error if execution cannot
load a compatible build.
Execution supports ESM imports, top-level await and the source project's
TypeScript path aliases. Both extraction and execution use `--timeout`, which
defaults to 120 seconds. After output paths pass alias checks, a failed run
replaces the report with an error and removes any previous coverage graph.

See source transition coverage for examples,
exit codes, supported source forms and coverage criteria.

### SVG render examples



Imported state definitions:

![Imported checkout states](./_assets/packages/cli/examples/render/imported.png)

Parallel regions with a simultaneous transition:

![Parallel session regions](./_assets/packages/cli/examples/render/parallel.png)

Editor DOM versus browser-free SVG, using the same expense-review machine:

![Editor and native expense review](./_assets/packages/cli/examples/render/review-comparison.png)

## Self-hosting



Skip login when the server has authentication disabled; `open` does not start
browser sign-in. The CLI sends no authorization header when no credential
exists; the server decides whether
authentication is required. `open` checks Editor Sync access once per session,
then parses and applies source edits locally. CI commands use the same credential
policy.

A stored credential belongs to the host it was issued for. To use a
deployment, sign in to it with `statelyai login --base-url <origin>`. A login
without `--base-url` is for the host in the shell's `STATELY_API_URL` (or
`stately.ai`); a URL in `.env.local` does not choose it. Commands that target
the deployment through `--base-url`, `studioUrl` or `.env.local` then send that
credential.

For OAuth, point login at the deployment's protected resource:

```bash
statelyai login --base-url https://editor.example.com/api/mcp
```

Passing only an origin uses its `/api/mcp` resource. The resource must
advertise an authorization server. If that server does not support dynamic
client registration, set `STATELY_OAUTH_CLIENT_ID`.

URL settings are intentionally scoped:

| Setting            | Used by                                  | Meaning                                                    |
| ------------------ | ---------------------------------------- | ---------------------------------------------------------- |
| `--base-url`       | `export`, `init`, `status`, `diff`, `push`, `pull` | Studio API origin.                                |
| `studioUrl`        | `statelyai.json` project sync            | Default Studio API origin for that project.                |
| `login --base-url` | `login` only                             | OAuth protected-resource URL used for discovery.           |
| `--editor-url`     | `open` only                              | Visual editor origin. Default `https://editor.stately.ai`. |

A complete setup may look like:

```bash
statelyai login --base-url https://editor.example.com/api/mcp
statelyai init --base-url https://studio.example.com
statelyai open src/checkout.machine.ts \
  --editor-url https://editor.example.com
statelyai export src/checkout.machine.ts --format mermaid \
  --base-url https://editor.example.com --out docs/checkout.mmd
```

For enterprise self-hosting options, [see pricing and contact
us](https://stately.ai/pricing).
