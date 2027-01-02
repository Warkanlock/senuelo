---
name: Señuelo
description: Database field encryption, explained with an etched duck pond and rows readers can check.
colors:
  paper: "#fdfcf8"
  panel: "#ffffff"
  surface: "#f2f5fb"
  water: "#e9efff"
  water-deep: "#dce6ff"
  pond: "#e5efff"
  ink: "#101b35"
  copy: "#39465e"
  muted: "#56617b"
  primary: "#244adc"
  primary-deep: "#1837b0"
  signal: "#2143cc"
  rule: "#d8dce4"
  control: "#71809c"
  gold: "#ffbf39"
  verified: "#056054"
  verified-surface: "#dff7f1"
  failed: "#873816"
  failed-surface: "#fff0e8"
  queue: "#11162a"
typography:
  headline:
    fontFamily: Manrope
    fontSize: 58px
    fontWeight: 560
    lineHeight: 1.08
    letterSpacing: "-0.052em"
  page-title:
    fontFamily: Manrope
    fontSize: 42px
    fontWeight: 540
    lineHeight: 1.14
    letterSpacing: "-0.04em"
  section-title:
    fontFamily: Manrope
    fontSize: 34px
    fontWeight: 540
    lineHeight: 1.2
    letterSpacing: "-0.04em"
  subsection:
    fontFamily: Manrope
    fontSize: 24px
    fontWeight: 560
    lineHeight: 1.28
    letterSpacing: "-0.035em"
  step-title:
    fontFamily: Manrope
    fontSize: 20px
    fontWeight: 560
    lineHeight: 1.36
    letterSpacing: "-0.025em"
  lead:
    fontFamily: Manrope
    fontSize: 18px
    fontWeight: 440
    lineHeight: 1.56
  body:
    fontFamily: Manrope
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: 560
    lineHeight: 1.43
  label:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.43
  reference:
    fontFamily: Geist Mono
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
  data:
    fontFamily: Geist Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.33
rounded:
  control: 6px
  nested: 8px
  node: 12px
  pond: 14px
  panel: 16px
spacing:
  unit: 8px
  gutter: 48px
  section: 64px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.panel}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: 10px 20px
    height: 44px
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
  button-outline:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.signal}"
    rounded: "{rounded.control}"
    padding: 8px 12px
    height: 44px
  button-outline-hover:
    backgroundColor: "{colors.water}"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: 10px 12px
    height: 44px
  stepper:
    backgroundColor: "{colors.water}"
    textColor: "{colors.signal}"
    rounded: "{rounded.nested}"
    size: 44px
  stepper-hover:
    backgroundColor: "{colors.water-deep}"
  snippet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.reference}"
    rounded: "{rounded.control}"
    padding: 16px 20px
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
    padding: 24px
  sample-pond:
    backgroundColor: "{colors.pond}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pond}"
    padding: 20px 24px
  queue-line:
    backgroundColor: "{colors.queue}"
    textColor: "{colors.panel}"
    padding: 16px 24px
  worker-result-opened:
    backgroundColor: "{colors.verified-surface}"
    textColor: "{colors.verified}"
    padding: 20px 24px
  worker-result-miss:
    backgroundColor: "{colors.failed-surface}"
    textColor: "{colors.failed}"
    padding: 20px 24px
---

# Design System: Señuelo

## Overview

**Creative North Star: "The Etched Pond"**

Señuelo looks like a print pulled in one blue ink on warm paper. Four ducks sit on the water and look alike, which is the point of the product: the original value hides among its decoys. One gold sun is the only warm color in the scene. Everything around the pond stays quiet so a backend developer can follow one phone number from the order to the worker.

The mood is calm and exact. Pages hold still until someone interacts, and a value appears only after the read that verifies it. Explanation is set in Manrope. Anything a reader might compare, copy or check is set in Geist Mono and aligned in rows. Thin rules and pale blue fills group the content, so the etching never competes with decoration.

**Key Characteristics:**
- One blue ink on off-white paper, with a single gold accent.
- Etched line illustration that carries the decoy analogy.
- Aligned rows of monospace data that readers can verify.
- Thin rules and tints in place of raised cards.
- Stillness by default, with short motion in answer to an action.

## Colors

A single blue on warm paper, cooled by pale water tints and interrupted once by gold. The names below are the ones used in this file. Where a CSS variable has a different name, it follows in brackets.

### Primary
- **Etching Blue** (`primary`, #244adc, `--accent`): the filled action, the illustration ink, links and the focus outline. White text on it has a contrast of 6.8:1.
- **Deep Etching Blue** (`primary-deep`, #1837b0): hover on a filled action.
- **Signal Blue** (`signal`, #2143cc): selected options, references, returned data and text controls.

### Secondary
- **Sun Gold** (`gold`, #ffbf39): the sun, the lotus, a duck’s bill and the dot beside the alpha notice. Contrast on paper is 1.6:1, so gold never carries text or meaning alone. Ink on gold reaches 10:1.

### Tertiary
- **Verified Green** (`verified`, #056054 on `verified-surface`, #dff7f1): a row that was fetched or a value that passed verification. Use `--verified`, `--verified-surface` and `--verified-line`.
- **Failed Rust** (`failed`, #873816 on `failed-surface`, #fff0e8): a read that found nothing or did not verify, or an input with an error. Use `--failed`, `--failed-surface` and `--failed-line`.

### Neutral
- **Warm Paper** (`paper`, #fdfcf8): the page, header and fields.
- **White Panel** (`panel`, #ffffff): graphs, diagrams and demo panels that need to separate from the paper.
- **Mist** (`surface`, #f2f5fb): code blocks, callouts and the footer bank.
- **Shallow Water** (`water`, #e9efff, `--frost`): selected rows, inline code, pagers and hover on quiet controls. It deepens to `water-deep` (#dce6ff) on hover.
- **Pond Water** (`pond`, #e5efff): the ground behind an interactive flock.
- **Night Ink** (`ink`, #101b35): headings, values and tooltips.
- **Copy Slate** (`copy`, #39465e): running text, at 9.2:1 on paper.
- **Muted Slate** (`muted`, #56617b): hints, captions and placeholders, at 6:1 on paper.
- **Hairline** (`rule`, #d8dce4, `--line`): dividers and panel borders. It is decorative, so it never marks the edge of a field.
- **Field Edge** (`control`, #71809c): borders on fields and outlined controls, at 3.9:1 on paper.
- **Queue Night** (`queue`, #11162a): the queue message bar only.

### Named Rules
**The One Ink Rule.** Blue is the only color used for action and selection. Add a tint of water before adding a hue.

**The Single Sun Rule.** Gold belongs to the scene and the alpha notice. A gold button, heading or chart series is wrong.

**The Earned Green Rule.** Green appears only after a read succeeds. It never decorates a heading, a button or a marketing claim.

## Typography

**Display and Body Font:** Manrope, with `system-ui, sans-serif`
**Data Font:** Geist Mono, with `monospace`

Manrope at medium weights keeps large headings firm without shouting, and its tight tracking matches the etched line. Geist Mono marks data. The root sets `tabular-nums`, so counts stay aligned in both faces. Both fonts are self-hosted variable files.

### Hierarchy
- **Headline** (560, 58px, 1.08): the home headline. It scales with `clamp(2.25rem, 4.25vw, 3.625rem)`.
- **Page title** (540, 42px, 1.14): guide chapters and the specification title, from 28px and 30px upward.
- **Section title** (540, 34px, 1.2): chapters on the landing page.
- **Subsection** (560, 24px, 1.28): headings inside a guide or a demo.
- **Step title** (560, 20px, 1.36): numbered steps and exercise headings.
- **Lead** (440, 18px, 28px line): the paragraph below a title, up to 57 characters wide in the guides.
- **Body** (400, 16px, 1.5): running text. Guides use a line height of 1.6 and the specification 1.65.
- **Button and label** (560 and 500, 14px, 20px line): actions, navigation, field labels and captions. Larger actions use 16px.
- **Reference** (400, 14px, 20px line): code, references and values.
- **Data** (500, 12px, 16px line): ticks, slot labels and index group names.

### Named Rules
**The Two Voices Rule.** Manrope explains and Geist Mono shows evidence. If a reader could copy it or compare it with another row, it is mono.

**The Medium Weight Rule.** Headings stay between 540 and 560, apart from the two smallest levels of the specification (580 and 620). Create hierarchy with size and tracking. Keep 600 and above for table headers and for a selected or returned value inside a row.

## Layout

The gutter steps down with the viewport: 48px, then 32px at 72rem, 24px at 58rem, 20px at 30rem and 16px at 22rem. Sections are 64px apart and drop to 48px at 58rem. The header is 64px tall and 56px on small screens.

Both readers share one grid: a 17rem contents column beside the article, reduced to 14rem at 68rem and folded into a disclosure at 56rem. Landing chapters use asymmetric pairs such as 5:6 or 2:3, and stack at 50rem.

Demos and exercises respond to their container. Use a container query when a component can appear both on the landing page and inside a guide column. Keep media queries for the page frame.

## Elevation & Depth

The page is flat. Thin rules separate content and tints mark state. White panels use a 1px hairline border in place of a shadow. The header stays attached to the top edge and is separated by a rule.

### Shadow Vocabulary
- **Movable node** (`0 2px 5px #1e407715`): steps on the storage graph, which sit above the dotted canvas.
- **Graph tools** (`0 2px 4px #101b350a`): the zoom controls that float over the canvas.
- **Active segment** (`0 2px 4px #10264610`): the selected tab inside a tinted track.
- **Selected halo** (`0 0 0 3px #244adc24`): a ring around the selected graph step. It shows state, not height.

### Named Rules
**The Flat Water Rule.** Only something that moves or slides may cast a shadow: a graph node, the graph tools or the active segment. A static panel with a drop shadow is wrong.

## Shapes

Corners grow with the size of the object. Controls, code blocks and the storage graph use a tight 6px. Parts nested inside a control, such as pager buttons and segments, use 8px. Graph steps and option tiles use 12px, an interactive pond 14px, and demo panels 16px. Circles are for step numbers, markers and count presets.

Borders are 1px. Use a dashed border for something absent or not yet resolved, such as an entry that did not match, and for chart guides. Use a 2px line for the selected tab or the current index entry, and a 3px bar for a quotation. Illustration is drawn with round caps and joins in a single blue, filled with flat water tints.

## Components

### Buttons
Quiet and direct, with one filled action per decision.
- **Primary:** etching blue with white 14px text, 6px corners, 44px tall and 10px 20px padding. Hover darkens the fill. A trailing arrow may move 2px.
- **Outline:** white with signal blue text and a field-edge border. Hover fills with shallow water and darkens the border.
- **Text:** signal blue, still 44px tall. Hover adds an underline.
- **States:** press scales to 0.98. Focus draws a 2px blue outline with a 3px offset. Disabled fills turn muted slate, and disabled pager buttons fade to 40%.

### Tabs
- **Underlined:** muted labels on a hairline, with blue text and a 2px line on the selected tab. Use these to switch examples.
- **Segmented:** a shallow water track with 4px padding, 12px corners and a white active segment. Use these inside a diagram or chart.

### Fields
- **Style:** paper background, field-edge border, 6px corners and at least 44px tall. Values that go into a record are 16px Geist Mono.
- **Hover and focus:** the border turns blue and the focus outline stays visible. A composite field draws focus on its wrapper.
- **Error:** the border turns red and a message explains the recovery action.

### Code blocks
Mist background, 6px corners and a toolbar separated by a hairline. The label sits at the left and the copy action at the right. Terminal lines use signal blue and comments use muted slate.

### Panels
White, 16px corners and a hairline. Use one for a self-contained demo or diagram. Group ordinary content with rules.

### Navigation
A sticky paper header with the wave mark and 14px links in ink. Hover underlines in signal blue. At 50rem it becomes a menu that covers the screen, with 24px links separated by rules.

### Etched pond
The signature component. Each duck is a button drawn from the same plate, so nothing in its shape reveals its role. On hover or focus a duck tilts and a ring spreads on the water. In guides and demos, one duck stands for each stored value.

### Job trace
One panel follows a job from top to bottom. A dark queue bar holds the message, the stores hang from a blue line with open markers, and the worker result closes the panel. The result is shallow water before the read, green when the value opens and rust when it does not.

### Data rows
Rows are separated by hairlines, with labels at the left and mono values at the right. A returned row gains a shallow water fill and signal blue text. Names and written states accompany every color change.

## Do's and Don'ts

### Do:
- **Do** reuse the `font` and color variables in [`site/style.css`](site/style.css) before writing a literal value.
- **Do** use `control` (#71809c) for the edge of anything a reader can operate.
- **Do** pair green and rust with words, such as the worker’s name and the number of verified rows.
- **Do** put motion behind `prefers-reduced-motion: no-preference` and use `cubic-bezier(.22, 1, .36, 1)`.
- **Do** provide a forced-colors outline wherever selection relies on a fill.

### Don't:
- **Don't** use gold for text, actions or chart data.
- **Don't** add a drop shadow to a static panel.
- **Don't** set text below 12px.
- **Don't** introduce another green, red or gold. Use `verified`, `failed` and `gold`.
- **Don't** draw one duck differently to hint at the original before the reader has recovered it.

## Direction

Show a backend developer where a phone number goes when support retries a text. **Run order 84** runs a preset in the browser. The editable sample has its own controls and result.

- Give the copy 47 parts of the available width and the etched pond 53. Preserve the illustration’s proportions. At 50 rem and below, stack the copy first and collapse the navigation into a menu.
- Use Manrope for the explanation and Geist Mono for data that readers can compare. Reserve gold for the sun, the duck and the alpha notice.
- The four ducks are a visual analogy. Choosing a duck must never disclose its role. The service animation uses the actual sample and its configured count.
- Keep the headline and pond still until someone interacts. **Recover value** always shows the result immediately. With reduced motion, replace **Replay** with **View steps** and let the reader advance.

Avoid floating navigation, decorative gradients, interchangeable feature cards and unverified claims about security or adoption.

## Reading order

1. Lead with order 84. Support retries the text, finance sees $120 and the notification worker needs the phone number.
2. Let the visitor run the same preset in the browser and Node.js. Let readers change the queue message. Distinguish a job rejected before lookup, an ID that finds zero rows and a partial result. Give each failure a specific recovery action.
3. Keep editable samples separate from runnable presets. Carry the selected case to the guides. Keep personal edits, keys and references out of source files and URLs.
4. Pair each installation command with its output. Distinguish the source revision, record format, tagged libraries and CLI. Use separate rows in both JavaScript quickstarts. Label the packed variant.
5. Keep the project status near the headline and link to the limits, comparison and specification.

## Layout and controls

Use the variables in [`site/style.css`](site/style.css). The page is at most 76 rem wide. Align the header, content, dividers and footer to the same edges. At default text size, use 32 px gutters at 1024 px, 20 px at 390 px and 16 px at 320 px. Leave 16–24 px within a group and 48–64 px between chapters.

Use a 58 px maximum for the home headline, 36 px on most phones and a smaller size where needed on narrow screens. Home section titles range from 26 to 34 px at weight 540. Set body copy at 16–18 px. Reserve 14 px for labels and secondary copy, and 12 px for compact chart ticks and index group names. Keep runnable code at 14 px or larger.

- Give standalone controls at least 44 × 44 CSS px and a 6 px corner radius. Use dark field borders and one filled action per decision. Show selected options with a line or a written state as well as color. Keep the two-pixel focus outline visible beside adjacent controls.
- Use thin rules to group content. Align comparable values in rows. Keep long source listings and two-dimensional tables scrollable inside the page. Soft wrapping must leave selected and copied bytes intact.
- Name the copied object in the button’s accessible label. Announce success only for the current snippet. On clipboard failure, select the source and offer the system copy shortcut.
- Show a value only after the read succeeds. Name the worker and the number of verified rows. Keep keyboard focus on the control unless showing the result would scroll it out of view. In that case focus the returned value. Clear the result when the sample changes and offer a way to restore an invalid value.

## Guides and specification

Align both readers to a shared grid. At the widest size the contents column has 240 px of usable space and 32 px to the divider. Keep prose near 65–75 characters per line, which is about `55ch` in Manrope. At 56 rem and below, put a disclosure above the article. The chapter search and the scenario filter have separate labels and clear actions.

Keep the specification readable without scripts and preserve its section links. Show the current chapter’s subsections on demand. Search the whole document even when a subsection is folded. List exact section titles first, then partial titles and mentions in the text. Keep the keyboard order identical to the list. Keep navigation separate from the printable protocol text.

In the branch guide, compare a misrouted job with the corrected handler. Count database reads so the reader can check that permission comes first.

Follow one sample through encryption, placement, storage and a read with a different ID. The final step uses fixed code examples so readers can reproduce their output. Label the order ID, pickup phone and random reference separately. Explain the service key without showing its bytes.

## Checks

Run the [site tests and browser checks](CONTRIBUTING.md) against one staged build. Check the first result and the installer at 320 × 660 and 390 × 844, then review 768, 1024 and 1440 px. Verify keyboard order, reduced motion, forced colors, 200% text, mobile navigation and static links without JavaScript. Review real devices and screen readers before release. Keep sample keys and edits out of URLs, logs and analytics.
