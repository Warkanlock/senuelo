---
name: Señuelo
description: Visual language for the browser demo, guides and protocol reference.
colors:
  paper: "#fdfcf8"
  ink: "#101b35"
  primary: "#244adc"
  signal: "#2143cc"
  water: "#e9efff"
  gold: "#ffbf39"
  status: "#ffbd38"
  copy: "#39465e"
  muted: "#56617b"
  rule: "#d8dce4"
  control: "#71809c"
  surface: "#f2f5fb"
  white: "#ffffff"
  primary-hover: "#1837b0"
  invalid: "#a22a36"
  verified: "#0c6248"
typography:
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "3.625rem"
    fontWeight: 560
    lineHeight: 1.08
    letterSpacing: "-0.052em"
  section:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 540
    lineHeight: 1.2
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 560
    lineHeight: 1.28
  lead:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 440
    lineHeight: "1.75rem"
    letterSpacing: "-0.012em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: "1.25rem"
  action:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 560
    lineHeight: "1.25rem"
  field:
    fontFamily: "Geist Mono, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.375rem"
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
spacing:
  unit: "0.5rem"
  gutter: "3rem"
  section: "4rem"
  bar: "4rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    typography: "{typography.action}"
    padding: "0.625rem 1.25rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.muted}"
  button-ghost:
    textColor: "{colors.signal}"
    rounded: "{rounded.control}"
    typography: "{typography.label}"
    padding: "0.5rem 0.75rem"
  button-ghost-hover:
    backgroundColor: "{colors.water}"
  sample-input:
    typography: "{typography.field}"
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.625rem 0.75rem"
  count-stepper:
    textColor: "{colors.signal}"
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.control}"
  navigation:
    typography: "{typography.label}"
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "0.375rem 0"
  language-tab:
    typography: "{typography.label}"
    textColor: "{colors.copy}"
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
    padding: "1rem 0"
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

This reference describes the [shared styles](site/style.css), [homepage](site/src/home.css), [guides](site/src/guides.css) and [specification](site/spec/reader.css). The recorded sizes describe the current implementation. They leave the composition and sample content open.

## Colors

Paper and ink carry most of the page. Small changes in blue distinguish a link, a selected control and a code surface.

### Primary

- **Action blue** (`primary`, CSS `--accent`) fills the main action and draws the keyboard focus ring. Use white on the filled control. Its hover state uses the deeper `primary-hover`.
- **Signal blue** (`signal`) marks text actions and the selected language. An underline or edge also marks the selection.
- **Water** (`water`, CSS `--frost`) fills control groups and the hover area of a copy button. **Gold** belongs to the small details in the linework. The separate `status` dot accompanies a written label.

### Neutral

- **Paper** holds the page. **White** distinguishes a selected surface. **Surface** backs code and supporting data.
- **Ink** carries headings and values, **Copy** carries paragraphs and **Muted** carries hints.
- **Rule** (`--line`) separates related rows. **Control** outlines editable fields so their edges remain visible on paper.

### Feedback

An invalid sample uses the `invalid` border and a written correction. A successful workflow uses `verified` for its returned value. A word, icon or line conveys the same state without color.

## Typography

Load the locally bundled Manrope and Geist Mono variable fonts. The fallbacks are the system sans serif and monospace families. Keep tabular numerals for comparable data.

| Role | Measured treatment at 1440 px | Use |
| --- | --- | --- |
| Headline | Manrope 560, 58 px, 1.08 line height | Page title. The current size drops to 36 px at 390 and 32 px at 320. |
| Section | Manrope 540, 34 px, 1.2 | Section headings, down to 26 px on phones. |
| Lead | Manrope 440, 18/28 px | Opening paragraph. Below the wide layout it uses the body style. |
| Body | Manrope 400, 16/24 px | Explanations with a usual measure of 65 characters. |
| Labels and actions | Manrope 500 and 560, 14/20 px | Field labels, navigation and buttons. |
| Data | Geist Mono 400, 16/22 px for input and 14/20 px for references | Exact values and commands. Snippet line height is 1.55. Reserve 12/16 px for ticks and index groups. |

## Layout

The shared content width caps at 76 rem. The header, main content, rules and footer line up. Default gutters are 48 px and step down to 32, 24, 20 and 16 px at widths of 72, 58, 30 and 22 rem. The section spacing variable changes from 64 to 48 px at 58 rem.

### Reading order

Put a label next to the field it describes, an action next to its input and the result next to that action. Keep source order consistent with visual order when a row wraps. Preserve the reader’s place when a result changes.

### Guides and specification

The two readers share a 17 rem contents column and a flexible article. At 68 rem the column drops to 14 rem. At 56 rem a disclosure above the article replaces the side column. Guide sections cap at 47 rem. Preserve section addresses, including when a disclosure opens. Keep search controls out of printed protocol text.

## Elevation & Depth

The page and controls sit flat. Separate content with space, fine rules and pale fills. A selected language uses a two-pixel inset underline. In a segmented guide control, a raised selection uses the small shadow `0 2px 4px #10264610`. Diagram controls use `0 2px 5px #1e407715` over their drawing. Keep those shadows local to the control.

## Shapes

Fields, buttons and code use the shared 6 px radius. A grouped tab strip has a 12 px outer radius and an 8 px selection. Use one-pixel borders for dividers and input edges. The standard keyboard outline is two pixels wide with a three-pixel offset. In scrolling code, move the outline inside to prevent clipping.

## Components

### Navigation

The [masthead](site/src/navigation.tsx) pairs the wave mark with the name. On wide screens the bar is 64 px high before its lower rule. At 50 rem or less, the compact bar is 56 px high. With scripting, the menu keeps focus inside until a link or Escape closes it. Without scripting the links remain visible.

### Actions and input

The [primary control](site/src/home.css) pairs blue with white text. Default padding is 10 px vertically and 20 px horizontally. A disabled demo action uses the muted fill. Give each decision a single primary action and name its effect.

Use the [sample field](site/src/home-demo.tsx) for an editable value and the [stepper](site/src/decoy-count.tsx) for the decoy count. Give the field a persistent label and show a correction beside an invalid value. The stepper has 44 px controls and disables the relevant button at either limit.

### Code and selection

The [language tabs](site/src/ui/tabs.tsx) underline the active item. Keep its label heavier and expose selection to assistive technology. The [snippet](site/src/snippet.tsx) uses a pale background and a separate, text-labeled copy button. Copy exactly the displayed source even when it wraps. On clipboard failure, select the source and offer the system shortcut.

### Results and disclosures

Show the returned value only after a successful read. Clear an old result when the input changes. Announce the update and keep focus on the action if the result is visible. A native disclosure pairs its question with a plus or minus and separates entries with a fine rule.

### Checks

Run the [site checks](CONTRIBUTING.md#documentation) against the same staged build. Inspect 320, 390, 768, 1024 and 1440 px, keyboard order, focus, forced colors, reduced motion, 200% text, static links and script-free instructions. Check real devices and screen readers before release.

## Do's and Don'ts

### Do:

- **Do** give standalone controls a target of at least 44 × 44 CSS pixels.
- **Do** pair color with a visible label, underline or icon.
- **Do** keep long code and tables scrollable within their container.
- **Do** provide an immediate result and manual steps when motion is reduced.

### Don't:

- **Don't** require a reader to interpret an illustration to use the demo.
- **Don't** use gold for text on paper or faint rules for input boundaries.
- **Don't** place an edited sample, reference or temporary key in a URL, source listing or log.
- **Don't** make the reader wait for an animation to see a result.
