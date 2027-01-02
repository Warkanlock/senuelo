---
name: Señuelo
description: Design system for the email demo, field explorer, guides and protocol reference.
colors:
  paper: "#fdfcf8"
  ink: "#101b35"
  primary: "#244adc"
  primary-hover: "#1837b0"
  signal: "#2143cc"
  water: "#e9efff"
  water-deep: "#dce6ff"
  pond: "#e5efff"
  gold: "#ffbf39"
  copy: "#39465e"
  muted: "#56617b"
  rule: "#d8dce4"
  row-line: "#c6d4f1"
  control: "#71809c"
  surface: "#f2f5fb"
  white: "#ffffff"
  queue: "#11162a"
  queue-payload: "#ccd9ff"
  queue-id: "#8df2d9"
  verified: "#056054"
  verified-surface: "#dff7f1"
  verified-line: "#80bdb0"
  failed: "#873816"
  failed-surface: "#fff0e8"
  failed-line: "#d6a68d"
typography:
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 600
    lineHeight: 1.095
    letterSpacing: "-0.04em"
  page-title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 540
    lineHeight: 1.14
    letterSpacing: "-0.04em"
  section:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "2.1875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 560
    lineHeight: 1.28
    letterSpacing: "-0.035em"
  step-title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 560
    lineHeight: 1.36
  lead:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 450
    lineHeight: 1.62
    letterSpacing: "-0.011em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  navigation:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 550
    lineHeight: 1.4
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: "1.25rem"
  action:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  encrypt:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.5
  button:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 560
    lineHeight: "1.5rem"
  field:
    fontFamily: "Geist Mono, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  reference:
    fontFamily: "Geist Mono, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  data:
    fontFamily: "Geist Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1rem"
rounded:
  control: "0.375rem"
  tab: "0.5rem"
  group: "0.75rem"
  demo: "0.875rem"
  panel: "1rem"
spacing:
  unit: "0.5rem"
  gutter: "3rem"
  section: "4rem"
  bar: "4rem"
  landing-bar: "5.25rem"
  landing-section-start: "2.625rem"
  landing-section-end: "3.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    typography: "{typography.action}"
    padding: "0.5rem 1.4375rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-encrypt:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    typography: "{typography.encrypt}"
    padding: "0.375rem 1.1875rem"
  button-encrypt-hover:
    backgroundColor: "{colors.primary-hover}"
  button-encrypt-disabled:
    backgroundColor: "{colors.muted}"
  button-outline:
    backgroundColor: "{colors.white}"
    textColor: "{colors.signal}"
    rounded: "{rounded.control}"
    typography: "{typography.button}"
    padding: "0.5rem 0.75rem"
  button-outline-hover:
    backgroundColor: "{colors.water}"
  button-ghost:
    textColor: "{colors.signal}"
    rounded: "{rounded.control}"
    typography: "{typography.label}"
    padding: "0.5rem 0.75rem"
  button-ghost-hover:
    backgroundColor: "{colors.water}"
  sample-input:
    typography: "{typography.field}"
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 0.875rem"
  count-stepper:
    textColor: "{colors.signal}"
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.control}"
  count-stepper-hover:
    backgroundColor: "{colors.water-deep}"
  navigation:
    typography: "{typography.navigation}"
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "0.375rem 0"
  email-demo:
    backgroundColor: "{colors.water}"
    textColor: "{colors.ink}"
    rounded: "{rounded.demo}"
    padding: "1.5625rem clamp(1.25rem, 2.1vw, 1.875rem) 1.25rem"
  database-row:
    typography: "{typography.reference}"
    textColor: "{colors.ink}"
    padding: "0.625rem 0"
  diagram-row-selected:
    backgroundColor: "{colors.water}"
    textColor: "{colors.signal}"
    padding: "0.75rem"
  language-tab:
    textColor: "{colors.ink}"
    padding: "0.5rem 0"
  language-tab-selected:
    textColor: "{colors.signal}"
  snippet:
    textColor: "{colors.ink}"
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "1rem 1.25rem"
  disclosure:
    textColor: "{colors.ink}"
    padding: "1.125rem 0"
  queue-line:
    textColor: "{colors.white}"
    backgroundColor: "{colors.queue}"
    padding: "1rem clamp(1rem, 2vw, 1.5rem)"
  worker-result-opened:
    textColor: "{colors.verified}"
    backgroundColor: "{colors.verified-surface}"
    padding: "1.25rem clamp(1rem, 2vw, 1.5rem)"
  worker-result-miss:
    textColor: "{colors.failed}"
    backgroundColor: "{colors.failed-surface}"
    padding: "1.25rem clamp(1rem, 2vw, 1.5rem)"
---

# Design System: Señuelo

## Overview

**Creative North Star: "Technical manual"**

Set explanations in crisp type on warm paper. Keep controls flat and use blue to show where the reader can act. Give the field, command or result enough room to read at a glance.

An illustration earns space when it explains something about the example. Keep labels and values readable on their own. A visitor using a keyboard or a screen reader should reach the same answer.

**Key Characteristics:**

- Dark ink on paper, fine dividers and blue actions.
- Manrope for explanations and Geist Mono for exact values.
- Restrained linework, with motion the reader controls.

### Direction

Start with the [shared styles](site/style.css). The [homepage](site/src/home.css) gives extra space to the editable sample. The [field explorer](site/src/lab.css), [guides](site/src/guides.css) and [specification](site/spec/reader.css) use a more compact scale for longer exercises and reading.

## Colors

### Primary

- **Action blue** (`primary`, CSS `--accent`) fills the main action and draws the focus outline. Set its label in white. Hover deepens the fill to `primary-hover`.
- **Signal blue** (`signal`) marks text actions, a selected language or the active path in a diagram.

### Secondary

- **Water** (`water`, CSS `--frost`) groups the email controls and highlights a selected diagram row. The count stepper uses `water-deep` on hover. The guide illustration has its own pale `pond` ground.
- **Gold** (`gold`) marks small illustration details and the dot beside the specification’s written status.

### Neutral

- **Paper** backs the page, header and reader search fields. **White** separates the email field from water. **Surface** backs code and supporting data.
- **Ink** carries headings and values, **Copy** carries paragraphs and **Muted** carries hints.
- **Rule** (`--line`) separates sections. **Row line** (`--row-line`) divides values on water. Use the darker **Control** border for editable fields.
- **Queue** is the dark strip in a [job trace](site/src/use-cases.tsx). Its white label sits beside the light blue payload and mint ID.

### Feedback

The [worker result](site/src/demo.css) starts blue. A successful lookup uses `verified` green on `verified-surface` with a `verified-line` edge. A miss uses `failed` rust with its matching surface and line. The [row comparison](site/src/value-rows.css) pairs green with a check mark for a fetched row. The email form uses rust for invalid borders and corrections. A successful email read uses a blue check and a written result.

**The selection rule.** Pair color with a line, icon or written state. Preserve selection in forced colors with an outline or underline.

## Typography

Use the bundled Manrope and Geist Mono variable fonts with system sans serif and monospace fallbacks. Tabular numerals align counts in either face. The tokens record the wide layout at the default text size.

| Role | Wide layout | Narrow screens and readers |
| --- | --- | --- |
| Homepage headline and sections | Manrope 600, 60 px and 35 px | At 390 and 320 px the headline is 34 px and sections are 28 px. |
| Reader title | Manrope 540, up to 42 px | Guide titles scale down to 28 px and specification titles to 30 px. |
| Subsection and step | Manrope 560, 24 px and 20 px | Guide subsections use 20 px at 56 rem and below. |
| Introduction | Manrope 450, 19 px | Drops to 17 px at 68 rem and 16 px at 34 rem. |
| Body | Manrope 400, 16/24 px | Guide paragraphs use 1.6 line height. Specification prose scales from 16 to 17.6 px at 1.65. |
| Navigation and labels | Manrope 550, 15 px for homepage links | Reader navigation and shared labels use 500 at 14/20 px. |
| Input, references and source | Geist Mono 400, 16/24 px for email and 14/20 px for references | Code uses 14 px at 1.55 line height. Narrow rows use 13 px. Reserve 12 px for compact data and index groups. |

**The data rule.** Set a value the reader can copy or compare in Geist Mono. Keep its label in Manrope.

## Layout

### Layout and controls

Align the header, content, dividers and footer to the same 76 rem maximum width. The default gutter is 48 px. At 72, 58, 30 and 22 rem it steps down to 32, 24, 20 and 16 px. Shared section spacing drops from 64 to 48 px at 58 rem.

The homepage pairs the introduction and demo in two nearly equal columns. At 50 rem and below they stack, as does the lookup diagram. Homepage sections have 42 px above and 56 px below their content, reduced to 34 and 40 px in the stacked layout. Use container queries for controls that can also appear in a narrower column. Below 18 rem of available space, the email action moves below the input.

### Reading order

Keep a persistent label near its field, the action near its input and the result near that action. Preserve source order when controls wrap. A reader can expand a row in place, inspect its full bytes and follow the same selection in the diagram. Keep the source examples and document links available without JavaScript.

### Guides and specification

Both readers use a 17 rem contents column, including 2 rem before the divider. At 68 rem the column narrows to 14 rem. At 56 rem a disclosure above the article replaces it. Guide sections generally cap at 47 rem. Set reading text near `55ch` in both readers. Keep anchor targets clear of sticky headers and preserve section links without scripts.

Give the guide search and use case filter separate labels and clear actions. The [specification index](site/spec/reader.js) can show the current chapter’s subsections or all subsections. Search the entire document, including folded sections. List exact titles before partial titles and text matches. Keep keyboard order identical to the list. Omit navigation and search from printed protocol text.

## Elevation & Depth

Keep static panels flat. Fine rules and pale fills separate groups. An inset two-pixel line identifies the active language. In segmented controls the selected tab uses `0 2px 4px #10264610`. The field explorer uses `0 2px 5px #1e407715` for movable nodes and `0 2px 4px #101b350a` for graph tools. The selected node gains a three-pixel blue ring.

## Shapes

Use 6 px corners on inputs, buttons and code. A segmented control has a 12 px track and an 8 px selection. The email demo has 14 px corners, the job trace 16 px. Use one-pixel borders and keep the two-pixel focus outline visible with a three-pixel offset. In scrolling code, move the outline inside to prevent clipping. Show focus on the wrapper of a composite field.

## Components

### Navigation

The [homepage masthead](site/src/navigation.tsx) scrolls with the page. Its wave mark and name face four links above a fine rule. The bar is at least 84 px tall. At 50 rem or less it drops to 62 px and a menu opens full-screen with 20 px links. Keep keyboard focus inside the open menu. Escape closes it and returns focus to its toggle. Without scripting the links remain visible. The readers use a separate sticky header, normally 64 px high and 56 px at 56 rem and below.

### Actions and input

Use one filled action per decision. The homepage link is 50 px high with 16 px text on wide screens. In a guide exercise the secondary action has a white fill and a visible border. Hover turns the fill pale blue and the border signal blue.

The [email form](site/src/email-demo.tsx) pairs a 44 px white input with a 44 px blue button. The disabled button turns muted. On invalid input, focus the field, describe how to fix it and offer a reset. The [count stepper](site/src/decoy-count.tsx) in the explorer has 44 px controls and disables each button at its limit.

### Results and disclosures

Use a button with `aria-expanded` for each stored row. Keep the diagram’s `aria-pressed` state in sync. A caret turns when a row or question opens. Keep original and decoy roles hidden until the read succeeds. Clear old results on edit and announce changes through a status region. In a job trace, name the worker and the number of rows or slots checked on success. Explain how to recover from an unsuccessful read.

Keep focus on the action as the result comes into view. If zoom would push that action out of view in the [field explorer](site/src/key-playback.tsx), focus the returned value. Respect a reader who has scrolled away. Enable motion only with `prefers-reduced-motion: no-preference`. The email labels enter over 280 ms with `--ease`. With reduced motion, show the result immediately and offer manual steps in the explorer.

### Code and selection

The [language tabs](site/src/ui/tabs.tsx) give the selected item a heavier label and underline. The [copy action](site/src/snippet.tsx) follows the chosen language and terminal mode. Name the copied object in the accessible label. Copy the full source even when an excerpt is visible. Soft wrapping must preserve copied bytes. Announce success only for the current snippet. On clipboard failure, expose and select the source and offer the system shortcut.

### Checks

Target WCAG 2.2 AA. Run the [site checks](CONTRIBUTING.md#documentation) against one staged build. Check the first result and examples at 320 × 660 and 390 × 844, then review 768, 1024 and 1440 px widths. Verify keyboard order, focus, mobile navigation, forced colors, reduced motion, 200% text and static links without JavaScript. Check real devices and screen readers before release.

## Do's and Don'ts

### Do:

- **Do** give standalone controls a target of at least 44 × 44 CSS pixels.
- **Do** keep long code and two-dimensional tables scrollable within their container.
- **Do** preserve a visible focus indicator beside adjacent controls and under sticky headers.
- **Do** provide an immediate result and manual steps when motion is reduced.

### Don't:

- **Don't** require a reader to interpret an illustration to use the demo.
- **Don't** use gold for text, actions or chart data, or faint rules for input boundaries.
- **Don't** set interface text below 12 px or runnable code below 14 px.
- **Don't** put an edited sample, reference or temporary key in a URL, source listing, log or analytics event.
