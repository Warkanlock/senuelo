# Señuelo release review

## Email demo and field explorer · 2027-01-01

The [current walkthrough](README.md#try-one-field) starts with a sample email. The homepage uses separate rows. Select one, inspect its stored bytes and read the email with the app key. Each row keeps the same ID and bytes when its verified label appears. The field explorer holds the six longer workflows.

The following checks used a local build based on [`fc87348`](https://github.com/Warkanlock/senuelo/commit/fc87348).

- Chrome, WebKit and Firefox passed the [landing tests](site/checks/landing.test.mjs). These cover sample edits, row inspection, the diagram, copied code, downloads, browser storage, navigation and the static page.
- The downloaded JavaScript, Python, Rust, shell, C, SQLite and PostgreSQL examples each returned `alerts@example.org`. The database exercises used an in-memory SQLite database and an isolated PostgreSQL 16 container.
- The explorer, guides, reference, historical links, social image URLs and the downloadable email project passed local checks. The examples continue to use synthetic data.
- Automated accessibility checks covered 23 configurations at 390 and 1440 CSS pixels. Keyboard, reduced motion, forced colors and 200% text checks covered the demo and row selection. Real devices, screen readers and independent user testing remain open.

This is a website review. The protocol remains in alpha. [Security limitations](SECURITY.md) and the [deployment checklist](SECURITY.md#deployment-checklist) still apply. Publication and live verification are separate from these local results.

## Local redesign verification · 2027-01-01

The previous walkthrough opened with the pickup notification. On a local build based on [`11a90dd`](https://github.com/Warkanlock/senuelo/commit/11a90dd), one activation showed the report, queue, worker result and two failed reads at 320 × 660 and 390 × 844. Chrome layout checks also covered 768, 1024 and 1440 CSS pixels. The Node.js examples reproduced the six preset transcripts.

The checks covered both protocol ZIPs, the v1 email download, five crate packages, native bindings and database examples. The local wiki comparison found 11 changed pages and one unchanged page against [the last synchronization](https://github.com/Warkanlock/senuelo/commit/036ab33). A local rollback restored all 12.

This entry records pre-release checks only. Real phones, assistive technology, authorized publication and a comparison with the deployed revision remain separate checks. Developer adoption is still unknown. The alpha protocol awaits independent review.

## Decision · 2027-01-01

The following decision, member example and scorecard describe the earlier [first-run revision](https://github.com/Warkanlock/senuelo/commit/a0e8394).

**[Public alpha live and verified](https://blog.ignaciobrasca.com/senuelo/).** The release covers the Pages site and developer quickstart. The protocol still awaits independent review.

The [release branch](https://github.com/Warkanlock/senuelo/tree/website/first-run-a0e83946) builds on [the previous production revision](https://github.com/Warkanlock/senuelo/commit/7ce4b0d795fc634ec19a12a515c187f05134eab1). GitHub's file tree matched the 19 reviewed files and preserved the remaining files from that revision. This review covers that release. The [earlier logo](docs/archive/legacy-site/senuelo.svg) and [byte diagram script](docs/archive/legacy-site/site.js) are archived separately. The live site uses the [current logo](docs/assets/senuelo.svg) and the interactive guides.

Señuelo is an MIT-licensed project. There is no checkout or hosted account. Commercial purchase is **N/A** and demand is **unknown**. The intended reader is a backend developer deciding how to keep sensitive fields out of reports or queue payloads. They can also encrypt one column or use a separate vault. The decision here is whether local recovery by reference justifies the added storage and reads.

## Customer journey

| Surface | Decision and expected result |
| --- | --- |
| Homepage and README | Lead with the report or queue. Offer the browser sample before setup, database permissions and the full specification. Keep the etched pond as an optional explanation. |
| Demo and recovery | The member example is already selected. Recover MBR-2784, compare it with the unchanged export reference, then replay or inspect particular rows. Edits invalidate the read. An invalid input offers the preset. |
| Returning reader | Reuse a saved reference and rows within the tab. Keep results locked until the next read. Reset removes the sample and temporary key while preserving the language. |
| Install and guides | Run the selected preset with Node or use a downloadable file. Keep the six other interfaces, packed records, alternate IDs, permission examples and costs available for deeper evaluation. |
| Specification and support | Preserve numbered links, the offline kit and the private reporting route in [SECURITY.md](SECURITY.md). No changes to the protocol, CLI, SDK or storage format. |

## Release checklist

| ID | Severity | Status | Impact and evidence | Acceptance and next action |
| --- | --- | --- | --- | --- |
| PRD-001 | Blocker | Verified in CI | The local environment lacked Cargo. The previous binaries used a different record size. | The pinned Rust build passed its v2 output checks for 1,189 bytes. CI also passed the C ABI, Python binding, installed CLI, packaged Rust consumer and downloadable example checks. |
| PRD-002 | Blocker | Verified | GitHub's Chrome run exercised keyboard focus, reduced motion, replay, narrow screens, double text size and copy behavior. | Pages layout and scene checks passed at the tested widths. Visual inspection of the live site confirmed readable actions and results on phone and desktop layouts. |
| PRD-003 | Important | Verified | The first read waited for a 5.4 second animation. Clearing the tab sample required switching to Guides. | Chrome confirmed immediate recovery, optional replay and keyboard input after a validation error. The staged test covered corrupted state and reset with Rust selected. |
| PRD-004 | Important | Verified | The first Node run required downloading the module, saving a program, then constructing a command. | The staged test copied both modes and ran all six presets. The live clipboard contained the complete block. Both live downloads worked together in a fresh directory. |
| PRD-005 | Important | Verified | Searching for Python or a failed lookup missed working examples inside chapters. | The integration test checks Escape on zero results, Python selection with Enter, the open disclosure and the destinations for C, CLI and wrong ID. |
| PRD-006 | Blocker for real data | Needs evidence | The alpha status and scope are documented in [SECURITY.md](SECURITY.md). | Independent protocol and deployment reviews remain prerequisites for using the library with production data. |

## Scorecard

Scores describe evidence for this release. Five means the basic path worked, eight includes meaningful failure cases. No aggregate score.

| Area | Score | Evidence and scope | Gap or finding |
| --- | --- | --- | --- |
| Buyer and value | Unknown | The reference workflow is demonstrable. No interviews or usage evidence were supplied. | Test below |
| Usability and accessibility | 8 | Chrome covered keyboard navigation, validation recovery, reduced motion, narrow screens and doubled text. | No assistive technology user study |
| Onboarding | 8 | Six preset programs reproduced their expected output. Source-only mode preserves the standalone files. | PRD-004 |
| Identity and privacy | 5 | The sample test checks exported fields, code and session isolation. The demo stores a temporary key alongside the sample in tab storage. CI exercised the example database grants. | PRD-006 |
| Architecture and performance | 5 | Chrome followed the same sample at two widths and paged 512 rows on mobile. | No field performance measurements |
| Failure and recovery | 8 | A 255-byte value was rejected. The preset restored the input. A malformed session recovered to a usable sample. | PRD-003 |
| Data and durability | 8 | Chrome verified return visits and CI passed its SQLite dump, PostgreSQL transaction and permissions checks. | No production recovery drill |
| Build and delivery | 8 | The pinned build and standalone consumer tests passed against the reviewed commit. | PRD-001, PRD-002 |
| Operations | 5 | Pages published the tested commit. The security policy gives a private escalation route. | No rollback drill |
| Pricing, payment and access | N/A | The public examples need no purchase or account. CLI binary installation uses GitHub CLI. | No commerce flow |
| Acquisition | 5 | The site and README offer the same first task. The browser demo requires no local setup. | No live conversion data |
| Documentation and support | 8 | Markdown targets, static guide links, guide search, live JavaScript downloads and checked-in example text passed. | PRD-005. Native release binaries were outside this website release. |

## Release verification

- [Release branch CI](https://github.com/Warkanlock/senuelo/actions/runs/53192588476) passed dependencies, codecs and workspace checks. The site suite reported 92 passed, zero failed and zero skipped. It included all the cases excluded from the local preview.
- The production branch advanced from `7ce4b0d7` to [`a0e83946`](https://github.com/Warkanlock/senuelo/commit/a0e839468c6e48290b30bc2ecfd79a195fb12034) after the checks passed. The release used the standard Pages workflow without changes to the deployment configuration.
- [Pages build and deployment](https://github.com/Warkanlock/senuelo/actions/runs/53193224692) passed. The job repeated the 92 site tests, verified native examples, checked layouts at 320, 390, 768, 1024 and 1440 pixels, ran the scene suite and executed the downloadable Rust project.
- [CI on main](https://github.com/Warkanlock/senuelo/actions/runs/53193224648) also passed, including the workload benchmarks. All three workflows completed successfully for the same commit.
- The live [JavaScript module](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) matched the Pages artifact SHA-256 `edbec2591325fff5103ad9b372cd5dd476d51607d58cc9018461230d9720d98e`. In an empty directory, Node.js 26.13.1 ran the downloaded `sample_member_rows.mjs` with that module and printed `MBR-2784`. The terminal example also printed that result in Bash and Zsh using the downloaded module.

## Browser comparison

On the previous public site, the 1440 × 900 and 390 × 844 homepages led with “Use sensitive data without passing it around.” On the phone, choosing **Try it in your browser** and **Recover value** started a four-step sequence with a second **Show result** button. At 320 × 660, entering 255 bytes disabled recovery and **Use example value** restored the preset. The installer presented the module download and JavaScript program as two separate copy actions.

At the time of this release, the deployed homepage said “Keep secrets out of reports and queues.” It identified the alpha above the first action. The following checks used responsive browser viewports.

| Live surface | Observed behavior |
| --- | --- |
| [Demo](https://blog.ignaciobrasca.com/senuelo/#demo) at 390 × 844 and 1440 × 900 | **Recover value** immediately showed `MBR-2784` under **Returned to your app** with four rows verified and three decoys skipped. The export retained its reference. **Replay** opened the steps. |
| Retry at 320 × 660 | An oversized input during replay cleared the result and reference. **Use example value** restored the preset and focused the input. Enter recovered it in view. |
| [Install](https://blog.ignaciobrasca.com/senuelo/#start) at 320 × 660 | **Copy commands** reported **Copied**. The clipboard included the module download, member example and closing shell delimiter. **Show JavaScript only** switched to the file and offered **Show terminal commands**. |
| [Guides](https://blog.ignaciobrasca.com/senuelo/guides.html#flow) at 1440 × 900 | A fourth decoy and the same reference carried into Guides. Searching for Python and pressing Enter opened the [Python example](https://blog.ignaciobrasca.com/senuelo/guides.html#start-python). Back returned to the same reference with recovery locked. **Reset sample** restored three decoys, created a fresh reference and kept Python selected. |

No browser console errors or warnings were observed during these checks. Responsive viewport checks cannot establish behavior with a physical phone keyboard or screen reader.

## Local verification before release

- Local macOS arm64, Node 26.13.1, existing site dependencies. The original first-run test against the pre-change bundle did not return the value within two seconds. The updated test passed with motion at its default and exercised the opt-in replay and skip.
- `npm run --prefix site check`, `git diff --check`, 14 protocol and 4 wiki tests passed. The chart and cost checks passed. The Mermaid check rendered 23 diagrams.
- `npm run --prefix site build` stopped at the missing Cargo executable. An isolated copy skipped only the native example execution and output assertions in `site/programs.mjs`. The checked-in build and CI are unchanged. The preview compiled the SDK and site, ran six public JavaScript programs, rendered 100 reference headings and validated staged downloads and links. It is unsuitable for publication.
- With `GUIDE_PATH` set to that preview, 55 Node tests passed. Seven Chrome-dependent top-level cases were excluded. Chrome aborted at startup and the environment denied local server binding. These limitations applied to the local preview.
- In a fresh directory, the staged module and phone program reproduced the README output. The homepage, installation guide and JavaScript walkthrough blocks ran under both Bash and Zsh. The tests checked the download command separately and used local files for the actual runs. No external requests, analytics or publication were added.
- If a release regresses, revert the website commit on a new branch, repeat the [local checks](CONTRIBUTING.md#local-checks) and CI, then publish through Pages and repeat the sample read and file checks. No stored record migration is involved.

## Next customer test

Ask five backend developers who currently remove sensitive fields from reports to start at the homepage with no coaching. In five minutes, count how many inspect a row, recover the email, explain which information remains visible in a database copy and reproduce the result locally. Divide by all five starters. Record only completion and the first sticking point. Stop if anyone tries to enter real data or takes the alpha demo as assurance for production use.

A proposed threshold is four of five completing all three tasks. Below that, revise the step where people stop. At or above it, ask whether they would try one synthetic field in their own development environment before adding more examples. This tests comprehension first. A voluntary integration trial would provide stronger evidence of demand.
