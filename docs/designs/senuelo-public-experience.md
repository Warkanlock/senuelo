# Señuelo · From order 84 to a working integration

**Design proposal** · 1 January 2027 · `warkanlock/killifish` at `11a90dd` · Awaiting owner review

**Keep the pond. Put the first working example in the hero.** A visitor should be able to run order 84, see exactly who gets the phone number, and reproduce those results locally. Rebuild the visual hierarchy around that sequence. Keep the existing engine and every documented way in.

[Five-page design study](output/pdf/senuelo-design-study.pdf) · [Link baseline](output/senuelo-link-baseline.json) · [Decisions](#big-decisions) · [Screen designs](#screen-designs) · [Document inventory](#document-inventory) · [Delivery](#implementation-tasks) · [Checks](#verification)

## ELI5

Support retries a pickup text. Finance sees a $120 sale. Only the notification worker needs to retrieve the phone number. Let a visitor run order 84 once and see what each team receives. Then let them edit a sample, repeat the run locally or read the limits.

## Before → after

Today the main button scrolls to a chooser. On a phone a successful run can leave every result below the screen. **Run order 84** would show all five outcomes in one tap. The installation command would sit beside its expected output.

## Why it matters

Developers need to decide whether keeping a field off the shared record is worth the extra lookup. They should be able to reproduce the result locally and see when a simpler approach fits.

## What caused this work

The brief keeps the split hero and asks for a compact, lighter site. At 390 × 844 the worker result starts below the viewport. Five guide titles name the wrong example. Four published wiki files lag behind the source.

## Big decisions

1. Keep the pond, typefaces and static build. Give the hero one primary action.
2. Preserve all six working examples and keep them separate from personal edits.
3. Align setup, guides and specification. Give each public document a clear job and preserve its links.
4. Release in four steps. Fix the first run, restyle the product, move the checked examples, then publish the preview and verify the wiki.
5. **Bigger outcome (recommended off)** would add 42 starter projects. First see whether clearer examples solve the setup problem.

## Implementation plan

Many screens explain the same order before showing the result. Use one checked workflow and one sequence of actions throughout the site. Change the page structure, controls and documentation around those actions. Delete duplicate setup prose only after its replacement is reachable and its example checks still run. Leave the underlying protocol, SDK, CLI behavior and database code untouched.

### Day one

Use these as first-visit checks for each release. Frequency describes when to exercise the path. It is not a measure of visitor behavior.

| Action | Frequency | Source | Feature | Route | First build | Check |
|---|---|---|---|---|---|---|
| Run order 84 | First visit | `README.md`, phone probe | Hero action | Home → Run order 84 | Release 1 | See all five outcomes together. |
| Try a different job | Per case | `site/src/workflows.tsx` | Six presets | `#when` → Supplier payments | Release 1 | Verify supplier 42 and the guide title. |
| Recover an edited value | Per edit | `site/src/home-demo.tsx` | Editable demo | `#demo` → Recover value | Release 2 | Identify the value, then reset it. |
| Run locally | Per environment | `site/src/install.tsx` | Installer | `#start` → JavaScript | Release 2 | Copy, run and compare the output. |
| Check a claim or recipe | When evaluating a fit | `SPEC.md`, wiki Examples | Readers and catalog | Guides → Spec or README → language | Releases 2–3 | Find the stated limit and a tested example. |
| Verify a release | Each publication | Pages and Wiki workflows | Public delivery | Pages, preview image and wiki | Releases 1–4 | Compare the live files to the approved revision. |

### Owner's words

- Project owner, 1 January 2027 21:18 UTC — “define a plan to improve the landing, the product surface and every single documentation file exposed” → does it
- Project owner, 1 January 2027 21:18 UTC — “compact and pristine, elegant, thin” → does it
- Project owner, 1 January 2027 21:18 UTC — “as for the "shape" of the hero, is great, but we need to improve” → does it

### How to know it worked

**Success criteria** [proposed]. A fresh visitor gets the five-line outcome in one activation, including on a phone. With Node.js 22+ and curl ready, a developer can reproduce it in an empty directory in under two minutes. A reader entering through a language example can name the layout, version and output before copying. The proposed developer walkthrough follows the release. Adoption and any improvement in first-run completion remain unknown.

<details>
<summary><strong>Current experience and field observations</strong></summary>

| Where | Today | Proposed |
|---|---|---|
| First screen | Explore, try, guess, install, choose a version | Keep the split illustration. One filled action runs the preset. One text link browses all six. |
| First result | At 390 × 844, the worker starts at y = 911 after a tap | All five lines scroll into view together. No animation delays the answer. |
| Demo | The same blue treatment competes across controls, row data and the graph | Give the answer priority. Use thin dividers for data and reserve color for actions and the current selection. |
| Install | At 390 × 844, the first copy button lands at y = 1,076 after opening `#start` | Put the selected interface, prerequisite, command and expected output first. Show version details on demand. |
| Guides and spec | Quickstart repeats the landing pitch. A language bookmark can land inside the packed comparison. | Keep the same addresses. Label the example and its storage layout at the destination, with direct routes to the other layout and reference. |
| Repository and wiki | The README contains 36 fenced blocks. Four published wiki files differ from the output of `main`. | Keep one runnable path in the README, give the language catalog a clear home and verify the published wiki after each relevant release. |

At the reviewed revision the last three website changes already added six case previews, the shared command-line run and the version panel. These observations come from the [deployed Pages build](https://github.com/Warkanlock/senuelo/actions/runs/53200815281) for the same revision.

| Reproduction | Observation at the reviewed commit | Source |
|---|---|---|
| Fresh home, desktop then phone | The first workflow button starts at y = 1,125 and 1,360 respectively. The main hero link scrolls to a chooser. | `site/src/home.tsx:20–47,113–156` |
| Tap Explore use cases, then Run workflow | On the 390 px phone the control says “Run again” but the first result value starts at y = 969. On 320 × 660 it starts at y = 787. The content exists. | `site/src/workflows.tsx:38–80`, `site/src/workflows.css:85–103` |
| Open `guides.html#run-supplier` in a new tab | The article says “Approve invoices without sharing bank details”. The tab title still says “Keep phone numbers out of the queue”. The same mismatch affects all five non-order cases. | `site/src/guide-index.tsx:89–112`, `site/src/guide-sample.tsx:55–80` |
| Open the supplier or integration workflow through each legacy guide page | Four combinations route to `#separate-rows` while home handles all six cases. Harmonize the two older aliases. | `site/guide-redirect.html:10–15`, `site/src/home-client.tsx:5–10` |
| Hold clipboard completion, switch the terminal block to JavaScript, release the write | The old shell copy reports “Copied” beside the new JavaScript view. The delayed clipboard was simulated. | `site/src/snippet.tsx:45–79` |
| Follow the contributor reset and supplier instructions | The contributor guide says member 28. Reset selects order 84. The wiki asks for “Try this example”. The control says “Edit the sample”. | `CONTRIBUTING.md:85–95`, `docs/wiki/Integration-checks.md:36`, `site/src/home-demo.tsx:36–38,139–149`, `site/src/home.tsx:132–150` |
| Compare social preview, site and public wiki | The PNG still says “Use sensitive data without passing it around.” Wiki commit `8d82b5c` was rendered from `036ab33`. Command-line, Examples, Home and Integration-checks differ from a fresh render. | `site/index.html:11–22`, `site/share.png`, [wiki run](https://github.com/Warkanlock/senuelo/actions/runs/53162482323), `.github/workflows/wiki.yml:3–23` |

</details>

### Binding decisions

The requested deliverable is a plan. The original brief authorizes a full review and retention of the hero composition. Under `/autoplan`, one decision covers the proposed direction before implementation. No user answer, branch decision, linked issue or earlier task list adds implementation scope.

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| B1 · Product | Original brief, `DESIGN.md:30–38` | Split pond | Keep shape and artwork, refine hierarchy | Approved | Brief, planning scope only |
| B2 · Docs | Brief, tracked files and publication audit | Multiple entry points | Cover all public surfaces, including items best preserved | Approved | Brief, review all files |
| D1 · Design | B1, `site/src/home.css:25–66` | Several prominent actions | One visual hierarchy across pages | Proposed | Autoplan recommendation |
| D2 · Web | Tap measurements, `site/src/workflow.ts:7–42` | Scroll then run | One activation, existing preset and visible result | Proposed | Autoplan recommendation |
| D3 · DX | `site/src/install.tsx:44–70`, `site/src/snippet.tsx:60–77` | Version-first, stale copy status possible | Show prerequisites and commands first, bind feedback to visible source | Proposed | Autoplan recommendation |
| D4 · Readers | `site/src/guide-index.tsx:5–27,89–112` | Title and route can diverge | Keep bookmarks and fix reader orientation | Proposed | Autoplan recommendation |
| D5 · Docs | `scripts/test_wiki.py:41–72`, `scripts/check-docs.py:25–45` | Two full example catalogs | Short entry, checked single catalog and preserved links | Proposed | Autoplan recommendation |
| D6 · Release | `.github/workflows/wiki.yml:3–23` | Independent publication | Four releases, PR screenshots and owner-controlled wiki sync | Proposed | Autoplan recommendation |
| X1 · Product | Six presets × seven interfaces | Existing examples | No new project generator | Off | Optional idea only, no work queued |

**Approval readiness: PASS** for the planning brief only. B1 and B2 come from the request. D1–D6 await a single owner decision under `/autoplan`. X1 stays off.

**Review posture.** Scope reduction applies to duplicate presentation and implementation machinery. All requested surfaces remain in the plan. The tasks name 56 distinct existing paths, including 10 Markdown sources, plus a proposed retained preview asset. The full inventory covers 54 tracked Markdown files. Inspection does not imply an edit. The mode is my planning choice under `/autoplan`. No deferrals or product changes were approved on the owner’s behalf.

### Alternatives

A style-only pass leaves the hidden result and stale instructions in place. A new framework adds migration work for offline pages, examples and bookmarks. Keep the current renderer.

### Trade-offs

Order 84 gets more space than the other five cases. Full language recipes move one click away from the README.

### What can't be undone

After publication, old downloads, copied commands and cached social previews can outlive a rollback.

### What's still uncertain

The off-screen result is reproducible. The proposed layout still needs a developer walkthrough to assess first-run completion.

### Prior art & build-vs-reuse

<details>
<summary><strong>Sources, comparison and reasons for keeping the static build</strong></summary>

**What helps.** The project already has the best starting points. The order transcript in `README.md:23–35` has the right density, the alternate-ID exercise in `site/src/use-cases.tsx:53–56` reveals its result, and the specification separates navigation from text. [Diátaxis](https://diataxis.fr/) distinguishes learning, doing, explanation and lookup. [Stripe’s setup index](https://docs.stripe.com/get-started/development-environment) offers a common entry to language-specific instructions. [W3C’s reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) is relevant to the tables and code blocks.

**Reuse.** Keep the MIT project’s static pages, local fonts, React components, native radios and disclosure controls. Adapt the receipt, reader navigation and interface selector. Build the new local action and the checks that protect it. Skip a new framework, content store and remote playground. The current build already serves the required pages and files. Keep existing licenses and the local asset allowlist. The references inform layout and content only. No code, artwork, font or service is imported from them.

**Counterevidence.** Evidence against a redesign is substantial. The current site already stages offline pages, runs all six workflows and passed the site suite. A small scroll fix solves the most immediate issue. It leaves the requested visual overhaul, setup hierarchy, reader orientation and documentation drift unresolved.

| Candidate | Kind | Claim Status | URL | HTTP | Cited As Spec | API Fields |
|---|---|---|---|---|---|---|
| Diátaxis | spec_or_doc | verified_live | https://diataxis.fr/ | 200 | no | none |
| Stripe setup | spec_or_doc | verified_live | https://docs.stripe.com/get-started/development-environment | 200 | no | none |
| W3C reflow | spec_or_doc | verified_live | https://www.w3.org/WAI/WCAG22/Understanding/reflow.html | 200 | no | none |

**Decision history.**

| Decision | Changed (yes/no) | Origin | Note |
|---|---|---|---|
| Keep the split hero | no | brief/baseline | Unchanged (justified) because the brief protects its shape. |
| Make the first action execute and reveal the result | yes | internal peer/code audit | Touch input reproduced a successful run entirely below the fold. |
| Give each document a primary job | no | external primary source | Unchanged (justified) because the existing protocol kit and wiki already separate reference from practical instructions. |
| Keep one selector and isolate wide tables | no | external primary source | Unchanged (justified) because the site already has local interface state and scrollable table frames. |
| Replace duplication with links and explicit example checks | yes | internal peer/code audit | Two test suites require matching snippets in two documents. |
| Keep the static build | no | engineering judgment | Unchanged (justified) because every proposed screen works in the existing renderer. |

External decision shifts: 0

**Research boundary.** One pass, four substantive source groups, zero searches, zero verification calls and zero failed fetches in the initial prior-art round. A later status check returned HTTP 200 for all three external pages. The internal audit changed the run and documentation decisions. The three outside sources confirmed patterns. Invariance check: would another pass flip a disposition, license constraint or architectural fork? no, because the existing build already supports the required surfaces, and no outside implementation is being added.

</details>

### What already exists

| Capability | Keep | Change |
|---|---|---|
| Static generation | `site/build.mjs:48–127`, `site/src/home-render.tsx`, `site/src/guide-render.tsx` and the package allowlist | Keep matching static and hydrated markup. Replace presentation in the render sources only. |
| Order and five other presets | `site/src/demo.ts:6–64`, `site/src/workflow.ts`, `site/src/workflows.tsx`, generated `workflow.mjs` | Share the existing execution and receipt between the hero action and the case list. |
| Edited sample | `home-demo.tsx`, `key-playback.tsx`, `guide-session.ts`, `guide-sample.tsx` in `site/src/` | Preserve saving, locking and reset behavior. Clarify which controls affect the tab and which run fixtures. |
| Install variants | `site/programs.mjs` and `site/src/{commands,interfaces,use-interface}.ts` | Reuse generated files, setup and version facts. Make the active layout explicit and keep snippets selectable. |
| Guides and reader | `site/src/{guides,guide-index,lesson}.tsx` and `site/spec/{render.mjs,reader.js}` | Align reading widths and navigation. Keep separate search scopes, fragment semantics and static reading. |
| Publishing | `scripts/{check-docs,check-protocol,wiki}.py`, `.github/workflows/{ci,pages,wiki}.yml` | Keep the existing jobs and owner control. Compare live wiki outputs with staged files before declaring completion. |

### Dream state delta

```text
Current                         Proposed                       In twelve months
Choose a path, run, scroll  ->  Run and see the result     ->  Prove fit in one sitting
Find setup and compare      ->  Repeat the same preset     ->  Take the chosen example into a service
Reconcile four sources      ->  One home for each lesson   ->  Every supported release has checked instructions
```

Six cases across seven interfaces could each get a downloadable starter project. Doing this well requires 42 tested combinations, release pinning and ongoing maintenance.

The most valuable future outcome is a developer making an informed decision with their own team, using reproducible examples and explicit limits. This plan gets them through the first local run and the right integration guide. Producing and maintaining a project for every case and stack stays outside the proposal.

### NOT in scope

- **Deferred or rejected by the owner** — none. No backlog edits.
- **Excluded from the recommendation** — new framework or hosted demo, new analytics or account, cryptographic or API changes, new releases and the optional project generator. No content migration into a CMS. No new endpoint or persistent storage.
- **Retained** — every public example, both layouts, historical decisions, all checks, the alternate-ID and missing-row demonstrations, the 23-scenario directory and both offline kit paths. Reorganizing the content does not retire a capability.

## Screen designs

The companion [Señuelo design study](output/pdf/senuelo-design-study.pdf) shows desktop home, three 390 px phone states, the editable demo, setup and the specification on five sheets. These are static proposals using the shipped pond, typefaces and synthetic fixtures. The phone sheets are separate viewport states. Values in the editable demo come from one local run. Use the checked-in examples to run code. The study illustrates the default state and crops screens at the viewport edge. It does not replace accessible controls, help, tab notices or fallbacks below the fold.

### A lighter field guide

| Element | Proposed treatment | What to remove or preserve |
|---|---|---|
| Canvas | Keep the 76 rem maximum and 47/53 hero. Align the header, body, rules and footer. Use 32 px gutters at 1024, 20 at 390, 16 at 320. | Keep copy first on phones. At the existing 50 rem menu breakpoint, let the whole page reflow. |
| Type | Manrope 36–58 px at weight 560 for the main headline, 26–36 at 540 for section titles, 16–18 at 400–460 for prose. Geist Mono 14–16 for code and values. | Replace the 10–11 px compact code styles in `site/src/home.css:828,862`. Wrap headings naturally at text zoom. Reserve the thinnest strokes for dividers. |
| Color | Paper `#fdfcf8`, ink `#101b35`, actions `#244adc`, selection `#e9efff`. One-pixel neutral rules, darker boundaries on fields. Reserve gold for existing art and alpha. | A tiny green check can reinforce a written success. Underline selected options. Preserve meaning in forced colors. |
| Space and shape | 8 px rhythm, 16–24 within a group, 48–64 between chapters. Flat rows, 6 px control corners, one filled action per decision. | Remove nested frames, redundant icons, floating shadows and idle splash animation. Keep the etched plate, local font files and illustration aspect ratio. |
| Input and focus | At least 44 × 44 CSS px for standalone actions. Visible two-pixel focus ring with offset. Label fields, use consistent pressed, hover, disabled and error states. | Keep the skip link, correct DOM order, menu focus loop, Escape, pointer and touch. Preserve text contrast ≥ 4.5:1 for normal text and ≥ 3:1 for necessary control boundaries. |
| Reading | 65–75 characters per line for prose, 240 px contents column when space permits, wide code and data on the same grid. | Mobile uses a disclosure above the article. Only genuinely two-dimensional tables and long code may scroll locally. No viewport overflow. |

Make `DESIGN.md` and `site/style.css` describe the same rules. Scope chapter styles to `site/src/{home,workflows,demo,guides,value-rows,costs,snippet}.css` and `site/spec/reader.css`. Keep native disclosure and radio semantics, the current tabs and Phosphor icons. Document the chosen control dimensions, focus, table, code, copy and status styles in place. No component gallery or new design dependency.

### 1 · Home and first result

**First screen, proposed copy**

> Database field encryption · Alpha · awaiting independent review
>
> **Keep secrets out of reports and queues.**
>
> Support retries a text with order ID 84. Finance sees the $120 sale. Señuelo encrypts the phone number alongside decoys. The notification worker recovers it with a key.
>
> **Run order 84** · Explore use cases
>
> Runs in this tab. No text is sent.

Keep the six header destinations. The Demo link opens `#demo` directly. Place GitHub, Versions and Read the spec on a quiet resource line. Move license, tagged release and optional positive star count into the project area and compatibility details. Keep the visible alpha link to `#limits`. Let the pond invite a guess only after the primary action is clear. Guessing never reveals a role. **Use the key** verifies the actual editable sample. Other counts and invalid samples offer a path to the full demo.

The hero runs the pickup preset, selects its radio and reveals its result in `#when`. The adjacent **Explore use cases** remains a normal link. All six radios fit in one row on wide screens and two columns on phones, falling back to one when the text requires it. Previewing shows the report and queue, then the worker’s name and **Run workflow**. Give the use case one sentence explaining the job and who authorizes it.

| After a successful run | What appears |
|---|---|
| Finance export | Order 84 · $120 |
| Queue | `{"order_id":84}` |
| Notification worker · ID 84 | `+12025550142` |
| Wrong ID 85 | No value returned |
| Missing row | No value returned |

Use one result region for the five lines. The editable demo remains independent. On hero activation, move focus once to its heading after the selected panel renders. For an inline run keep focus on **Run again**, reveal the result with the smallest necessary scroll and announce only the changed status. Keep the control close enough to the region that both fit at 320 × 660 in default text. At high zoom prioritize reading order and the first outcome. Never hijack scroll on restoration. Offer **Edit the sample** or **Return to demo**, **Follow the workflow**, and **Run locally with Node.js** immediately below. Local runs use three preset decoys and a fresh key.

### 2 · Explain, edit and decide

- **How it works** keeps three short steps with the active field’s public reference, row count and worker. Distinguish the finance report from the order export that contains a reference. The application authorizes the job. The demo sends no messages.
- **Demo** puts case, labeled value, decoy count and **Recover value** on one line where possible. On small screens stack them in that order. Tell the reader to use sample data and when the tab saves a temporary key. Keep **Reset sample** beside the heading. Keep the editable input visible when validation fails.
- **Result** gives the worker’s value and checked count the first row. Keep Reference, Find rows, Open rows and Return available. **Replay** is optional. With reduced motion offer **View steps**. Keep **Show result** during a replay. The explanation and full database trace open on demand. A compact result may collapse the trace, never remove the export, inspection, row comparison, help or pagination.
- **Limits and FAQ** puts the alpha status, single-copy scope, visible metadata, storage cost and project’s comparison with one padded encrypted value above the disclosures. Keep all 13 questions. Link to the threat model and alternatives before the footer. Retain Build, Protocol, Project, licenses, hosting terms and privacy. Distinguish the published wiki from its source directory.

### 3 · Install and run

Use one ordering on `#start` and `guides.html#start`. Show active interface, case, decoy count, source, layout and prerequisites before the first copy button. Then show executable text, expected output and a file alternative. Soft wraps must preserve clipboard bytes. A local scroll region is preferable to shrinking long code. Keep **Change sample** and **Which version should I use?** visible. Label commands and source separately even if the compact button reads **Copy**. Keep the full accessible name.

| Entry | First task and success | Next choice |
|---|---|---|
| Node workflow | Node.js 22+ and curl in an empty folder. Download `senuelo.mjs` and `workflow.mjs`, run `node workflow.mjs order` and compare all five lines. | Choose another preset by name. |
| JavaScript setup | Run the current separate-row example with Bash or Zsh, or save both files. The pickup example prints `+12025550142`. | Find rows in a shared table or compare the packed example. |
| Python, Rust, C | Name the Python/native library, Cargo or C11 prerequisites and the working directory before the first command. Show file name, run command and expected preset. | Link the binding-specific build and troubleshooting steps. |
| CLI | State platform and `gh` login requirement. Check `senuelo --version`. Separate the install smoke result `demo_8142` from the active field example. | Existing binary, upgrade and offline instructions remain accessible. |
| SQLite, PostgreSQL | Show Cargo and local database prerequisites first. Keep database-specific setup, transactional read and two-line result. | Link schema, migration and permissions separately. |
| In place | Keep the Rust buffer exercise in Guides. Show rejection and the two verified writes. | Map back to Rust on home. |

The examples on `main` use v2. Show the build revision when known. The tagged libraries `v1.0.0` support fixed-count v1. CLI `1.0.0-alpha.2` writes v1 with `seal`, v2 with `seal-v2` and reads both with `open`. Populate the comparison from existing build metadata and commands. Keep `#compatibility` and `#versions` reachable even when collapsed. Distinguish standalone files, generated case examples, the packed comparison and the five-line workflow.

### 4 · Guides and reference

| Existing destination | First thing to see and do |
|---|---|
| Guides · Start here | Quickstart opens the chosen job. Run it, edit it or go to setup. Install, packed JavaScript and Use cases remain distinct chapters. The 23 scenarios link to related examples. Only six are runnable presets. |
| Protect a field | Choose decoys, store separate rows, trace a write or read, test PostgreSQL permissions. Each opens with the question it answers and ends with the next check. |
| Manage access | Try different keys, separate databases and recover a key. Distinguish a field read from the optional recovery drill. |
| Reference | FAQ, alternatives, storage and speed. Link costs to the matching format, data and reproduction instructions. |
| Five exercises inside the chapters | Encrypt a value, find the original, compare layouts, test another ID, run code. Keep one visible progress line, sample status, reset and a return path. |
| Specification | Keep numbered text and links. Lead with maturity, profile, current format, separate rows and Try a field. Distinguish the three informative companions, optional recovery profile and vector explorer from requirements. Keep print, section search, JSON and the offline kit. |

Keep the reader’s search and the scenario filter separate, with labeled fields, native names and a clear recovery action for no matches. Preserve slash, arrow, Enter and Escape behavior where supported. A bookmark opens its parent disclosures and highlights its actual chapter. `#start-javascript` and its six peers currently open **packed** examples. Label them and link to the main installer. Preserve those addresses. Keep guide and spec permalinks usable before scripts run.

The **404** page should name the missing destination and offer absolute project links to home, guides and spec at any depth. Update `site/index.html`, `site/guides.html`, preview text, canonical metadata and `site/share.png` together. Retain the image dimensions and an accurate text alternative. Keep the redirect pages minimal, with readable fallback links.

## Document inventory

The reviewed tree contains **54 tracked Markdown files**. The 51 project documents total 5,745 lines. One template and two maintainer skill files make up the balance. Each row below names the editorial job. “Keep” means verify links, rendering and purpose. It does not authorize rewriting a historical record or technical claim. This proposal is a new planning file outside that baseline.

**Editorial rule.** One question per section, then prerequisites, action, exact result, likely failure and a next link where applicable. Use order 84 to connect the home, README and quickstart. Keep billing, supplier, seat and independent-store examples where they teach different tasks. Label the transition. Put requirements in the spec, recipes in guides, implementation details in the package and release facts in their manifests and changelog.

### Editorial scope

| Track | Which files | Required outcome |
|---|---|---|
| Rewrite or correct now · 9 | README, DESIGN, CONTRIBUTING, wiki Home, Examples, Command-line, Integration-checks, the Rust crate and JavaScript SDK READMEs | Fix the stale instructions in release 1, document design choices in release 2 and finish the content migration in release 3. Run the exact example and link checks below. |
| Verify and label · 40 | All other files except the five in the next row | Check the row-specific outcome. Adjust an introductory label, cross-link or entry path where necessary. Keep historical, legal and upstream text intact. Apply the same visible terminology to each package. No blanket rewrite. |
| Technical review · 5 | Architecture, Rust API, implementation guide, threat model and protocol README | Verify links, scope and current rendering in release 3. Give larger restructures a separate technical review with the relevant maintainer. Document the proposed treatment below without folding unreviewed edits into the visual change. |

The technical review requirement applies to **all eleven kit inputs**, including all six Markdown sources, regardless of track. The presentation release can change the reader around them. Keep kit contents byte-identical unless a separately reviewed change to that input is approved. Route new repository-only cross-links through the README, architecture or package documents.

### Repository entry and governance · 8

| File | Decision and acceptance check |
|---|---|
| `README.md` | Rebuild the first screen around the promise, alpha status, order 84, one Node command and five output lines. Keep the version table, limits and private reporting path. Convert long catalogs into deep links. Retain old headings as concise, useful entries. |
| `DESIGN.md` | Replace old type and motion values with the approved screen rules. Add the phone result, copy, error and no-script states to its checklist. |
| `GLOSSARY.md` | Make it the vocabulary index. Distinguish ID, reference, context, service key, lookup token, slot, row, record and format. Keep “code word” searchable as historical language. |
| `CONTRIBUTING.md` | Fix the initial state, reset and continued example at lines 85, 91 and 95 to order 84. Keep member 28 as an alternate. Document which source controls each snippet, preview and publish step. |
| `SECURITY.md` | Make the private report route easy to find before build checks. Keep upgrade steps and original scope. Verify all support routes point here. |
| `CHANGELOG.md` | Keep dated entries and tags intact. Link the relevant release to current setup. Mention a renamed control under Unreleased only when it ships. |
| `PRODUCTION_READINESS.md` | Keep the earlier member-based review tied to its revision. Add a separate dated verification entry only after the new build is tested. Keep unknown adoption explicit. |
| `SPEC.md` | Keep all numbered sections, anchors, bytes and examples intact. Put orientation, search, edition label and shortcuts in the renderer. Require a separate technical review for normative edits. |

<details>
<summary><strong>Package and interface guides · 8</strong></summary>

| File | Decision and acceptance check |
|---|---|
| `site/src/sdk/README.md` | Put the separate-row setup first. Label packed lookup, configurable count, automatic generation, independent stores and v1. Verify the literal module examples and runtime limits. |
| `bindings/python/README.md` | Begin with supported Python, OS, native build and library discovery. Show the checked pickup result before format and binding details. |
| `cmd/senuelo/README.md` | Separate install, verify, existing binary and upgrade. Explain demo versus field output, then the three format commands, files and optional drill. |
| `crates/senuelo/README.md` | Lead with the current configurable example. Give `field.rs` an exact, labeled compatibility block and keep the automatic and layout choices distinct. Verify the packaged README. |
| `crates/senuelo-ffi/README.md` | Start with compiler, library path and verified example. Keep buffer ownership, failure and header contracts adjacent to usage. |
| `crates/senuelo-postgres/README.md` | Lead with the three-login permissions example. Separate grants, application authorization, consistent reads and migration. Show where local data lives. |
| `crates/senuelo-sqlite/README.md` | Lead with the in-memory database and expected read. Link separate rows, packed setup and migration. Make the jump to durable storage explicit. |
| `crates/senuelo-recovery/README.md` | Label the optional two-of-three drill and its required stores. Distinguish restoring the key from recovering a field. Preserve the production caveats. |

</details>

<details>
<summary><strong>Engineering guides and offline kit · 10</strong></summary>

| File | Decision and acceptance check |
|---|---|
| `docs/architecture.md` | Use one order as the map. Align actors across the five diagrams, link the decision records at the relevant boundaries and keep full descriptions available as text. |
| `docs/benchmarks.md` | Lead with workload, layout, count, unit and machine. Separate v1 results from v2 costs and keep reproducible commands and generated ranges intact. |
| `docs/decoys.md` | Introduce the seat example as a model with assumptions. Point application choices to the wiki and keep limits adjacent to interpretation. |
| `docs/engineering-review.md` | Keep the v1 review as historical evidence. Label its scope in the surrounding links, separate from current release readiness. |
| `docs/implementation-guide.md` | Separate fit, grants, setup, transaction, restart and rotation in navigation. Keep SQL order, fenced examples, offline links and migration anchors. |
| `docs/prior-art.md` | Preserve attribution, comparison and boundaries. Reach it via Design origins and the informative reader section. No new conclusions. |
| `docs/rust-api.md` | Build a lookup by task, version, crate and layout. Distinguish the C bridge from Rust interfaces. Verify names against public declarations. |
| `docs/threat-model.md` | Make assumptions and visible metadata easy to reach. Preserve the exact claims, adapter link transformation and limits in both renderings. |
| `protocol/README.md` | Keep the offline starting point. Lead with the kit contents, reading order, compatibility profiles and how to find fixtures without a network. Verify rewritten relative paths. |
| `protocol/recovery.md` | Keep the optional R1 profile, numbered semantics and conformance links. Mark its distinct scope in the reader and kit index. |

</details>

<details>
<summary><strong>Wiki sources and published pages · 12</strong></summary>

| File | Decision and acceptance check |
|---|---|
| `docs/wiki/Home.md` | Short task index with one browser and Node entry, explicit limits, interface links and a route to the billing tutorial. Reconcile the published copy. |
| `docs/wiki/_Sidebar.md` | Mirror the task groups and include troubleshooting, versions and support. Test every relative link after wiki rendering. |
| `docs/wiki/Getting-started.md` | Keep the billing email tutorial. Name SQLite and the change of example up front. Show setup, successful read, restart and next step. |
| `docs/wiki/How-it-works.md` | Trace the same billing example. Separate what the application sees from the service and database views. Check diagrams against the layout in the prose. |
| `docs/wiki/Use-cases.md` | Help the reader choose by actor and exposed data. Mark which scenarios run and link directly to their checked presets. Include when to choose a simpler alternative. |
| `docs/wiki/Choosing-decoys.md` | Put count, cost, supplied versus generated choices and limits ahead of the seat exercise. Link the detailed model once. |
| `docs/wiki/Examples.md` | Own the seven complete checked programs or transaction excerpts. Keep each language heading, native prerequisites, expected output and links to independent source files. Reconcile the published copy. |
| `docs/wiki/Command-line.md` | Match the standalone installer, version check and demo output. Distinguish tagged installation from building main. Link existing-binary help. Reconcile the published copy. |
| `docs/wiki/Storage.md` | Start with the layout choice. Keep one checked Rust block under each of SQLite and PostgreSQL and a separate migration path. |
| `docs/wiki/Key-management.md` | Keep lifecycle and recovery distinct. Retain the checked block under “Rotate one field” and the interrupted-rotation instructions. |
| `docs/wiki/Integration-checks.md` | Replace “Try this example” with “Edit the sample” and explain “Return to demo”. Include reduced-motion “View steps”, supplier 42 and 43, and the missing row. Reconcile the published copy. |
| `docs/wiki/Troubleshooting.md` | Organize by visible symptom. Cover missing prerequisites, an existing CLI, blocked tab storage, clipboard denial, failed reads and retry or reset without exposing values. |

</details>

<details>
<summary><strong>Historical decisions · 13</strong></summary>

Keep each file unchanged. Put these routes in the current architecture, API or integration guide. Mark compatibility decisions as historical where readers enter.

| File | Where the reader needs it |
|---|---|
| `docs/adr/0001-project-name-and-language.md` | Naming, accents and terminology in the glossary. |
| `docs/adr/0002-package-boundaries.md` | Crate selection in the architecture map. |
| `docs/adr/0003-v1-record-profile.md` | Fixed-count storage history beside compatibility. |
| `docs/adr/0004-record-resolution.md` | Original packed lookup in the read path. |
| `docs/adr/0005-v1-performance.md` | Historical workload context for v1 results. |
| `docs/adr/0006-database-statements.md` | Driver-specific statement handling in the adapter guide. |
| `docs/adr/0007-in-place-writes.md` | Buffer reuse and error handling in the Rust API. |
| `docs/adr/0008-storage-consistency.md` | Transaction and rotation boundaries in storage. |
| `docs/adr/0009-tool-and-language-boundaries.md` | How CLI, bindings, libraries and protocol ship separately. |
| `docs/adr/0010-configurable-decoys.md` | Why v2 has its own format in the migration guide. |
| `docs/adr/0011-separate-value-rows.md` | How the second layout fits in the architecture. |
| `docs/adr/0012-threshold-recovery.md` | Provenance of the optional recovery drill. |
| `docs/adr/0013-automatic-decoys.md` | Distinguish the generator from teaching variations. |

</details>

<details>
<summary><strong>Maintainer Markdown · 3, and other exposed files</strong></summary>

| Source | Treatment |
|---|---|
| `.github/PULL_REQUEST_TEMPLATE.md` | Keep title and private reporting instructions. Ask for checked routes and before/after evidence when changing public UI or docs. |
| `.agents/skills/web-design-guidelines/SKILL.md` | Keep upstream maintainer instructions intact, outside the public build. |
| `.agents/skills/web-design-guidelines/references/command.md` | Preserve the upstream command reference and its license. |
| `.github/ISSUE_TEMPLATE/bug.yml`, `.github/ISSUE_TEMPLATE/proposal.yml`, `.github/ISSUE_TEMPLATE/config.yml` | Ask for a page, version and synthetic reproduction where useful. Keep private disclosure first. Check the rendered forms and support links. |
| `CITATION.cff`, GitHub description, release pages and package manifests | Confirm historical citation, links, description and versions per artifact. Only change metadata for the matching release. No tag, repository-setting or release edits here. |
| `crates/*/src/**/*.rs`, `crates/senuelo-ffi/include/senuelo.h`, `bindings/python/senuelo.py`, `site/src/sdk/*.ts` | Review public doc comments, declarations, examples, return conventions and limitations with their package docs. Run doctests and binding checks. Keep signatures intact. |
| `cmd/senuelo/src/**`, `cmd/senuelo/install-senuelo.sh`, `cmd/senuelo/examples/*.sh` | Compare help, install messages, platform matrix, flags and example output with the CLI guide. Preserve existing command behavior and exit codes. |
| `crates/*/examples/*`, `bindings/python/{example,pickup}.py`, `site/{example,phone,lookup,configurable,rows,branches}.mjs` | Keep runnable sources authoritative. Check the published module, generated workflow, snippets, filenames, file downloads and documented output against the staged build. |
| `docs/assets/{field-flow.gif,field-flow.svg,senuelo.svg}`, `site/{capabilities,comparison}.svg`, `site/src/{open,read,write}.mmd` | Check captions, text equivalents, contrast, static fallback and alignment with the correct format. Regenerate through existing scripts. Keep diagrams that teach a distinct step. |
| `docs/archive/legacy-site/{senuelo.svg,site.js}` | Preserve historical references. Keep both out of the live allowlist. |
| `docs/{adapter-measurements,adapter-write-checks,benchmarks-v1,sqlite-footprint}.csv`, `site/{decoy-counts,measurements,value-rows}.csv` | Keep raw values, units, layout and method together. Regenerate charts through the current scripts. No invented performance data. |
| `vectors/{v1,v2,rows-v2,recovery}.json`, package fixtures and `site/verify-email/` | Preserve exact public fixtures, archive validation and package copies. Keep examples labeled as public data. Verify the v1-only email download independently of the kit. |
| `LICENSE`, `cmd/senuelo/LICENSE`, `crates/*/LICENSE`, `site/shadcn-LICENSE`, `.agents/skills/web-design-guidelines/LICENSE` and generated `licenses.txt` | Preserve legal text and attribution. Verify the distribution includes the applicable notices and local fonts. |

</details>

### Move the checks with the content

Keep the old heading slugs. The 51 project documents contain 169 Markdown links to the public site, including 125 links to 45 distinct fragment destinations. The [link baseline](output/senuelo-link-baseline.json) records these links, 394 Markdown headings under the repository’s slug convention, additional case probes and static IDs. It excludes generated React and Radix IDs. Review control and SVG IDs separately from published anchors. Recheck those addresses after the move. Copy the stable link expectations into the existing link tests or a tracked fixture under `site/checks/` before editing. Tests must work without access to this review folder or the network. Testing only surviving links misses deleted destinations. Use real headings with short pointers. The current Markdown checker derives IDs from headings, so bare HTML stubs need explicit test support.

| Present contract | Migration in the same change |
|---|---|
| `scripts/test_wiki.py:41–72` and `site/checks/showcase.test.mjs:12–25` match seven source excerpts in two places. | Keep source-to-wiki and rendered-wiki parity, including both adapter transactions. Assert seven direct README recipe links and language anchors instead of seven repeated blocks. Break one link and one example in a disposable test fixture to prove both checks fail. |
| `site/checks/guide.test.mjs:73` and `site/checks/integrations.test.mjs:87–107,232` pin the packed example, lookup, rows, configurable example and CLI. | Check `example.mjs` in wiki Examples, `configurable.mjs` in the SDK guide and keep lookup and rows there. Keep the actual CLI installer in the README. Check copied bytes against source, including newline behavior. |
| `scripts/check-docs.py:25–45` and `site/checks/first-run.test.mjs:114` pin the CLI and library tags, Rust field example and transcript. | Keep tag, clone, installer and transcript checks on the root document. Verify `field.rs` in the Rust package guide and its direct link from the root. Update sparse checkout and workflow filters if input paths change. |
| `scripts/check-wiki-examples.py:15–25` reads specific headings and ordered SQL. `scripts/check-protocol.py:17–29,60–80` controls the 11 kit inputs. | Keep the exact Rust and SQL extraction boundaries, offline link transforms and fixture checks. Keep the reader’s two published aliases and both ZIP paths. Never add a repository-only relative link inside an offline document. |

**Diagram audit.** No hand-drawn ASCII diagram to migrate in the affected product Markdown. All 23 fenced Mermaid diagrams rendered at baseline, two in the README, five in architecture and 16 in the wiki. Rerun the diagram checks where a diagram moves. Reconcile the legend, plain-text explanation and interactive step map for the three separate `.mmd` sources. No diagram defect has been established by rendering alone.

## Implementation Tasks

Use **four ordered pull requests**, one per release. An eligible merge to main can publish Pages. Keep each release independently usable, check the live revision before the next one, and rebase the next review on that revision. This costs three additional review, CI and deployment cycles. It lets the first-run fixes ship earlier and makes a visual rollback independent of the documentation move. No earlier task list was found.

| Order and proposed PR title | Work | Ready when |
|---|---|---|
| 1 · Website: Show all five results when order 84 runs | T1–T3 | Phone, title, copy and corrected instructions agree. |
| 2 · Website: Restyle the demo, guides and reader | T4–T6 | The study, responsive checks and human accessibility pass agree. |
| 3 · Docs: Move language examples out of `README.md` | T7 | The old anchors still work and example checks follow the code. |
| 4 · Website: Refresh `share.png` and verify wiki links | T8–T9 | Old and new previews work, Pages is checked and the owner reconciles the wiki. |

P1 blocks the affected release. P2 belongs in the same wave. These are proposed tasks. No build approval is recorded.

### Release 1 · Fix the first run

- [ ] **T1 (P1, human ~5h / CC ~60min)** — Baseline — Rebuild the baseline and make pre-merge screenshots available.
  - Evidence from `site/programs.mjs:12–22` and the Pages-only screenshot job. Provision the pinned Rust 1.93.1 toolchain, Node and Chrome. Use the provided link baseline. Run the existing layout and scene checks against the same staged tree as PR tests. Upload screenshots on success or failure with the existing pinned action, three-day retention and read-only permissions. Do not deploy from PRs.
  - Files include `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `rust-toolchain.toml`, `site/checks/layout.mjs`, `site/checks/scene.mjs`, `site/checks/links.test.mjs` and `site/checks/home.test.mjs`.
  - Verify a fresh `python3 scripts/check-docs.py --output "$work/public"`, confirm screenshots are downloadable before merge and keep the existing 15-minute job within its timeout. Split out the visual job if needed. Confirm new regression cases fail for the expected reason on the baseline.
- [ ] **T2 (P1, human ~5h / CC ~50min)** — First run — Run the preset from the hero and reveal all five outcomes.
  - Evidence from the touch reproduction. Use shared run and result logic without overwriting an edited sample. Scope the first layout changes to the controls and result. Keep the resource metadata until the visual release.
  - Files include `site/src/home.tsx`, `site/src/workflows.tsx`, `site/src/workflows.css`, `site/src/home.css`, `site/checks/home.test.mjs` and `site/checks/first-run.test.mjs`.
  - Verify tap, click and keyboard at the two phone sizes, repeat, failed run, edited sample, all six Node transcripts and navigation before hydration.
- [ ] **T3 (P1, human ~4h / CC ~45min)** — Correctness — Fix guide titles, aliases, late copy feedback and stale walkthroughs.
  - Evidence from 30 routes, a delayed clipboard and two incorrect instructions. Keep the changes local to the corresponding controls. Update supplier, reset and replay copy together.
  - Files include `site/src/guide-index.tsx`, `site/guide-redirect.html`, `site/src/snippet.tsx`, `site/checks/integrations.test.mjs`, `site/checks/showcase.test.mjs`, `CONTRIBUTING.md` and `docs/wiki/Integration-checks.md`.
  - Verify six direct titles and both redirects for every case, Back, one late success and one late failure. Follow the corrected instructions with motion enabled and reduced.

### Release 2 · Rebuild the presentation

- [ ] **T4 (P1, human ~7h / CC ~75min)** — Design — Apply the shared page rhythm, controls and reader grid.
  - Evidence from the small text, competing actions and idle water animation. Match the study across breakpoints, with real content and preserved fallback states.
  - Files include `DESIGN.md`, `site/style.css`, `site/src/home.tsx`, `site/src/home.css`, `site/src/navigation.tsx`, `site/src/snippet.css` and `site/src/workflows.css`.
  - Verify all five widths, doubled text, zoom, forced colors, keyboard and motion settings. Check the release, optional stars, license and limits at their new locations.
- [ ] **T5 (P1, human ~6h / CC ~60min)** — Demo — Prioritize the recovered value and retain inspection and reset.
  - Evidence from the crowded panels and narrow row labels. Preserve the verified result, error clearing, accessible database copy and sample handoff.
  - Files include `site/src/home-demo.tsx`, `site/src/key-playback.tsx`, `site/src/sample-pond.tsx`, `site/src/storage-map.tsx`, `site/src/row-trace.tsx`, `site/src/demo.css`, `site/checks/home.test.mjs` and `site/checks/guide-session.test.mjs`.
  - Verify mid-replay edit, failed write, max count, SVG fallback, tab return and reset. Inspect labels before and after recovery, including the accessibility tree.
- [ ] **T6 (P1, human ~7h / CC ~80min)** — Readers — Bring setup, guides, the spec and recovery pages onto the same grid.
  - Evidence from the below-screen copy button, alternate layouts and navigation. Keep case search separate from chapter search. Make the version and storage layout visible before copy.
  - Files include `site/src/install.tsx`, `site/src/example-file.tsx`, `site/src/start.tsx`, `site/src/guides.tsx`, `site/src/case-finder.tsx`, `site/src/guides.css`, `site/src/value-rows.css`, `site/src/costs.css`, `site/404.html`, `site/spec/render.mjs`, `site/spec/reader.css` and `site/checks/reference.test.mjs`.
  - Verify all cases and interfaces, packed bookmarks, guide-only Rust, active search, nested disclosures, print, no scripts and the 404 at depth. Apply the device and screen-reader gate below.

### Release 3 · Make the documents agree

- [ ] **T7 (P1, human ~18h / CC ~240min)** — Documentation — Move checked examples and reconcile every inventory row.
  - Evidence from duplicate catalogs, release labels and wiki differences. Finish the nine priority files, check the other 45, and retain detailed technical work in the separate review track. Reserve about 12 hours for copy and example migration and six for links, labels and rendering.
  - Files include `README.md`, `DESIGN.md`, `CONTRIBUTING.md`, `docs/wiki/Home.md`, `docs/wiki/Examples.md`, `docs/wiki/Command-line.md`, `docs/wiki/Integration-checks.md`, `crates/senuelo/README.md`, `site/src/sdk/README.md`, `scripts/check-docs.py`, `scripts/test_wiki.py`, `site/checks/showcase.test.mjs`, `site/checks/guide.test.mjs`, `site/checks/integrations.test.mjs` and `site/checks/links.test.mjs`.
  - Verify 394 baseline headings, Markdown and public fragments, rendered wiki parity, seven recipe links and executable examples, archives and packages. Keep regression fixtures for a broken link and a changed transaction. Record an explicit outcome for each remaining file.

### Release 4 · Previews and publication

- [ ] **T8 (P2, human ~4h / CC ~55min)** — Discovery — Align the image, footer and support paths.
  - Evidence from the outdated image, digest-based URLs and wiki source link. Export the approved composition at 1200 × 630 with local fonts and existing pond artwork. Keep the previous digest-addressed file as specified below.
  - Files include `site/index.html`, `site/guides.html`, `site/share.png`, `site/src/home.tsx`, `scripts/check-docs.py`, `site/checks/home.test.mjs` and `.github/PULL_REQUEST_TEMPLATE.md`.
  - Verify social text, both metadata tags, stable image, old image bytes, current digest, footer and private issue-report routes. Check the expanded allowlist.
- [ ] **T9 (P1, human ~6h / CC ~90min)** — Release — Verify each build and reconcile wiki publication.
  - Evidence from independent Pages and Wiki jobs. Spread the release checks across all four waves. Use the final wave to compare the approved wiki source, current wiki and previous synchronization. Do not overwrite independent edits.
  - Files include `CONTRIBUTING.md`, `site/checks/layout.mjs`, `site/checks/scene.mjs`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml` and `.github/workflows/wiki.yml`.
  - Verify screenshots, device sign-off for changed interactions, all public paths and a local rollback rehearsal. Publication needs owner authorization. Verify all 12 matching wiki pages after owner dispatch.

**Effort [estimated].** About 62 person-hours or 13 hours of assisted work across four waves. The estimates describe two ways of doing the same work. They include visual review and device checks, exclude waiting for CI, reviewers and participant recruitment, and assume no protocol changes. Each task lists inspection and test inputs alongside likely edits. The exact diff depends on the link audit.

## Verification

### What was checked for this proposal

At review time `HEAD`, local `main` and `origin/main` resolved to `11a90dd`. The worktree was clean before adding this plan. The [Pages run](https://github.com/Warkanlock/senuelo/actions/runs/53200815281) and [CI run](https://github.com/Warkanlock/senuelo/actions/runs/53200815289) succeeded. I served the downloaded Pages files offline in Chrome and reproduced the build independently. This checks the **current product**. The proposed interaction and illustrations in the study have yet to be implemented and tested.

| Check | Baseline result |
|---|---|
| TypeScript and site suite | Type check passed. All 93 tests passed using the staged output. |
| Browser layouts and scene | Passed at 320, 390, 768, 1024 and 1440 CSS px across the layout checks, with separate touch probes for first run and install. |
| Source documentation | 14 protocol tests, 4 wiki tests, 23 Markdown diagrams and the benchmark chart check passed. Both rebuilt protocol ZIPs matched the deployed archives byte for byte. All five files in the email project matched the checkout. |
| Publication | Rendered all 12 wiki files. Compared contents to the wiki at `8d82b5c`. Four differ. A correctly rendered website alone cannot confirm a wiki update. |
| Independent local build | Installed the pinned Rust 1.93.1 toolchain in a temporary directory. A fresh build with the same revision, star count, license and version matched all 38 Pages files byte for byte. The layout and scene checks on that build generated 36 screenshots. |
| Packages and examples | Native interface checks, local CLI installation in a disposable home, five Rust doctests, Rustdoc with warnings denied, crate package checks, standalone email download and SQLite and PostgreSQL wiki checks passed. Verified the three-role PostgreSQL example in a disposable container. |
| Limits of this audit | Local Chrome uses emulated phone viewports. No live-device or screen-reader session and no moderated developer study took place. The new layout is a proposal. |

<details>
<summary><strong>Architecture, data flow and interaction order</strong></summary>

```text
Checked fixtures + templates + version metadata
   |-- site/build.mjs --> static HTML, CSS, local JS, modules, examples
   |                         |-- Home --> Intro / UseCases --> Workflow --> receipt
   |                         |-- Home --> useExample --> verified sample + trace
   |                         |-- Guides --> GuideSample --> lessons / setup
   |                         '-- either setup --> usePrograms --> source / file / copy
   |-- kit inputs --> check-protocol.py --> ZIP --> spec/render.mjs --> HTML + JSON
   '-- docs/wiki --> wiki.py --> staged Markdown --> owner-published GitHub wiki

Action on a fixture --> runWorkflow(public preset) --> five results + local command
Edit / new count --> validate --> write --> locked --> Recover --> verified result
                         |           |                     '-- Replay / manual steps
                         |           '-- explicit carry --> sessionStorage --> restore
                         '-- invalid --> clear read, graph and labels --> edit / reset
Manual interface --> tab preference --> matching setup in either page
Preview or timer --> temporary view only
```

**First action.** In `site/src/home.tsx:20–47,113–156` introduce one home-level event handler shared by the hero and inline actions. Keep the result keyed to its preset and attempt. Extract the existing receipt rendering for reuse in `Workflow` with its guide-local behavior. The handler executes once, outside render and effects. A run from the hero explicitly selects pickup without calling `example.choose`. Preserve the checked native radio through hydration, including any pre-load selection. Bind the enhanced button only when ready. Before scripts are ready the static first action goes to the working example and local instructions. Keep a separate real `#when` anchor. Do not simulate clicks on hidden controls.

**Result ownership.** Commit the matching radio and receipt together. Reveal only the current attempt in the active panel, once, with sticky header offset. A later click replaces the previous result. A switch before reveal invalidates that scroll. Browsing does not mutate the demo. **Edit the sample** intentionally selects another case, or keeps the current edits when already active. Reset restores order 84 and three decoys and retains the last manual language. Do not write a new history entry for a run.

**History and state.** Let `guide-sample.tsx` and `use-interface.ts` handle bookmarked versus revisited choices. Keep `guideWorkflow`, `exampleHash`, `senuelo.guides.sample.1` and `senuelo.examples.interface` compatible. Restore after hydration, before enabling edits. A carried record returns locked on home. A valid draft gets its first reference once. Preserve old customer samples. On a persisted page restore, keep home’s resume and the guide’s existing reload. Recompute the tab title from the rendered chapter and current field after restoration. Keep title synchronization independent from the effect that opens disclosures, resets search and moves focus.

```text
Copy A --> switch view --> A settles          --> ignore stale status or selection
Copy A --> A settles --> switch view          --> clear the completed status
Replay --> edit --> old timer                 --> edit wins, result remains empty
Old timer --> edit or reset                    --> cancel next timer, clear all views
Fresh link --> restore --> select chapter     --> one reveal, correct title
History return --> latest manual choice       --> no replay, no stolen focus
```

Use one per-snippet counter. Increment on each copy and view switch, and clear status when the source changes. Only the current count may update feedback or a queued fallback selection. Reuse the existing remount when the sample changes. A delayed write to the operating system cannot be recalled by clearing UI state. Test a late success and a late rejection after switching views. Keep ordinary manual copy available.

**Simpler options considered.** An anchor alone repeats the observed extra step. A generic scroll on every render steals focus when a sample returns. Clearing “Copied” only on toggle misses delayed completions. A test of current links alone loses old addresses. A separate router or global store adds another owner for state that the native controls and existing hooks already manage. No model or remote service is needed for these deterministic actions.

</details>

<details>
<summary><strong>Error handling, privacy and failure modes</strong></summary>

```text
Input or environment fails
  |-- expected wrong ID or missing row --> explicit no-value outcome
  |-- invalid edit --> remove stale output --> correct it or use example
  |-- execution unavailable --> explain locally --> repeat or use Node
  |-- save / clipboard denied --> keep work visible --> manual fallback
  '-- build / integrity mismatch --> hold affected publication --> inspect diff
```

| ID and trigger | Handler and user-visible recovery | Evidence or test |
|---|---|---|
| E1 · Scripts slow, off or failed | Static copy, real links, local command, diagram, setup and spec remain. Never show a fabricated success or indefinite spinner. | Delay or block scripts, use keyboard and follow the wiki and guide links. |
| E2 · Workflow throws or returns inconsistent checks | Clear previous success, show “Couldn’t run these checks here. Try the Node.js example below.” Keep retry and local files. | Inject a failed run after success, then retry. Wrong ID and missing row remain normal negative checks. |
| E3 · Empty, whitespace or oversized input | Clear all stale data, count UTF-8 bytes, announce the correction beside the input and offer **Use example value**. Keep composition and right-to-left entry usable. | Empty, spaces, 253 and 254 bytes, multi-byte boundary and invalid edit during replay. |
| E4 · Count temporarily blank, out of range or change fails | Keep the committed count through a blank edit. Restore on blur. Clamp valid numeric input to 1–255. Keep the previous record if resizing fails. | Type 10 through 1. Check minimum, default and maximum, change back and inspect retained values. |
| E5 · Corrupt, incompatible or oversized tab data | Reject safely, clear only the bad entry, announce reset, restore pickup. Distinguish a legitimate old customer record. | Test malformed JSON, wrong stage, bad count and above the 304,000-character guard in `site/src/guide-session.ts:72–83`. |
| E6 · Storage unavailable, full or cannot clear | Keep in-memory actions usable. State when a refresh can lose data. A failed reset explicitly advises closing the tab. | Deny get, set and remove separately. Retry the handoff. Check that language changes alone never replace a saved field. |
| E7 · Clipboard unavailable, late or denied | Only the current request can say “Copied”. Reveal or select the correct source and offer the copy shortcut after an active failure. | Simulate a late success and failure after toggling. Keep existing tests for missing API and active copy. |
| E8 · Search empty, invalid hash or old URL | Clear returns all results. No matches offers a working term. Unknown legacy fragments fall back to the storage guide. Preserve the valid six-case aliases uniformly. | Test the 23 scenarios, no matches, accents, both redirects, nested bookmarks and 404 links. |
| E9 · Partial metadata, font, image or WebGL | Omit unavailable star counts, keep version fallback, labels and usable controls. Preserve SVG and static diagrams when richer rendering fails. | Force missing metadata, fallback fonts, disabled WebGL and reduced motion. Check keyboard and touch. |
| E10 · Snippet, link, download, package or wiki differs | Hold the affected release, identify file and expected version, restore known output or reconcile owner edits. Keep previous public files available. | Mutate a fixture in a test copy. Check offline kit, matching wiki paths, generated downloads and rendered links before publishing. |

Client errors use local, accessible status text. Log fixture name, step, browser, viewport, build revision and failed check in tests only. No new analytics. Never log edited input, derived variations, private keys, live references or clipboard text.

| Exposure | Likelihood / impact | Boundary and verification |
|---|---|---|
| A visitor types real data into teaching controls | Possible / high | Ask for sample data before entry. Explain that same-origin scripts can read stored teaching data and temporary keys. Keep the existing storage scope and explicit reset. |
| A live edit reaches a URL, executable text, download, external request or report | Low with existing fixture restrictions / high | Keep the allowlisted values in `site/src/interfaces.ts:20–44`. Test with a unique synthetic marker and inspect every sink. Public vector keys remain labeled test data. |
| A stale read or view exposes a role in the database copy | Possible during the layout change / high | Gate service-only labels on a verified read. Inspect DOM, accessible names, graph, fallback and replay after edits and switches. |
| A reader confuses the alpha examples with a released library | Plausible / high | Show format and artifact beside copy, link exact sources and keep the project’s limitations visible. Never suggest that the browser demo grants application permissions. |

</details>

### Who signs off

- **Before each affected merge**, the web maintainer checks the primary flow and changed controls on a physical iPhone in Safari and Android phone in Chrome. An accessibility reviewer checks the keyboard path and screen reader output, including VoiceOver or NVDA. A missing run, hidden result, unreachable control, misleading announcement, lost edit or exposed label blocks the affected release. Fix and retest. Record cosmetic differences that do not impede the task. An unavailable device check stays open.
- **After the redesigned flow is live**, the product owner runs a separate moderated check with five developers. Ask each to run the example, explain who gets the phone, reproduce the five lines locally and locate a limitation without hints. Record elapsed time and wrong turns per task. Aim for four of five per task and a local run under two minutes with prerequisites ready. This study does not block merge. If a task misses its target, identify the failure, change the affected step and repeat the check before making a success claim.

### Acceptance tests before publication

| Path and test type | Pass condition | Failure or boundary |
|---|---|---|
| Home → workflow · browser | One keyboard activation or tap from the first viewport. All five outcomes visible together at 320 × 660 and 390 × 844 with default text. Inline runs keep focus. All six transcripts agree with Node. | Run after editing another case, double tap, switch immediately, clear a failed attempt and retry. No stale announcement. |
| Demo → guides → home · browser | Recover, compare, edit, reload, Back, Forward, reset. Same reference and rows until an intentional rewrite. Home returns locked. | E3–E6. Count 255 gives 256 matches among 512 entries for two records. No stale labels, even in the accessible tree. |
| Setup → copy → file · unit and browser | Copy is reachable without scrolling after opening `#start` on both phones. Output is next to the command. Seven interfaces × six cases, both JS layouts and In place produce the expected sources and results. | Deny clipboard, switch source mid-copy, distinguish CLI from Shell, test an older CLI, missing build tools and a blocked download. |
| Guides → spec · browser and print | All 14 topics, five exercises, 23 scenarios, nested hashes, search, headings, title and selected interface agree. Test all six `#run-*` and `#workflow-*` entries explicitly. | Retain `#10-wire-format-v2` and `#implementation-guide-migrate-to-v2`, `storage.html` and `explorer.html`. Old language links still open their packed example. |
| README → wiki → package · source and integration | Every old heading resolves. Compare code, CLI and release tags, SQL blocks, wiki render, ZIP contents and package documentation. | A removed fragment, altered transaction, unexpected archive member or mismatched fixture fails a check. Inspect GitHub Markdown and wiki rendering as well as source. |
| All screens · manual and visual | Test the five widths, keyboard-only path, touch, screen reader, 200% text, 400% zoom on a desktop viewport, print, long values, reduced motion and forced colors. | No overlapping controls, hidden focus or clipped results. Test script and WebGL loss, font fallback, deep 404s, real iOS Safari and Android Chrome. |

These checks extend the existing assertions. Replace the “zero hero buttons” assertion at `site/checks/home.test.mjs:130–139` with a single post-hydration command, a working static fallback and the existing Explore link. Assert license, release and optional stars at their new visible locations. Keep the heading still. Preserve tests for URLs, the privacy boundary, raw clipboard payloads and downloads. Prefer roles and labels to DOM sibling selectors when the layout changes.

<details>
<summary><strong>Repeatable checks and performance baseline</strong></summary>

Use a clean checkout with Node.js 24 as in CI, Python 3.11+, Chrome and the native prerequisites in `CONTRIBUTING.md`. With Rustup installed, run `rustup toolchain install 1.93.1 --profile minimal --component rustfmt,clippy` and confirm `cargo --version` from the repository root. Stage into fresh directories. Do not reuse a published directory for a candidate build.

```sh
set -eu
work=$(mktemp -d)
npm ci --prefix site --ignore-scripts
npm run --prefix site check
python3 -B scripts/test_wiki.py
python3 -B scripts/test_protocol.py
python3 scripts/wiki.py --output "$work/wiki"
python3 scripts/benchmark-chart.py --check
python3 scripts/decoy-costs.py --check
node site/checks/mermaid.mjs
python3 scripts/check-docs.py --output "$work/public"
export GUIDE_PATH="$work/public" SCREENSHOT_PATH="$work/layouts"
npm test --prefix site
node site/checks/layout.mjs
node site/checks/scene.mjs
```

Run the native matrix in `.github/workflows/ci.yml:79–106`, including the SQLite and disposable PostgreSQL examples, CLI, C, Python, packaging and API documentation. Check the standalone email project as in `.github/workflows/pages.yml:111–118`. Inspect the screenshot artifact before merging a redesign. The current Pages screenshot step runs after a qualifying push to main. Release 1 adds these checks to pull-request CI. Until that lands, attach the locally generated screenshots to the review.

**Reproduction.** At `11a90dd` on Apple M6 arm64, Chrome 159.0.8154.113, Node.js 26.13.1, default zoom, reduced motion, offline, the 1440 × 900 and 390 × 844 home documents were 5,104 and 7,520 CSS px high. Top positions in the findings are viewport coordinates after navigation or tap, except where labeled as initial page positions. I also opened all 45 distinct linked fragments in fresh 390 × 844 pages. They resolved to visible targets without page errors. A separate check of 30 addresses (six cases × five routes) found five stale tab titles at `#run-*` and four fallback redirects for supplier and integration on the two legacy pages.

| Warm browser interaction [measured on the Pages artifact at `11a90dd`] | Cases | p50 / p95 elapsed | What it measures |
|---|---|---|---|
| Run order 84 | 30 | 0.5 / 0.8 ms | The six-case UI, default order and three decoys |
| Recover a pickup value | 30 | 1.3 / 1.8 ms | 12 ASCII bytes and three decoys |
| Recover at the limit | 30 | 8.0 / 8.6 ms | 253 ASCII bytes and 255 decoys |

Method [re-measure before gate] · alternate the order of the three cases at 390 × 844. Discard two warmups per case. After preparing each input and waiting a frame, time programmatic click through the next microtask and the verified result’s `innerText` read with `performance.now()`. Use nearest ranks 15 and 29. This excludes typing, initial setup, network, paint and human reaction. The matching main and branch revision is one baseline. Repeat with interleaved main and candidate builds before drawing conclusions. Use actual slow phones to check responsiveness.

Baseline gzip -9 sizes were 166,386 bytes for `home.js`, 190,125 for `guides.js`, 1,984 for `spec/reader.js` and 12,732 for `style.css`. Keep the reader script independent, reuse local fonts, avoid new runtime dependencies and explain any material growth. Profile long lists and layout work before adding virtualization. At 10× or 100× traffic the host serves more static bytes. Each tab still handles one sample. The largest cost within a tab comes from growing the two-record table and rendering the matching rows. Keep the existing eight-item illustration window and on-demand trace.

</details>

### Publishing and rollback

```text
For each approved release
  staged candidate --> PR tests + screenshots --> authorized merge
    --> eligible Pages build on main --> check live revision --> next PR
After the documentation change is live
  render at reviewed main --> compare old source, live wiki and candidate
    --> owner reviews diff --> owner dispatches Wiki --> compare 12 outputs

Candidate broken?  --> stop before merge, repair and recheck
Site broken?       --> revert the affected PR on main, rebuild and verify
Independent edit?  --> hold wiki publication, reconcile the source first
Wiki broken?       --> restore approved sources on main, dispatch, recheck
```

**Preview asset.** In release 4, export the approved title and pond from a 1200 × 630 artboard using the local fonts and artwork. Use a local HTML artboard with the existing wordmark and pond. Wait for fonts to load, disable motion and capture the element in Playwright Chrome at device scale 1. Keep the working artboard outside the Pages output. Replace `site/share.png`. Keep the two source meta tags pointed at the stable path so `scripts/check-docs.py:180–190` rewrites both. Preserve the old PNG byte for byte under `site/share-106ffe339e7c3aa4.png`. Have `stage_assets` and `check_bundle` explicitly include that existing digest alongside the new one. Verify the old copy against `11a90dd` and its digest. Never glob all PNGs. Extend the social test and check the local preview cleanup path. The expected count rises from 38 to 39 when the new digest differs.

**Before each release.** Record candidate and previous revisions, the wiki head and the screenshots. Require a clean build, the applicable device pass and authorization to merge. Inspect the exact allowlist, asset versions, module links, `spec/senuelo-spec.zip`, `spec/senuelo-v1.zip` and `verify-email.zip`. Preserve the archive root associated with each path. A new tag, technical claim, fixture or API requires its own review.

**First five minutes.** The maintainer checks Actions, the deployed revision, hero tap, one other case, local output, edited sample, direct guide, spec, old URL, 404 and downloads. A broken first run, leaked sample or missing archive warrants rollback. Revert the smallest affected release through review, rebuild Pages from main and check the same paths. For an incomplete deployment, confirm the actual previous version before taking action.

**First hour and wiki handoff.** Check the social image, article links and installer. The wiki publishes from main through the owner-only workflow, independent of Pages. Record the last source sync and wiki commit. Diff three versions of each managed page, the previous source render, current wiki and newly staged render. Bring any independent changes into source before dispatch. Recheck the live heads just before publication. Keep unrelated files. Owner dispatches only from the reviewed main and compares all 12 outputs after it finishes. Record wiki lag explicitly until this passes.

**Wiki recovery.** Restore only affected `docs/wiki/` sources from the last good synchronization through a reviewed revert on main, reconcile intervening owner edits and render locally again. Once authorized, the owner reruns Wiki on that corrected main. Verify the matching pages, unrelated pages and source revision. If the site is healthy, avoid rolling back unrelated code. Rehearse by diffing against a local wiki clone without dispatching or pushing. At this baseline all 12 live files matched a render from `036ab33`. A local simulation changed the four expected pages, changed none on repeat, preserved an unrelated page and restored the exact original contents.

**Longer term.** Estimated reversibility is 4/5 because release artifacts and public copies can outlive a revert. Keep the bookmark expectations and the separate wiki comparison current. Record failures in existing CI artifacts without visitor tracking.

## Review record

- F1: fixed: Proved local staging with the pinned toolchain and specified a pre-merge screenshot job using existing scripts and a retained artifact.
- F2: fixed: Linked the five-page PDF and the machine-readable link baseline next to the plan. Both open from the same review folder.
- F3: fixed: Split delivery into four reversible releases with independent checks. Listed 56 existing paths across the tasks and the extra review cost.
- F4: fixed: Classified all 54 Markdown files as nine priority changes, 40 verification and labeling checks, and five technical reviews. Protected every kit input and revised the documentation estimate.
- F5: fixed: Named owners, merge checks and blocking failures. The five-developer study follows release and has a remediation threshold.
- F6: fixed: Specified how to export the artboard and preserve the old preview with its exact digest, explicit allowlist and regression test.
- F7: fixed: Specified a source revert and owner redispatch. Rehearsed the three-way comparison and restoration locally without publishing.
- F8: fixed: Simplified the clipboard proposal to a single request counter and two delayed-callback tests.

The requested review covers product strategy, implementation risks, visual design and developer onboarding in one pass. The decision being presented is whether to proceed with D1–D6 as four ordered releases. The implementation tasks are proposed. No publication, branch merge or user approval has been inferred.

<details>
<summary><strong>Evidence ledger</strong></summary>

The rows below summarize the receipts in the findings, file inventory, performance table and verification sections. Observations refer to the reviewed commit. Targets and estimates describe the proposal.

```text
REALITY: premise-table pass unverified=0 the brief, design, observation table and current sources agree on the audience and split hero DESIGN.md:30-40
REALITY: already-done pass main already delivers six preset workflows, shared Node output and compatibility details 11a90dd
REALITY: surface-check finding installer and workflow commands match their sources, two older redirect aliases omit supplier and integration site/guide-redirect.html:10-15
REALITY: binding-decisions pass no earlier branch decisions or tasks override B1 and B2, D1-D6 are pending DESIGN.md:30-48
REALITY: numbers pass current artifact and file totals recorded above, targets and effort are estimates 11a90dd
REALITY: deferred-asks pass no linked issue or omitted request, optional extra X1 is off DESIGN.md:34-48
REALITY: pr-count pass one PR per wave across four releases, three extra review and CI cycles to isolate rollbacks 11a90dd
REALITY: units pass confirmed UTF-8 bytes, decoy counts and CSS viewport units remain unchanged site/src/home-demo.tsx:85-98
REALITY: perf-table pass main equals branch, baseline cases and method above, interleave candidate before publication 11a90dd

PLAN_REALITY: phase=ceo rows=9/9 missing=none unverified=0 verdict=complete
```

</details>

## Completion Summary

| Review area | Result |
|---|---|
| Scope and system | SCOPE REDUCTION. Keep the split hero and static renderer. Reduce duplicate instructions. All requested surfaces are accounted for. |
| Architecture and code | Two boundaries require care, preset versus edited state and static versus hydrated views. Three localized fixes cover chapter titles, redirect aliases and copy feedback. |
| Failure handling | Ten error paths with recovery and test expectations in E1–E10. No critical failure left without a proposed response. Four privacy or interpretation risks have checks. No new vulnerability claim. |
| Data, tests and design | Six acceptance paths. Add four missing regression checks for phone visibility, stale titles, legacy redirects and late copy feedback. Five visual sheets. Six flow views cover architecture, data, state, errors, deployment and rollback. |
| Performance and visibility | Three browser baselines, no new service. Capture candidate screenshots before merge and compare the published wiki separately. |
| Release and maintenance | Four waves, nine tasks saved. One prior asset to retain. Two maintenance obligations, old links and wiki reconciliation. Estimated reversibility 4/5. |
| Review accounting | Nine of nine reality rows complete. Zero unverified premises. Eight independent points addressed. No scope expansion or backlog edits. Lake Score N/A because no scored owner choices were made. Separate expansion archive skipped by mode. |
| Decision | One owner decision remains before implementation. The current site and the proposed design have distinct verification statuses. |

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|---|---|---|---|---|---|
| CEO Review | `/plan-ceo-review` | Scope and strategy | 1 | issues_open | One owner decision, zero critical planning gaps. All 54 tracked Markdown files covered. |
| Outside Review | `/autoplan` · Claude Fable 5.2 | Independent plan review | 1 | Complete | Five medium and three low findings addressed in F1–F8. |
| Eng Review | `/plan-eng-review` | Architecture and tests | 0 | Not run separately | Engineering checks included in this plan. |
| Design Review | `/plan-design-review` | Product UI | 0 | Not run separately | Screen study and responsive acceptance criteria included. |
| DX Review | `/plan-devex-review` | Developer experience | 0 | Not run separately | Browser, CLI, native and documentation paths checked. |

**OUTSIDE COVERAGE:** Claude Fable 5.2 completed one read of the plan. The companion files were linked after that read. There was no independent visual inspection of the PDF or second review.

**CROSS-MODEL:** Codex and Claude agreed on the first-run and documentation priorities. Independent review changed the release sequence, scope estimates, asset retention and rollback instructions. It also simplified the clipboard fix.

**VERDICT:** The planning deliverables are ready for owner review. The redesign has not shipped. The CEO workflow lists engineering review as the remaining technical check.

**UNRESOLVED DECISIONS:**
- Owner approval of D1–D6 as four ordered releases. X1 remains outside the proposed scope.
