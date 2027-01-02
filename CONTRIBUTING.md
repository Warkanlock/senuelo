# Contributing to Señuelo

Read the [architecture guide](docs/architecture.md) and [specification](SPEC.md) before changing behavior. Keep code, comments and documentation in English.

## Start with a small change

For a bug, include a minimal synthetic example and the Git revision you used. For a proposal, describe the application that needs it and the effect on existing records. Keep suspected vulnerabilities [private](SECURITY.md#report-a-concern). Keep feedback focused on the code and evidence.

To work on the core, run `cargo test --locked -p senuelo` and `cargo run --locked -p senuelo --example configurable`. These commands need only the Rust toolchain and the checkout. To edit the wiki, run `python3 scripts/wiki.py`. The checks below cover the whole repository.

## Local checks

On Linux or macOS, install Git, rustup, a C11 compiler, Bash, Python 3.11 or newer, Node.js 24 or later with npm, the SQLite command line client, ShellCheck, and `shasum`. The [toolchain file](rust-toolchain.toml) pins Rust. Run these commands in the repository root.

```sh
python3 -B scripts/test_wiki.py
python3 scripts/wiki.py
python3 -B scripts/test_protocol.py
python3 scripts/check-protocol.py
python3 scripts/decoy-costs.py --check
python3 scripts/benchmark-chart.py --check
npm ci --prefix site --ignore-scripts
npm run --prefix site check
node site/checks/mermaid.mjs
npm run --prefix site build
npm test --prefix site
cargo fetch --locked
python3 scripts/check-packages.py
python3 scripts/check-wiki-examples.py
cargo run --locked --manifest-path site/verify-email/Cargo.toml
cargo fmt --all -- --check
cargo fmt --manifest-path fuzz/Cargo.toml -- --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
cargo doc --locked --workspace --no-deps
shellcheck crates/senuelo-ffi/tests/smoke.sh scripts/*.sh cmd/senuelo/*.sh cmd/senuelo/examples/*.sh
./crates/senuelo-ffi/tests/smoke.sh
./scripts/check-interfaces.sh
./scripts/verify-build.sh
```

The [interface checks](scripts/check-interfaces.sh) install the command in a temporary directory.
They run the Python, Rust, shell and C pickup examples and compare their output with `+12025550142` byte for byte.
The built-in `senuelo demo` command has its own output check.
They also exchange a binary field between Python and the CLI in both directions.

The SQLite suite invokes `sqlite3 .dump`, restores the export and checks database and WAL bytes. Rust and C share the [configurable record fixtures](vectors/v2.json). The independent [generator](vectors/generate_v2.py) pins cryptography and PyNaCl. Run `uv run vectors/generate_v2.py` and `git diff --exit-code -- vectors/v2.json vectors/rows-v2.json` to check the packed records and row IDs. Do not regenerate expected values with the code under test.

Both interfaces also check the [fixed-count fixtures](vectors/v1.json). Their expected records came from a separate implementation using Python cryptography 46.0.5, HMAC-SHA-256 and PyNaCl 1.6.2.

### Test a distribution

Run [the package check](scripts/check-packages.py) from a clean checkout after `cargo fetch --locked`. It builds the five publishable crate archives offline, checks their licenses, READMEs and fixtures, then runs the packaged core tests and a separate consumer with SQLite and in-place writes. It publishes nothing.

The source tree uses relative symbolic links to the shared [MIT notice](LICENSE) and the [configurable](vectors/v2.json), [value row](vectors/rows-v2.json) and [fixed-count](vectors/v1.json) fixtures. Use a Git checkout that preserves symlinks. Cargo puts regular files in the archives. The test keys and tokens in the fixture files are public examples. Never use them with application data.

The [build check](scripts/verify-build.sh) fetches locked dependencies and runs two frozen release builds in empty target directories. It compares the C static and shared libraries byte for byte and prints SHA-256 digests. This tests repeatability in one checkout with the same compiler, linker and platform. Compiler versions, source paths, SDKs and signing can change the output on another host.

### Standalone CLI

The CLI has its own version in `cmd/senuelo/Cargo.toml`. Match the `cli-v` tag in the installer and the examples to that version. Run the [CLI binaries workflow](.github/workflows/cli.yml) from `main` to build and test on both architectures of macOS and Linux. Each runner tests its own executable and the [installer](cmd/senuelo/install-senuelo.sh) in a temporary home. The workflow has read-only repository permissions.

For a CLI prerelease, collect all four binaries from the same successful run. Check their SHA-256 files, combine the four entries into `SHA256SUMS` and attach it with the binaries, installer and license notices. Target the exact commit from that run and leave the latest library release unchanged. Run the standalone download block in the README in a fresh directory to check the published assets.

### Documentation

Start with the action an application needs to take and who may see the original. Explain the three jobs separately. A reference keeps a value out of shared rows. Encryption protects the contents. Decoys conceal the original’s position among the encrypted entries. Tie security claims to the [observer](SPEC.md#81-observer) and [limits](SPEC.md#84-limits). Keep the difference between packed records and optional separate rows visible in each example.

Lead with [configurable records](SPEC.md#10-configurable-records). State the example’s decoy count and where a reader gets it. Label fixed-count examples as compatibility material. Preserve exact API names, format identifiers and release tags. For [independent databases](docs/implementation-guide.md#independent-data-sources), explain which worker has each key and which data crosses the branch boundary.

| Public example | Authoritative source | Where to update it |
| --- | --- | --- |
| Report, queue, worker and two failed reads | [Workflow](site/src/workflow.ts) and [presets](site/src/demo.ts) | Browser, `workflow.mjs` and the five output lines in [Try one field](README.md#try-one-field) |
| Pickup phone and billing reads | The five programs and two adapter transactions listed in [the wiki tests](scripts/test_wiki.py) | [Examples](docs/wiki/Examples.md) owns the code. The README links to all seven headings. |
| Standalone JavaScript | [Phone](site/phone.mjs), [lookup](site/lookup.mjs), [configurable count](site/configurable.mjs) and [rows](site/rows.mjs) | [SDK guide](site/src/sdk/README.md). Preserve the final newline inside each fence. |
| Billing email in Rust | [field.rs](crates/senuelo/examples/field.rs) | [Packed v2 example](crates/senuelo/README.md#verify-a-packed-v2-billing-email) |
| CLI install and demo | [CLI manifest](cmd/senuelo/Cargo.toml) and [setup commands](site/src/commands.ts) | README, [command guide](docs/wiki/Command-line.md) and [CLI README](cmd/senuelo/README.md) |

Run `python3 -B scripts/test_wiki.py` before rendering. Keep the [published links](site/checks/public-links.json) working even after moving examples. The [link test](site/checks/links.test.mjs) checks current links and historical destinations against the staged site. Keep headings as useful entry points. When a new document links to another repository directory, check the Pages sparse checkout as well.

Edit the guides in `docs/wiki/`. Use relative Markdown links between pages. To stage a preview with GitHub wiki URLs, run `python3 scripts/wiki.py --output /tmp/senuelo-guides` with an unused output path.

The owner can save a first `Home` page in the GitHub wiki to trigger initial publication. The [Wiki workflow](.github/workflows/wiki.yml) checks for a single initial commit and a single `Home.md`. Later releases use the [owner’s manual publication steps](#publish-pages-and-the-wiki).

The [Pages workflow](.github/workflows/pages.yml) builds the guide from TypeScript, runnable examples and benchmark output. The [example list](site/programs.mjs) names each public source file. The build runs each Rust example with Cargo and rejects unexpected output. The browser tests compare displayed code with the files in the checkout. When adding a sample, update the workflow path filters, source list and guide tests together.

The [install selector](site/src/install.tsx) and [packed record examples](site/src/start.tsx) share [case-specific programs](site/src/interfaces.ts) and [setup commands](site/src/commands.ts). The build takes native code from the repository and checks its [fixture boundaries](site/programs.mjs). When a source file changes, check the generated downloads, displayed commands and output together. The [browser tests](site/checks/showcase.test.mjs) compare the wiki recipes with source, verify README links and exercise all six cases across the seven interfaces.

Edit the [storage graph](site/src/storage-map.tsx) and [row lookup](site/src/row-trace.tsx) together. The site draws the connections with SVG. Keep the app flow in sync with the [static graph](site/src/storage-static.tsx), which the build renders as `locations.svg` for visitors without JavaScript.

Test the [email demo](site/src/email-demo.tsx) with the keyboard, reduced motion and doubled text size. Check that the main reference and all four row IDs match the diagram. Inspect each row’s bytes before and after **Read with app key**. Only a successful read should reveal the original and three decoys. Editing the input clears the previous result. Check that the [examples](site/src/install.tsx) use only the preset address and that copied commands, downloads and output agree. The [landing tests](site/checks/landing.test.mjs) cover the interaction and the static fallback.

Check the [field explorer](site/src/lab.tsx) at the same sizes. At larger text sizes the graph presents the same controls in reading order. Verify that **Database copy** omits the roles and matches from the screen and accessibility tree. With JavaScript disabled, check that the steps, diagram and installation instructions still work. The [explorer tests](site/checks/home.test.mjs) exercise these paths offline.

Edit the write, database read and in-memory open diagrams in `site/src/*.mmd`. The build renders Mermaid locally and uses node positions for buttons on these diagrams. Keep the node explanations in [examples.tsx](site/src/examples.tsx) in sync. Run `node site/checks/mermaid.mjs` to render the diagrams in the README, architecture guide and wiki.

The [field editor](site/src/home-demo.tsx) starts with the pickup notification. Choose **Membership checks** to inspect separate rows for a member. **Member export** shows internal ID 28 and a reference in place of the member number. **A copied database** adds the eight encrypted rows for two members. **Eligibility service** waits for **Recover value** before showing verified labels and returning the value. Open **Trace the encrypted rows**. **Key lookup** marks the four rows the service verified and their roles. **Database copy** shows the same rows without those annotations.

Choose **Test message** with the keyboard and by touch. Check the finance export, queue, worker result, wrong ID and missing row together. Preview each [use case](site/src/lab.tsx), run it, then choose **Edit the sample** or **Return to demo** for the active case. Check the value, decoys, service and lookup explanation against the same [field definition](site/src/demo.ts) in the guides. Previewing a different preset preserves edits. Editing a different case keeps the interface and count, creates a new reference and clears any open result. Switching interfaces keeps the reference. Check both guide selectors, browser history, refresh and a direct language bookmark. Resetting the sample must keep the last manual interface selection. Returning to the selected case keeps edits. Follow **Continue in guides** and verify the same reference and encrypted rows after a refresh.

Type `Testing` and check that the demo shows variations such as `Tes-7B21C` and `C91D2-ing`. Select **Recover value**. The demo immediately shows the four matching rows, reveals their labels and returns only `Testing`. Choose **Replay** for the animation or select a step. Editing the input during playback must stop the animation and clear the result in both the demo and the graph. With reduced motion enabled, **View steps** should open the first step without autoplay. Compare the rows with **See how the key finds your value**. Keep these variations in the teaching demo. The library’s automatic generator must stay independent of the input.

[phone.mjs](site/phone.mjs) remains a standalone example of automatic generation. The interactive JavaScript snippets supply the case’s preset decoys. The [first-run test](site/checks/first-run.test.mjs) runs the terminal example against the staged module. **Show JavaScript only** should copy the same source as the file download. **Reset sample** in the field explorer clears the saved sample and temporary key, restores order 84 with three decoys and preserves the language choice. The [link test](site/checks/links.test.mjs) checks Markdown links against repository headings and the staged site.

The [Guides page](site/src/guides.tsx) embeds the exercises in their chapters. Keep direct links working for the decoy count (`#sample`), slot inspection (`#flow`, `#slots`, `#bytes`), layout comparison (`#value-rows`), ID checks (`#use-cases`) and language examples (`#packed-examples` and `#start-*`).

Use **Reset sample** to restore order 84. Choose **Continue in guides** in the demo. Check that the [guide sample](site/src/guide-sample.tsx) keeps order 84’s reference, generated decoys and all eight encrypted rows across the five chapters and a same-tab refresh. Keep the value and temporary key out of URLs. Install snippets follow the selected field and count. Use only public fixtures in executable code. Never insert edits, generated variations of typed input, keys or references from the browser session.

Change the guide sample and decoy count. After **Encrypt**, return via **Field explorer** or the browser's Back button. Check that the field, value, decoys, reference and encrypted rows survive the return and a refresh. A valid draft gets its first reference when the demo opens. **Reset sample** in any chapter must remove only the guide's `sessionStorage` entry and restore the pickup example with three decoys.

The landing demo stores separate rows. The guides also show how to read a packed record locally with the selected decoy count. The [JavaScript module](site/src/sdk/README.md) also supports separate rows and fixed-count records. The build bundles the module with its dependencies and licenses, then runs [the lookup example](site/lookup.mjs), [the configurable example](site/configurable.mjs) and [the packed phone example](site/example.mjs) against that exact file. The [SDK tests](site/checks/sdk.test.mjs) compare records with both fixture sets, exercise the rejection manifest and run a browser round trip. Keep fixed random inputs in tests.

The [demo](site/src/demo.ts) stores a reference and an in-memory index. The teaching view retains the placement separately and labels the slots only after a successful read. Never add the placement, key or plaintext to a stored row or to the public write result. The [page tests](site/checks/guide.test.mjs) check every placement, the reference, lookup token, ciphertext cells and decoded values.

The [WebGL 2 renderer](site/src/scene.ts) shows up to eight copies of the [plate mesh](site/src/plate.ts) at a time. Before a write, the layers represent the input values. Once sealed, the shader, SVG fallback and honeycomb use the top two bits of each ciphertext byte as its shade. Use the [shared grid](site/src/slot-grid.ts) for both the texture and the SVG controls. The SVG keeps keyboard and pointer input aligned with the camera. With reduced motion enabled, the renderer draws the final pose for each action. Animation stops when the scene settles or leaves the viewport.

The React controls use adapted [shadcn/ui](https://ui.shadcn.com/) tabs, buttons and accordions. The site hosts its own Manrope and Geist Mono fonts, Phosphor icons and scripts.

Edit [SPEC.md](SPEC.md) for protocol requirements. Put application choices and SQL examples in the [implementation guide](docs/implementation-guide.md). The [reference renderer](site/spec/render.mjs) reads the inputs from the same archive that visitors download. Keep the numbered section headings stable for links. The [reference tests](site/checks/reference.test.mjs) compare headings, code blocks and vector contents with their sources. The [database checks](scripts/check-wiki-examples.py) create each guide schema, prepare the nine SQL statements and check their parameter counts on SQLite and PostgreSQL.

The [public reference](https://blog.ignaciobrasca.com/senuelo/spec/) includes only the documents and test inputs listed in [the kit](protocol/README.md). The Pages build checks the archive allowlist, site files and local links before publication. Review any new text or file in that list as public content.

Build the public kit from the repository root with Python 3.11 or later.

```sh
python3 scripts/check-protocol.py --output target/senuelo-protocol.zip
```

The checker pins the SHA-256 digest of each published test file. If it changes, inspect the diff against the public vectors before updating the digest. Never substitute deployment data. Keep repository paths and build commands here, outside the kit.

Pull requests and the Pages job check the staged files in offline Chrome at widths from 320 to 1,440 pixels. A second test uses Chrome’s software renderer to check the shaders, camera movement, reduced motion, context loss and recovery. Both jobs save screenshots in the `guide-layouts` artifact for three days. With Chrome installed, run both tests from `site/` after building the guide.

```sh
export SCREENSHOT_PATH="$(mktemp -d)"
node checks/layout.mjs
node checks/scene.mjs
```

Regenerate the [field animation](docs/assets/field-flow.gif) with `uv run scripts/field-flow.py` after installing the fonts with npm. Keep the diagram consistent with the synthetic email fixture.

To refresh the social preview, build the site, then run `node site/checks/share.mjs /tmp/senuelo-card.png` from the repository root with an unused output path. The script uses `GUIDE_PATH` or `site/dist` and local Chrome. Inspect the 1200 × 630 render, copy the approved PNG to `site/share.png` and update the image descriptions in `site/index.html` and `site/guides.html`.

Leave both pairs of template URLs ending in `/share.png`. The build writes a stable copy and inserts the first 16 hexadecimal digits of its SHA-256 digest into the Open Graph and Twitter URLs. Keep the original bytes from [`604aa37`](site/share-106ffe339e7c3aa4.png) and [`fc87348`](site/share-0a7d4891c4921a03.png) for old links. Both previews came from the repository’s Chrome renderer. The new image shows the live demo with a fresh reference, so each render has a different digest. Record the source in the new image’s metadata before updating the digest. Review the explicit allowlist and the [social preview test](site/checks/home.test.mjs) before retaining more files.

Run `python3 scripts/check-docs.py --output /tmp/senuelo-site` with a fresh output path to inspect the exact bundle. If `npm run build` finds retired assets such as old fonts in `site/dist`, move that preview directory aside and rebuild. The build refuses to overwrite files outside the current manifest.

The verifier must match the synthetic email case in the [fixed-count vectors](vectors/v1.json). Use synthetic examples throughout the repository, wiki, site and release archives. Keep application keys, logs and customer data out of every published file.

### Publish Pages and the wiki

1. Inspect the staged site and the PR screenshots. For changed interactions, check keyboard navigation, reduced motion, text zoom, iOS Safari and Android Chrome. Record the browser, screen reader and result. Use the [design checklist](DESIGN.md#checks).
2. An eligible push to `main` can publish Pages. After an authorized merge, verify the deployed revision, sample email, field explorer, a guide bookmark, the specification, both kit downloads, the email project and the current and previous social images. If a release breaks an essential path, revert the affected change through review and verify the rebuilt site.
3. The wiki publishes separately. Record its current commit and the last synchronized source revision. Render both that revision and the reviewed `main` with `python3 scripts/wiki.py --output` and distinct new directories. Compare each managed page to a fresh copy of the wiki. Reconcile independent edits in `docs/wiki/` first. Check both heads again before dispatch.
4. Only the owner can run **Wiki** manually from the reviewed `main`. The job replaces matching pages. Verify all 12 rendered files against the published wiki and confirm unrelated files are intact. To recover, restore just the affected source pages through a reviewed revert, preserve intervening edits and repeat the comparison and publication steps.

### PostgreSQL

Use an isolated local PostgreSQL 16 instance and a matching or newer `pg_dump`. The test role must have permission to create temporary test databases. Tests accept a single loopback IP and create and drop their own databases. Use disposable credentials only.

```sh
docker run --name senuelo-test --rm -d -p 127.0.0.1:55432:5432 \
  -e POSTGRES_PASSWORD=local-test-only postgres:16-alpine
export SENUELO_POSTGRES_URL=postgresql://postgres:local-test-only@127.0.0.1:55432/postgres
until docker exec senuelo-test pg_isready -U postgres -h 127.0.0.1; do sleep 1; done
cargo run --locked -p senuelo-postgres --example billing
cargo test --locked -p senuelo-postgres --test database -- --ignored
python3 scripts/check-wiki-examples.py --postgres
docker stop senuelo-test
unset SENUELO_POSTGRES_URL
```

The [billing example](crates/senuelo-postgres/examples/billing.rs) uses temporary tables. Expect `Verified the billing email after commit.` The wiki check runs the published migration and Rust example in a temporary schema and verifies rollback on a conflicting write. To [benchmark the adapter](docs/benchmarks.md#database-reads), run the measurements before stopping the container.

### Codec tests

The public record decoder and private plaintext frame decoder have separate fuzz targets. The frame target checks that generated valid inputs round-trip.

```sh
rustup toolchain install nightly-2026-02-12 --profile minimal
cargo install cargo-fuzz --version 0.13.2 --locked
cargo +nightly-2026-02-12 fuzz run record -- -runs=10000 -max_len=1280 -len_control=0
cargo +nightly-2026-02-12 fuzz run slots -- -runs=10000 -max_len=1024 -len_control=0
```

## Pull requests

CI checks correctness on pull requests, including both database guides. Clippy checks the benchmark targets. Only pushes to `main` run the full timing suite and report the results in the job summary.

Propose specification changes before code. Add a decision record under `docs/adr/` when there is a tradeoff. Include independently produced fixtures for new wire behavior. If the implementation disagrees with the specification, correct the implementation.

Use the title format `<Domain affected>: <concise change>`. Limit the change to 50 characters. Wrap filenames, directories, packages, actions, commands, functions and variables in backticks.

> CI: Run `cargo test` on pull requests

State what changed, link the relevant specification or decision record and list the checks run.
