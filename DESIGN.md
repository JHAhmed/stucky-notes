---
version: alpha
name: Stucky-design-system
description: 'Light skeuomorphism for a Windows 11 sticky-notes app and its landing page. Graphite colours (true neutral greys, near-black ink, one marigold accent) on a Porcelain build: a grey window base, white content cards lifted on soft shadows, and controls with a 1px top highlight so they read as pressable. Light and dark are both first-class. Google Sans Flex carries every piece of interface text, Parkinsans carries the big headlines and the text inside notes, and Boldonse is the wordmark and nothing else. Every icon is a MageIcon.'

colors:
  canvas: '#f3f3f5'
  surface: '#ffffff'
  surface-sunken: '#f6f6f7'
  raised-top: '#ffffff'
  raised-bottom: '#f4f4f6'
  raised-hover-top: '#ffffff'
  raised-hover-bottom: '#ececef'
  fill: '#ececef'
  backdrop: '#e6e6e9'
  ink: '#111113'
  ink-muted: '#55575e'
  ink-subtle: '#64666d'
  ink-disabled: '#898b92'
  hairline: '#e6e6e9'
  hairline-strong: '#d6d6db'
  highlight: 'rgba(255,255,255,0.95)'
  shade: 'rgba(17,17,19,0.06)'
  accent: '#f6bd48'
  accent-bottom: '#f0b23c'
  accent-edge: '#e0a32e'
  accent-ink: '#946405'
  on-accent: '#1d1503'
  focus-ring: '#946405'
  danger: '#c93a3a'
  success: '#25844a'
  scrim: 'rgba(17,17,19,0.32)'

colors-dark:
  canvas: '#0c0c0e'
  surface: '#131417'
  surface-sunken: '#0e0f11'
  raised-top: '#212226'
  raised-bottom: '#1a1b1e'
  raised-hover-top: '#2a2b30'
  raised-hover-bottom: '#212226'
  fill: '#1a1b1f'
  backdrop: '#050506'
  ink: '#f1f1f2'
  ink-muted: '#a0a2a8'
  ink-subtle: '#82858c'
  ink-disabled: '#5f6269'
  hairline: '#222327'
  hairline-strong: '#303237'
  highlight: 'rgba(255,255,255,0.06)'
  shade: 'rgba(0,0,0,0.35)'
  accent: '#f6bd48'
  accent-bottom: '#e5a52a'
  accent-edge: '#c98f1c'
  accent-ink: '#f4b740'
  on-accent: '#1d1503'
  focus-ring: '#f4b740'
  danger: '#f07a7a'
  success: '#4cc67c'
  scrim: 'rgba(0,0,0,0.55)'

note-colors:
  yellow: { paper: '#fde68a', paper-dark: '#4b3b10' }
  mint: { paper: '#bbf7d0', paper-dark: '#14462e' }
  sky: { paper: '#bae6fd', paper-dark: '#10425d' }
  pink: { paper: '#fbcfe8', paper-dark: '#59273f' }
  lilac: { paper: '#ddd6fe', paper-dark: '#3c3160' }
  peach: { paper: '#fed7aa', paper-dark: '#5f2c1a' }
  note-ink: '#2a2516'
  note-ink-dark: '#f1ece0'
  note-header: 'rgba(0,0,0,0.08)'
  note-header-dark: 'rgba(0,0,0,0.2)'

typography:
  wordmark-sm:
    fontFamily: Boldonse
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.0
    letterSpacing: -0.12px
  wordmark-md:
    fontFamily: Boldonse
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.0
    letterSpacing: -0.18px
  display-xl:
    fontFamily: Parkinsans
    fontSize: 64px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -1.9px
  display-lg:
    fontFamily: Parkinsans
    fontSize: 44px
    fontWeight: 600
    lineHeight: 1.10
    letterSpacing: -1.2px
  display-md:
    fontFamily: Parkinsans
    fontSize: 30px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.7px
  headline:
    fontFamily: Google Sans Flex
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.3px
  subhead:
    fontFamily: Google Sans Flex
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: -0.1px
  body-lg:
    fontFamily: Google Sans Flex
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0
  title:
    fontFamily: Google Sans Flex
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.30
    letterSpacing: -0.25px
  body:
    fontFamily: Google Sans Flex
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  body-strong:
    fontFamily: Google Sans Flex
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: 0
  caption:
    fontFamily: Google Sans Flex
    fontSize: 11.5px
    fontWeight: 400
    lineHeight: 1.40
    letterSpacing: 0
  label:
    fontFamily: Google Sans Flex
    fontSize: 11.5px
    fontWeight: 600
    lineHeight: 1.30
    letterSpacing: 0
  button:
    fontFamily: Google Sans Flex
    fontSize: 12.5px
    fontWeight: 500
    lineHeight: 1.20
    letterSpacing: 0
  button-lg:
    fontFamily: Google Sans Flex
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.20
    letterSpacing: 0
  kbd:
    fontFamily: Google Sans Flex
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: 0
  note-body:
    fontFamily: Parkinsans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: 0
  note-title:
    fontFamily: Parkinsans
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.20
    letterSpacing: 0

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 14px
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 96px

components:
  button-primary:
    backgroundColor: 'linear-gradient({colors.accent}, {colors.accent-bottom})'
    textColor: '{colors.on-accent}'
    typography: '{typography.button}'
    rounded: '{rounded.md}'
    padding: 0 12px
    height: 32px
  button-secondary:
    backgroundColor: 'linear-gradient({colors.raised-top}, {colors.raised-bottom})'
    textColor: '{colors.ink}'
    typography: '{typography.button}'
    rounded: '{rounded.md}'
    padding: 0 12px
    height: 32px
  button-danger:
    backgroundColor: 'linear-gradient({colors.raised-top}, {colors.raised-bottom})'
    textColor: '{colors.danger}'
    typography: '{typography.button}'
    rounded: '{rounded.md}'
    padding: 0 12px
    height: 32px
  icon-button:
    backgroundColor: transparent
    textColor: '{colors.ink-subtle}'
    rounded: '{rounded.sm}'
    size: 28px
  segmented-track:
    backgroundColor: '{colors.surface-sunken}'
    textColor: '{colors.ink-muted}'
    typography: '{typography.button}'
    rounded: '{rounded.md}'
    padding: 2px
  segmented-option-selected:
    backgroundColor: 'linear-gradient({colors.raised-top}, {colors.raised-bottom})'
    textColor: '{colors.ink}'
    typography: '{typography.button}'
    rounded: '{rounded.sm}'
    padding: 5px 10px
  switch:
    backgroundColor: '{colors.ink-disabled}'
    borderColor: '{colors.ink-subtle} at 10%'
    rounded: '{rounded.pill}'
    size: 36px x 20px
  switch-on:
    backgroundColor: 'linear-gradient({colors.accent}, {colors.accent-bottom})'
    borderColor: '{colors.ink-subtle} at 10%'
    rounded: '{rounded.pill}'
  slider:
    backgroundColor: '{colors.surface-sunken}'
    rounded: '{rounded.pill}'
    height: 4px
  hotkey-input:
    textColor: '{colors.ink-muted}'
    typography: '{typography.body}'
  text-input:
    backgroundColor: '{colors.surface-sunken}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    padding: 0 10px
    height: 32px
  kbd:
    backgroundColor: 'linear-gradient({colors.raised-top}, {colors.raised-bottom})'
    textColor: '{colors.ink-muted}'
    typography: '{typography.kbd}'
    rounded: '{rounded.xs}'
    padding: 0 4px
    height: 20px
  nav-item:
    backgroundColor: transparent
    textColor: '{colors.ink-muted}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    padding: 0 10px
    height: 36px
  nav-item-selected:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
  content-card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.lg}'
    padding: 0 20px
    headerHeight: 64px
  settings-group:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.lg}'
  settings-row:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body-strong}'
    padding: 12px 16px
    height: 56px
  note-row:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    height: 52px
    padding: 0 20px
  note-editor-pane:
    backgroundColor: '{note-colors.<color>.paper}'
    textColor: '{note-colors.note-ink}'
    typography: '{typography.note-body}'
    rounded: '{rounded.md}'
    width: 320px
  popover:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.lg}'
    padding: 6px
  dialog:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.xl}'
    padding: 24px
  note-window:
    backgroundColor: '{note-colors.<color>.paper}'
    textColor: '{note-colors.note-ink}'
    typography: '{typography.note-body}'
    rounded: '{rounded.md}'
  note-header:
    backgroundColor: '{note-colors.note-header}'
    textColor: '{note-colors.note-ink}'
    height: 20px
    padding: 0 2px
  note-header-button:
    backgroundColor: transparent
    textColor: '{note-colors.note-ink}'
    rounded: '{rounded.xs}'
    size: 20px
  checklist-item:
    textColor: '{note-colors.note-ink}'
    typography: '{typography.note-body}'
    padding: 2px 0
  landing-nav:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink-muted}'
    typography: '{typography.body-lg}'
    height: 60px
  landing-hero:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.display-xl}'
    rounded: '{rounded.xl}'
    padding: 48px
  product-frame:
    backgroundColor: '{colors.canvas}'
    rounded: '{rounded.xl}'
    padding: 0
  feature-card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    typography: '{typography.body-lg}'
    rounded: '{rounded.lg}'
    padding: 24px
  footer:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink-subtle}'
    typography: '{typography.caption}'
    padding: 64px 32px
---

## Overview

Stucky is a sticky-notes app for Windows 11. The interface around the notes (the Dashboard, Settings, the first-run welcome window) and the landing page share one system, described here. The notes themselves follow the same foundations with a few rules of their own, in [Note windows](#note-windows).

The look is **light skeuomorphism**: flat colour, but every lifted surface carries a soft shadow and a 1px highlight along its top edge, and every control has a faint top-to-bottom gradient. Things look pressable without looking like plastic. It sits between the warm, lifted cards of tools like Duplicati and Cloudflare's dashboard and the dense, neutral precision of Linear.

The palette is **Graphite**: true neutral greys with no blue or warm cast, near-black ink, and a single **marigold** accent (`{colors.accent}` #f6bd48) that ties the chrome to the idea of a paper note. Marigold fills always carry dark text (`{colors.on-accent}`), never white.

The structure is **Porcelain**: a grey window base (`{colors.canvas}`) with the working area on a white card (`{colors.surface}`) lifted on a soft shadow. Navigation lives on the base, content lives on the card.

**Key characteristics**

- Light and dark are equal. Every colour token in `colors` has a twin with the same name in `colors-dark`.
- One accent, marigold. It marks the primary action, the "On top" pin, a switch that is on, and keyboard focus.
- Depth comes from soft shadows plus a 1px top highlight. No hard borders as the only separation on raised things.
- Three typefaces with strict jobs: Google Sans Flex for interface text, Parkinsans for big headlines and note text, Boldonse for the wordmark.
- Every icon is a MageIcon. No Unicode symbols, no emoji.
- The notes bring the colour. The chrome stays neutral so six note colours never fight it.

## Colors

### Surfaces

- **Canvas** (`{colors.canvas}`): the window base behind the sidebar and around the content card. Also the landing page background.
- **Surface** (`{colors.surface}`): content cards, settings groups, popovers, dialogs, the selected nav item.
- **Surface sunken** (`{colors.surface-sunken}`): inside of text inputs, search fields and segmented-control tracks.
- **Raised top / raised bottom** (`{colors.raised-top}` → `{colors.raised-bottom}`): the vertical gradient on secondary buttons, keys and the selected segment.
- **Raised hover** (`{colors.raised-hover-top}` → `{colors.raised-hover-bottom}`): the raised gradient under the pointer. One step lighter in dark mode; in light mode the bottom deepens instead, because white can't get lighter.
- **Fill** (`{colors.fill}`): neutral hover and pressed state for rows and ghost buttons.
- **Backdrop** (`{colors.backdrop}`): behind product frames on the landing page, standing in for a desktop.

### Text

- **Ink** (`{colors.ink}`): headings, note titles in the list, setting names, button labels.
- **Ink muted** (`{colors.ink-muted}`): secondary text, unselected nav items, body copy on the landing page. 7.2:1 on surface.
- **Ink subtle** (`{colors.ink-subtle}`): captions, timestamps, counts, placeholder text, setting descriptions. Tuned to pass 4.5:1 on surface, canvas and fill (a hovered or selected row). Light was #6a6c73 until 1.1, which fell to 4.45:1 on fill.
- **Ink disabled** (`{colors.ink-disabled}`): disabled controls, and the track of a switch that is off. It fails 4.5:1 on purpose, so never use it for text someone needs to read. It does pass 3:1 for the switch track.

### Lines and light

- **Hairline** (`{colors.hairline}`): 1px dividers between rows and around cards.
- **Hairline strong** (`{colors.hairline-strong}`): borders on buttons, keys and the switch track when off.
- **Highlight** (`{colors.highlight}`): the 1px inset line along the top edge of anything raised. Nearly white in light mode, 6% white in dark mode.
- **Shade** (`{colors.shade}`): the colour of soft shadows and inset shadows.

### Accent

- **Accent** (`{colors.accent}` → `{colors.accent-bottom}`, edged with `{colors.accent-edge}`): primary buttons, the switch when on. Fills only.
- **Accent ink** (`{colors.accent-ink}`): the accent where it must read as text or a line: the "On top" pin icon, links in the interface, the focus ring. In light mode it is a darker amber (#946405, 5.1:1 on white) because marigold itself is too pale to read on white.
- **On accent** (`{colors.on-accent}`): text and icons on a marigold fill. 10.6:1.

### Semantic

- **Danger** (`{colors.danger}`): "Delete forever", "Empty Trash" and destructive confirmations. Used as text or icon colour on a neutral button, never as a fill.
- **Success** (`{colors.success}`): rare confirmations such as "Backup saved". Text and icon only.
- Semantic colours don't count as accents.

### Selection

- **Chrome:** selected text sits on `{colors.accent}` at 35% in light and 30% in dark (ink on it is 15.6:1 and 8.0:1). Not the browser's blue.
- **Notes:** note ink at 18% in light and 22% in dark (`selection-note` on the note's paper), so a selection never looks like another app's UI on coloured paper.
- In forced colours, the system Highlight and HighlightText.

### Contrast

Text needs 4.5:1 (WCAG 1.4.3). The parts that show a control's state need 3:1 (1.4.11). Measured with the WCAG 2.x formula on the composited colours, as of 1.1. A range covers the six papers.

| Pair                                                                | Light              | Dark               | Needs |
| ------------------------------------------------------------------- | ------------------ | ------------------ | ----- |
| `ink-subtle` on surface / canvas / fill                             | 5.73 / 5.17 / 4.86 | 4.98 / 5.29 / 4.66 | 4.5   |
| A hidden note's title (`ink-muted`) on surface / fill               | 7.21 / 6.12        | 7.22 / 6.74        | 4.5   |
| Note ink at 72%: ticked items, a parent task's count, "N completed" | 5.11 to 5.52       | 5.51 to 5.98       | 4.5   |
| Note ink at 70%: the placeholder and "Add a task"                   | 4.86 to 5.21       | 5.33 to 5.75       | 4.5   |
| Switch off: `ink-disabled` track on surface / canvas                | 3.40 / 3.07        | 3.02 / 3.20        | 3     |
| Switch off: white thumb on the track                                | 3.40               | 6.11               | 3     |
| Switch on: the marigold track on surface / canvas                   | 1.71 / 1.54        | 10.78 / 11.44      | 3     |

Before 1.1 these were 4.45:1 (`ink-subtle` on fill), 2.94 to 3.03:1 (hidden rows at 45%), 3.68:1 (note ink at 60%), 2.53:1 (the placeholder at 45%) and 1.45:1 (the off track), from audit items D-17, D-18, D-19 and D-28.

**The one known miss:** a light-mode switch that is on. The marigold track is 1.71:1 against the surface, and its 10% `ink-subtle` edge (about 1.1:1) doesn't add to that. It's kept on purpose, as the owner's choice in 1.1 (see audit/DECISIONS.md, D-19): on and off still differ by fill, hue and thumb position, and the off track passes. A 1px `{colors.accent-ink}` edge on the on track would bring it to 5.14:1.

**Contrast themes** (Windows' Night sky, Desert and the rest; `forced-colors: active`). Windows swaps every colour for its own palette and drops gradients and shadows, so anything that only a gradient, a shadow or a token colour drew gets a system colour instead (D-20):

- **Switch:** a `CanvasText` edge on the track; on, the track fills with `Highlight`. The thumb keeps its own colour (`forced-color-adjust: none`): `ButtonText` off, `HighlightText` on, so it shows on either track.
- **Swatches** (the colour picker and the note list): `forced-color-adjust: none`, so the papers keep their colours. The current swatch gets a 2px `CanvasText` outline, since its ring is a shadow, and a focused one a `Highlight` ring instead of marigold.
- **Selected note row:** `Highlight` with `HighlightText`. The marigold bar is hidden; the fill says it.
- **Note window:** a 1px `CanvasText` edge on the paper, which otherwise has only its shadow.
- Text selection and the scrollbars use the system colours too (see Selection and the scrollbars).

## Typography

### Families

| Role              | Family               | Fallback stack                                                | Where                                                                                                                                                |
| ----------------- | -------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interface         | **Google Sans Flex** | `"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif` | Every piece of app text: Dashboard, Settings, menus, dialogs, buttons, the note header's tooltips. Landing page body, nav, buttons and H3 and below. |
| Display and notes | **Parkinsans**       | `"Google Sans Flex", "Segoe UI", sans-serif`                  | Landing page H1 and H2, the welcome window's heading, and the text inside every note.                                                                |
| Wordmark          | **Boldonse**         | `"Arial Black", sans-serif`                                   | The word "Stucky" and nothing else.                                                                                                                  |

All three are on Google Fonts under open licences. **The app bundles them**: ship the woff2 files with the app (for example in `static/fonts/`, with each licence file beside them) and load them with `@font-face`. The app works offline, so it never fetches fonts from Google at runtime. The landing page may load them from Google Fonts or self-host the same files.

Parkinsans has a slightly playful character. It earns its place in large headlines and inside notes, where personality is welcome. It stays out of the Dashboard and Settings, where people scan lists and labels.

**Google Sans Flex's vertical metrics are overridden** (`src/lib/styles/fonts.css`): ascent 99% and descent 26%, in place of the font's own 96.6% and 28.6%. As shipped, its capitals drew about 1.4px above an icon centred beside them in body text. The override moves the text down without changing line heights, so text and icons line up with `items-center` alone. Don't nudge a label with a top margin to meet its icon; if something still looks off, measure it and fix the metrics.

### Hierarchy

| Token                      | Family           | Size   | Weight | Line height | Tracking | Use                                                   |
| -------------------------- | ---------------- | ------ | ------ | ----------- | -------- | ----------------------------------------------------- |
| `{typography.display-xl}`  | Parkinsans       | 64px   | 600    | 1.05        | -1.9px   | Landing hero H1                                       |
| `{typography.display-lg}`  | Parkinsans       | 44px   | 600    | 1.10        | -1.2px   | Landing section H2                                    |
| `{typography.display-md}`  | Parkinsans       | 30px   | 600    | 1.15        | -0.7px   | Welcome window heading; landing H2 on phones          |
| `{typography.headline}`    | Google Sans Flex | 22px   | 600    | 1.25        | -0.3px   | Landing H3, feature card titles, dialog titles        |
| `{typography.subhead}`     | Google Sans Flex | 17px   | 400    | 1.50        | -0.1px   | Landing hero lead paragraph                           |
| `{typography.body-lg}`     | Google Sans Flex | 15px   | 400    | 1.55        | 0        | Landing body copy                                     |
| `{typography.title}`       | Google Sans Flex | 17px   | 600    | 1.30        | -0.25px  | App pane titles ("Notes", "Trash", "Settings")        |
| `{typography.body}`        | Google Sans Flex | 13px   | 400    | 1.45        | 0        | Default app text, note rows                           |
| `{typography.body-strong}` | Google Sans Flex | 13px   | 500    | 1.45        | 0        | Setting names, emphasised labels                      |
| `{typography.caption}`     | Google Sans Flex | 11.5px | 400    | 1.40        | 0        | Timestamps, counts, setting descriptions              |
| `{typography.label}`       | Google Sans Flex | 11.5px | 600    | 1.30        | 0        | Settings group labels ("General", "Backup")           |
| `{typography.button}`      | Google Sans Flex | 12.5px | 500    | 1.20        | 0        | App buttons and segmented options                     |
| `{typography.button-lg}`   | Google Sans Flex | 14px   | 500    | 1.20        | 0        | Landing page buttons                                  |
| `{typography.kbd}`         | Google Sans Flex | 11px   | 500    | 1.0         | 0        | Hotkey keys (Ctrl, Alt, N)                            |
| `{typography.note-body}`   | Parkinsans       | 14px   | 400    | 1.50        | 0        | All text inside a note (12, 14 or 16px from Settings) |
| `{typography.note-title}`  | Parkinsans       | 12px   | 500    | 1.20        | 0        | A note's title, centred in its header                 |
| `{typography.wordmark-sm}` | Boldonse         | 12px   | 400    | 1.0         | -0.12px  | Wordmark at the top of the app sidebar                |
| `{typography.wordmark-md}` | Boldonse         | 18px   | 400    | 1.0         | -0.18px  | Wordmark in the landing nav and footer                |

### Principles

- Use `font-variant-numeric: tabular-nums` wherever digits line up: counts, timestamps, sizes.
- Headings get `text-wrap: balance`.
- Weights stop at 600. Nothing in the system uses 700 or heavier, apart from Boldonse, which only has one weight.
- Group labels in Settings are sentence case, not uppercase.
- The wordmark appears once per window and once per landing page. It never sits in a sentence and is never restyled.

## Icons

**Every icon comes from MageIcons**, the `mage` set on Iconify (1,042 icons, outline style at a 1.5px stroke on a 24px grid, with `-fill` variants).

- **No Unicode symbols and no emoji**, anywhere in the app or on the landing page. That includes ×, ✓, ✕, →, ←, •, ·, ★, ⌘, ▶ and arrows of any kind. If you need a glyph, it is a MageIcon. Separators are spacing or a hairline, not a middle dot.
- **The one exception** is window chrome that Windows draws itself, such as the minimise, maximise and close buttons of a native title bar.
- **Implementation**: `unplugin-icons` with `@iconify-json/mage`, so icons compile into the bundle as Svelte components and nothing is fetched at runtime. Usage: `import PinIcon from '~icons/mage/pin'`.
- **Sizes**: 16px in the app (14px inside chips and the note header's compact states), 20px on landing feature cards. The stroke stays at the set's 1.5px; never scale an icon to change its weight.
- **Colour**: always `currentColor`, inheriting from text tokens. Icons beside text use the same colour as that text, or one step quieter (`{colors.ink-subtle}`).
- **Outline at rest, fill for "on"**: use the outline icon by default and its `-fill` twin only to show an active state, such as `pin-fill` for a note that stays on top.
- **Missing icon**: pick the nearest MageIcon that reads correctly. If nothing fits, stop and ask. Never draw a custom SVG or borrow from another set.

### Icon map

| Meaning                         | MageIcon                         |
| ------------------------------- | -------------------------------- |
| Notes (nav), text note          | `note-text`                      |
| Checklist note                  | `checklist-note`                 |
| Trash (nav), move to Trash      | `trash`                          |
| Empty Trash, delete forever     | `trash-2`                        |
| Restore from Trash              | `reload-reverse`                 |
| Settings                        | `settings`                       |
| Search                          | `search`                         |
| Visible / show, note opacity    | `eye`                            |
| Hidden / hide                   | `eye-off`                        |
| On top (active)                 | `pin-fill`                       |
| On top (inactive, note header)  | `pin`                            |
| On desktop                      | `stack`                          |
| New note                        | `plus`                           |
| Collapse / expand sidebar       | `layout-left`                    |
| Hide note, discard new keys     | `multiply`                       |
| More actions                    | `dots-horizontal`                |
| Add title, rename               | `edit`                           |
| Hide until…, a waiting note     | `alarm-clock`                    |
| Pick a date and time            | `calendar`                       |
| Back, in a menu's page          | `arrow-left`                     |
| Note colour                     | `color-swatch`                   |
| Hotkey, all shortcuts           | `keyboard`                       |
| Help (sidebar)                  | `question-mark-circle`           |
| New note shortcut (Settings)    | `file-plus`                      |
| Version and updates             | `information-circle`             |
| Update ready (sidebar rail)     | `refresh`                        |
| What's new                      | `stars-c`                        |
| Report a problem                | `message-info-round`             |
| Up / Down keys in `kbd`         | `arrow-up` / `arrow-down`        |
| Start with Windows              | `clock`                          |
| Keep notes on screen with Win+D | `laptop`                         |
| Theme                           | `sun` / `moon`                   |
| Export                          | `file-download`                  |
| Import / restore backup         | `file-upload`                    |
| Daily backup                    | `calendar-check`                 |
| Daily backup failed (sidebar)   | `exclamation-triangle`           |
| Checked                         | `check`                          |
| Disclosure                      | `chevron-down` / `chevron-right` |

## Layout

### Spacing

- Base unit 4px. Tokens: `{spacing.xxs}` 4, `{spacing.xs}` 8, `{spacing.sm}` 12, `{spacing.md}` 16, `{spacing.lg}` 24, `{spacing.xl}` 32, `{spacing.xxl}` 48 and `{spacing.section}` 96. Boxes, gaps and padding sit on the grid; font sizes don't (22px, 17px and 11.5px are type sizes, set for the text, not the layout).
- Lay out siblings with flex or grid and `gap`, not per-element margins.
- In the build, Tailwind's spacing unit is set to 4px (`--spacing: 4px` in layout.css), so `w-80` is 320px. It isn't the default `0.25rem`, because the app's 13px root would make that 3.25px.

### App windows

- **Dashboard**: a 208px sidebar on `{colors.canvas}` (wordmark, nav, then a 40px "New note" pinned to the bottom with its hotkey, and a help `icon-button` with `question-mark-circle` left of the hotkey that opens the shortcuts dialog), and a `content-card` filling the rest with a 12px gap to the window's top, right and bottom edges. The sidebar folds to a 56px icon rail; every button in the rail is square. Above the help row, in this order when they apply: a secondary button "Daily backup failed" with `exclamation-triangle` in `{colors.danger}`, which opens Settings at its row, and the waiting update. In the rail each is an `icon-button`.
- **Selection**: like a native app, interface text can't be selected. Only the note editor and text fields can.
- **Settings**: a view inside the Dashboard (the sidebar's Settings item, or Settings in the tray menu), in place of the content card and pane. A single scrolling column on `{colors.canvas}` with the `{typography.title}` "Settings" on top and `settings-group` cards 24px apart, each preceded by a `{typography.label}` group label. Max width 560px, centred. Groups: Appearance, New notes, Keyboard, General, Backup, About. A two-way choice is a `switch`, worded as what On does ("Keep new notes on top").
- **Welcome window**: 440 × 480, not resizable, with the native frame tinted like the Dashboard. A centred column: `{typography.display-md}` heading, the hotkey shown as `kbd` keys, the start-on-boot opt-in as a `switch` (off) labelled "Start with Windows" with the caption "Your notes come back after a restart", then two large buttons: "Open Dashboard" (secondary) and "Get started" (primary, focused), which focuses the sample note. Both close the window. The copy sends people to the Start menu, not the tray icon, which Windows 11 hides at first. Close is the only caption button. The sample note, a six-line checklist, opens at 260 × 360 of paper (taller than a new note, so all of it shows) 16px to its right (left if there's no room), level with its top.
- The Dashboard (Settings included) uses the **native Windows frame**: Windows draws the title bar, the caption buttons and the 8px window corners, and follows the app theme for light or dark. The title bar is tinted to `{colors.canvas}` with `{colors.ink}` text for the theme, so it blends into the window. Note windows are frameless (see below).

### Landing page

- Content max width 1200px with a 16px minimum side gutter (`max(16px, env(safe-area-inset-left))`).
- Sections are separated by `{spacing.section}` 96px, 64px on phones.
- The hero leads with the product: a `product-frame` showing the Dashboard beside a few real notes on a desktop backdrop.
- Feature cards go 3-up at desktop, 2-up below 1024px and 1-up below 768px.

## Elevation and depth

Depth is soft shadow plus a 1px top highlight. Values below are for light mode; dark mode uses the same recipes with the `colors-dark` tokens, where `{colors.highlight}` drops to 6% white and `{colors.shade}` gets darker.

| Level          | Recipe                                                                                                   | Used on                                             |
| -------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Sunken         | `inset 0 1px 2px {shade}`, 1px `{hairline}` border, `{surface-sunken}` fill                              | Text inputs, search, segmented tracks, switch track |
| Flat           | No shadow                                                                                                | Text on canvas, sidebar, note rows                  |
| Raised control | Raised gradient, 1px `{hairline-strong}` border, `inset 0 1px 0 {highlight}, 0 1px 2px {shade}`          | Secondary buttons, keys, selected segment           |
| Card           | `{surface}` fill, `0 0 0 1px {hairline}, 0 1px 3px {shade}, inset 0 1px 0 {highlight}`                   | Content card, settings groups, selected nav item    |
| Floating       | `0 0 0 1px {hairline}, 0 1px 2px {shade}, 0 12px 32px -8px rgba(17,17,19,0.14)`                          | Popovers, menus, dialogs, landing product frames    |
| Primary        | Marigold gradient, 1px `{accent-edge}` border, `inset 0 1px 0 rgba(255,255,255,0.45), 0 1px 2px {shade}` | Primary buttons                                     |
| Focus          | 2px `{focus-ring}` outline, 2px offset                                                                   | Every focusable element on keyboard focus           |

### Translucency (optional, careful)

The app's own windows are opaque. Chunk 7 tried Mica behind the Dashboard (`{colors.canvas}` at 72% light, 60% dark) and dropped it on 2026-11-28: it was barely visible, and a translucent Dashboard added nothing.

- The Dashboard, Settings, content card, settings groups, popovers and dialogs are **fully opaque**. Text never sits on a translucent surface.
- Notes are opaque by default. The one exception is the user's own choice in Settings: a note opacity slider (see Note windows).
- **Frosted blur on notes was tried and filed for later** (2026-11-28). Windows' acrylic can be clipped to a rounded note only when the window is exactly the paper and Windows rounds it, which leaves a faint border, and it turns solid whenever the note loses focus, which is most of the time. CSS `backdrop-filter` can't see the desktop. See docs/research/rounded-acrylic.md.
- On the landing page, the only translucency is a sticky nav with `backdrop-filter: blur(12px)` over `{colors.canvas}` at 85%.
- No other glass, frosted cards or blurred gradients.

## Shapes

| Token            | Value  | Use                                                            |
| ---------------- | ------ | -------------------------------------------------------------- |
| `{rounded.xs}`   | 4px    | Swatches in the note list, tiny chips                          |
| `{rounded.sm}`   | 6px    | Icon buttons, segmented options, note header buttons           |
| `{rounded.md}`   | 8px    | Buttons, inputs, nav items, segmented tracks, **note windows** |
| `{rounded.lg}`   | 12px   | Content card, settings groups, popovers, feature cards         |
| `{rounded.xl}`   | 14px   | Dialogs, landing hero card, product frames                     |
| `{rounded.pill}` | 9999px | Switch track and thumb only                                    |

Buttons are never pill-shaped. Nested corners shrink: a control inside a card uses a smaller radius than the card.

## Components

### Buttons

- **`button-primary`**: marigold gradient with dark text. One per view at most: "New note", "Download for Windows", the confirm button of a dialog. Hover lightens by moving the gradient one step lighter; pressed swaps the gradient direction and drops the outer shadow.
- **`button-secondary`**: the raised neutral button. Everything that isn't the main action: "Export", "Import", "Cancel".
- **`button-danger`**: a secondary button with `{colors.danger}` text and icon, for "Empty Trash" and "Delete forever". Always followed by a confirmation `dialog`.
- **`icon-button`**: 28px square, transparent, icon in `{colors.ink-subtle}`. On hover it takes the raised-control treatment. Every icon button has an `aria-label` and a tooltip.
- **Hover**: primary moves to flat `{colors.accent}`; secondary and danger move to the raised-hover gradient; an icon button takes the raised-control treatment and its icon goes to `{colors.ink}` (danger icons stay `{colors.danger}`).
- **Pressed**: every button reverses its gradient and swaps its shadow for the Sunken recipe, so it reads as pushed in.
- **Disabled**: no hover or press. Neutral buttons and icon buttons drop their text and icon to `{colors.ink-disabled}`; a disabled primary button keeps its look at 50% opacity.
- Height 32px in the app, 38px on the landing page (`{typography.button-lg}`, padding 0 16px).

### Inputs and choices

- **`text-input`** and search: sunken, 32px tall. The search field has the `search` icon on the left and its shortcut as `kbd` keys on the right. While it holds text, the keys give way to a 24px "Clear search" icon button (`multiply`), never the browser's own ×. The first Escape clears the search and goes no further.
- **`segmented`**: a sunken track with the selected option raised. Used for All / Visible / Hidden, System / Light / Dark, and the note text size. It's a radio group with one tab stop, the selected option. The arrow keys move and select, wrapping at the ends, and Home and End jump. Left and Right follow the reading direction.
- **`switch`**: 36 × 20px. Off is a sunken `{colors.ink-disabled}` track with a white thumb; on is the marigold gradient. Both states have a 1px edge of `{colors.ink-subtle}` at 10%. The off track passes 3:1 against the surface; a light switch that is on doesn't (see Contrast). The thumb is white in both themes and carries a small shadow. It slides in 150ms; with reduced motion the colour still fades but the thumb jumps. Contrast themes draw it in system colours (see Contrast). Used in Settings and in the welcome window.
- **`slider`**: a native range input. A 4px sunken pill track, filled with the marigold gradient up to a 16px white raised thumb, and the value as `{typography.caption}` ("72%") on its right. The input is a transparent 20px band around the track, so a click near the track counts. It saves when you let go, not on every step.
- **`hotkey-input`**: at rest, the current keys as `kbd` and a "Change" button. While recording, the keys you're holding show live as `kbd` ("Press the new keys" in `{colors.ink-muted}` before the first), then a secondary "Confirm" (enabled once the keys make a hotkey; Enter works too) and a danger `icon-button` with `multiply` that throws them away (Escape too). A hotkey needs two of Ctrl, Alt and Shift plus one key; the row's caption says why when it can't be used. When the keys also type a character with AltGr on one of your keyboard layouts (Ctrl+Alt+N is ñ on US-International), the caption warns in `{colors.danger}`. The first-run default is Ctrl+Alt+N, or on such a keyboard Ctrl+Alt+Shift+N, then Alt+Shift+N.
- **`kbd`**: a raised key 20px tall (at least 20px wide), `{rounded.xs}` corners, 4px side padding and a 2px bottom border, one element per key (Ctrl, Alt, N), 4px apart. Never "Ctrl+Alt+N" as plain text where it can be keys.

### Navigation

- **`nav-item`**: 36px tall, icon plus label plus an optional count on the right in `{typography.caption}`.
- **`nav-item-selected`**: lifts onto `{colors.surface}` with the card shadow. No accent colour, no indicator bar.

### Dashboard

- **`content-card`**: the white card that holds the current view. A 64px header row, 20px in from the card's sides, with the `{typography.title}` pane title and, on the right, search and the view's segmented filter. The title never truncates; search gives way first, from 224px down to 128px. In a card under 520px wide it folds to its icon (a square the height of the field), and opens while focused or while it holds a search.
- **`note-row`**: 52px. Columns: 12px colour swatch (`{rounded.xs}`), kind icon (`note-text` or `checklist-note`), the note's name (ellipsis): its title, or its first line if it has none, time, then the show/hide, layer and Trash icon buttons. Rows are divided by hairlines. Hover fills the row with `{colors.fill}` at 60%; the selected row (its note open in the pane) takes the full `{colors.fill}` and a 2px `{colors.accent}` bar on its start edge, so a hovered row never looks like a second selection. The time reads "Just now", "5 min ago", today's time, "Yesterday" or a date, in the system's formats, with "Edited …" or "Deleted …" in full as its tooltip.
- **Your order** (L-02): the last of "Sort by" (Last edited, Created, A–Z, Your order), in the list's Sort and filter menu. Only there do rows move:
  - **Grip**: on hover, a six-dot grip in the row's 20px start padding, so the name keeps its width. 12px, `{colors.ink-subtle}`, the `grab` cursor, "Drag to reorder" as its tooltip. Two columns of Mage's `dots`, since Mage has no grip. Mouse only, like the note's resize grip: hidden from screen readers and not a tab stop.
  - **Dragging**: the row lifts once the press moves 4px. It follows the pointer on `{colors.surface}` with the floating shadow, above the other rows, which slide aside to show the gap. Near the list's top or bottom edge (32px) the list scrolls. Letting go drops it in the gap; Escape puts it back.
  - With a filter or search on, a moved note goes between the two rows it was dropped between, and notes the filter hides keep their places.
- **Keys in the list** (L-01): on a row, Up and Down go to the row above or below, Home and End to the first and last. Focus moves, not the selection; Enter or Space opens the pane. In Your order, Alt+Up and Alt+Down move the note, the keys that move a line in a note, and a screen reader hears "Moved to 3 of 12". In another sort they say "Sort by Your order to move notes." and move nothing.
- **Swatches** use the note's `paper` colour for the current theme (the dark paper in dark mode), so the swatch matches the note itself. A 1px ring in `swatch-ring-<colour>` keeps it visible on the surface: the Tailwind 400 shade of its hue in light (#fbbf24, #4ade80, #38bdf8, #f472b6, #a78bfa, #fb923c), its light paper in dark.
- **Hidden notes** stay in the list with the `eye-off` icon. The title drops to `{colors.ink-muted}` and the swatch to 45% opacity. Not an opacity on the title: that fell under 4.5:1, and took "Empty note" in `{colors.ink-subtle}` under 2:1.
- **Waiting notes** (R-09): a hidden note with a "Hide until…" time shows `alarm-clock` at 14px in `{colors.ink-subtle}` after its name, with "Back tomorrow at 09:00" (or "Back at 18:00", "Back Mon at 09:00", "Back 14 Dec at 09:00") as its tooltip, and a screen reader hears it with the row's time. Showing the note, by its eye or the tray's "Show all notes", cancels the wait and the clock goes.
- **Layer button**: an `icon-button` that shows where the note is: `pin-fill` in `{colors.accent-ink}` for on top, `stack` for on the desktop. Its label and tooltip say what a click does: "Put on the desktop" or "Keep on top". It replaced the "On top" / "On desktop" chip in 1.1.
- **`note-editor-pane`**: clicking a `note-row` selects it (`{colors.fill}` stays on the row) and opens the note in a 320px pane on the right of the `content-card`, 12px from it. At the 720px minimum the list keeps about 300px. The pane is a paper surface like a note window: the note's paper colour, note ink, the same 8px corners and edge and the same editor (text or checklist), but no drag region, pin or hide. Its header row holds the kind toggle and the colour button on the left, the title in the middle as on the note (renamed the same way), and on the right "Bring to front", the "More actions" menu and a close button (`multiply`). In the Trash the title shows but can't be renamed. With no row selected the pane is gone and the list takes the full width. Trash rows open read-only.
- **Trash view**: the same rows; the actions are "Restore" (`reload-reverse`) and "Delete forever" (`trash-2`, danger). "Empty Trash" is a `button-danger` in the card header.
- **Empty states**: one `{typography.body}` sentence in `{colors.ink-muted}` saying what will appear and how to add it ("Press Ctrl Alt N to make your first note"), with the keys as `kbd`. No illustrations.
- **Loading**: never show an empty state before the first load is in, or Notes before a view the tray asked for. Nothing for the first 150ms, then three skeleton rows (a swatch and a bar in `{colors.fill}`, no shimmer) until the notes arrive. The window paints `{colors.canvas}` before the page loads, so dark mode never flashes white.

### Settings

- **`settings-group`**: a card holding rows divided by hairlines. In order: Appearance, New notes, Keyboard (the new-note shortcut, and All shortcuts, which opens the shortcuts dialog), General, Backup, About (version and updates, Website, What's new, Report a problem with Log folder and Report…, and the GPL-3.0 licence as a caption).
- **`settings-row`**: at least 56px tall with 16px padding. 20px icon, the setting name in `{typography.body-strong}` with an optional one-line description in `{typography.caption}` and `{colors.ink-subtle}`, and the control on the right. Under the description, an optional result line: `{typography.caption}` in `{colors.ink-muted}` with an underlined `{colors.accent-ink}` link (a result like "Exported 12 notes", followed by a "Show folder" link), or in `{colors.danger}` for an error.
- **Daily backup** (a `settings-row` in Backup): off, its only button is "Choose folder…". On, the folder and "Last backup 2 Dec 2026, 09:05" (or "No backup yet") with a "Show folder" link sit under the description, and the buttons are "Turn off" and "Change…". After a failure, what went wrong and "Trying again every hour." follow in `{colors.danger}` until a backup works.

### Popovers, menus and dialogs

- **`popover`**: floating level, 6px inner padding, menu items 32px tall with `{rounded.sm}` hover fills. It never runs past the window: in a note shorter than its menu, the menu stops 8px from the bottom (the paper's edge) and scrolls, with the app scrollbar.
- **Hide until…** (R-09): in "More actions" (the note's and the Dashboard pane's), after Duplicate and before Move to Trash. It turns the menu into a page of its own: a back row ("Hide until", `arrow-left`, in `{typography.label}` and `{colors.ink-muted}`), a hairline, then In 1 hour, This evening (6 pm; "Tomorrow evening" from 5 pm on), Tomorrow morning (9 am) and Next week (Monday 9 am), each with its time on the right in `{typography.caption}` and `{colors.ink-subtle}` ("18:00" today, "Mon 09:00" another day). Last, "Pick a date and time…" (`calendar`) swaps itself for a "Date and time" field (the system's own, starting at the next 9 am, nothing before now) and a primary "Hide" button, disabled for a time already past. Picking a time closes the menu and hides the note. Focus moves to each new page; closing the menu takes it back to its first page.
- **`toast`**: floating level, `{rounded.lg}`, 44px tall, at the bottom centre of the `content-card`, 16px up. One `{typography.body}` sentence and one secondary button (the sentence "Moved to Trash" and an Undo button). It stays 3s, waits while the pointer or focus is on it, and Ctrl+Z (outside a text field) presses its button. A polite live region that is always on the page announces it. Motion as popovers: 160ms fade plus 4px rise in, 100ms fade out; fade only under reduced motion. One at a time: a new one replaces the last.
- **Shortcuts dialog**: a 480px `dialog` listing every shortcut by place (Anywhere, In a note, In a checklist, Dashboard), keys as `kbd`, one Done button. Ctrl+/ in the Dashboard opens it.
- **Scrollbars, the rule**: nothing that scrolls shows Windows' default scrollbar. On the app's surfaces (the Dashboard, Settings, dialogs, menus and popovers, a note's More actions included) it's `scrollbar-app`, with a menu's thumb quieter at rest (25% instead of 45%, through `--scrollbar-rest`) so it nearly blends in; on a note's paper, `scrollbar-note`. Put the utility on the same element as its `overflow-auto` (or `overflow-y-auto`) class, and set overflow with the class, not in CSS. Never set `scrollbar-width` or `scrollbar-color`: Chromium then drops the custom scrollbar for the default one. `src/lib/scrollbars.test.ts` checks all three.
- **App scrollbar** (`scrollbar-app`): the app's own scrollers (Settings, the note list, the dialogs, menus). A 4px thumb in `{colors.ink-subtle}` at 45% inside a 12px hit area, at least 40px long, visible at rest, full `ink-subtle` on hover or drag (it brightens; it doesn't widen). No arrows, no track. CanvasText in forced colours.
- **`dialog`**: floating level on a `{colors.scrim}` overlay. `{typography.headline}` title, one or two sentences, buttons right-aligned with the confirm action last: `button-danger` when it can't be undone, `button-primary` otherwise (Restore).

### Landing page

- **`landing-nav`**: wordmark left (`{typography.wordmark-md}`), a few links in `{colors.ink-muted}`, "Download for Windows" as `button-primary` on the right.
- **`landing-hero`**: `{typography.display-xl}` Parkinsans headline, `{typography.subhead}` lead, primary and secondary buttons, then the product.
- **`product-frame`**: real screenshots or live renders of the app, at `{rounded.xl}` with the floating shadow, on `{colors.backdrop}`. Never mock up a fake UI that the app doesn't have.
- **`feature-card`**: card level, a 20px MageIcon, a `{typography.headline}` title and one or two sentences.
- **`footer`**: wordmark, a short link grid in `{colors.ink-subtle}`, the licence and repo link.

## Note windows

Notes are the product. They share the foundations above (icons, focus ring, motion, theme setting) and add their own paper, type and chrome.

### Paper colours

Six colours, in `note-colors`. Each has a light `paper` and a deep `paper-dark`.

| Colour           | Light paper | Dark paper |
| ---------------- | ----------- | ---------- |
| Yellow (default) | #fde68a     | #4b3b10    |
| Mint             | #bbf7d0     | #14462e    |
| Sky              | #bae6fd     | #10425d    |
| Pink             | #fbcfe8     | #59273f    |
| Lilac            | #ddd6fe     | #3c3160    |
| Peach            | #fed7aa     | #5f2c1a    |

- Notes follow the app's theme setting. Light theme uses `paper` with `{note-colors.note-ink}` (#2a2516); dark theme uses `paper-dark` with `{note-colors.note-ink-dark}` (#f1ece0). Every pair is at least 9:1 (dark yellow is the lowest, 9.2:1; it was lifted from an olive #3a3218 on 2026-11-28). The other dark papers were lifted on 2026-11-29 so they stay apart from each other: the closest pair is now ΔE 6.0 (OKLab × 100), the mean 10.9.
- Note colours are separate from the interface accent. Never use marigold `{colors.accent}` as a note colour, and never use a note colour in the chrome.
- Secondary text inside a note (ticked items, a parent task's count, "N completed") is note ink at 72% opacity, not a grey token. The placeholder and "Add a task" are at 70%. Both pass 4.5:1 on every paper (see Contrast).

### The window

- Frameless and transparent; the note itself is a CSS shape with `{rounded.md}` 8px corners, matching Windows 11.
- Edge and depth: `0 0 0 1px rgba(0,0,0,0.08)` so a note holds its shape on any wallpaper, an inner top highlight of `inset 0 1px 0 rgba(255,255,255,0.5)` (6% white on dark paper), and a tight shadow `0 2px 4px rgba(0,0,0,0.10), 0 8px 16px -8px rgba(0,0,0,0.25)` kept inside a small transparent margin.
- Opaque by default. Settings can fade every note (whole note: paper, text and buttons) down to 30%, in steps of 5%. A faded note turns fully solid while the pointer is over it or it has focus. (Frosted blur is filed for later; see Translucency.)
- Never tilted. The rotated notes on the landing page are illustration only.
- **Resize grip** (D-30): a 16px square in the paper's bottom-right corner with `arrow-down-right` at 12px in note ink at 40%, and the `nwse-resize` cursor. A press there starts the window's own resize, so it works like the frame's edge and stops at the same minimum size. It fades in and out with the header buttons, so a note at rest stays clean, and it sits above the text and the scrollbar's end. Mouse only, like the window border: hidden from screen readers and not a tab stop.
- **Snapping** (R-11): while you drag a note, its paper snaps once an edge comes within 10px of a place it can go: beside another note with 8px between the papers, lined up with another note's edge (lefts, rights, tops or bottoms), or 8px in from the screen's edge (never under the taskbar). Each axis snaps on its own, and only to notes near on the other axis. Papers line up, not windows, so the transparent margin and shadow don't count. Hold Alt while dragging to move it freely. Only moving snaps, not resizing, and only to notes and the screen.
- **Tidy notes** (R-11), in the tray after "Hide all notes": on each screen, the shown notes (both layers) stack down the right side in columns, papers 8px apart and 8px in from the edges, each column 8px left of the widest paper before it. They keep their sizes and the order they sat in: rightmost column first, each top to bottom. If the columns reach the left edge, the rest start over 24px down and in, on top. Where each lands becomes its home. Hidden notes don't move. No undo.

### Header

- **`note-header`**: 20px, also the drag region: a press anywhere but its buttons drags the window once the pointer moves 4px (Windows' own drag distance). Not on the press itself, which would start Windows' move loop and swallow a double-click. A black wash over the paper, a touch darker than the note (`{note-colors.note-header}`, 8%; `note-header-dark`, 20%), marks it as the header even while its buttons are hidden. The kind toggle (`note-text` / `checklist-note`) sits on the left; on the right are the layer pin, the `dots-horizontal` "More actions" menu and "Hide note" (`multiply`). The note's colour is in the menu, not on the header (the owner's call, 2A chunk 7). 2px padding at both ends.
- **Title** (O-01): optional, centred in the header between the two button groups, in `{typography.note-title}` and note ink. It always shows, even while the buttons are faded out, and truncates with an ellipsis (the full title is its tooltip). A note with no title shows nothing there. Double-click the header (the title, or anywhere but a button) to add or rename it; "Add title" or "Rename" (`edit`) is the first item in "More actions", the way in from the keyboard. Editing swaps the title for a 16px text field on a 4px chip of 8% note ink with a 1px inset edge of 25% note ink, its text selected. No marigold focus ring here: on the paper it shouted (the owner's call); the edge and the caret show where you are. Enter or a click away saves, Escape cancels, at most 60 characters, and saving it empty removes the title. Enter and Escape put the caret back at the start of the note. The title also names the window, "{title} - Stucky Notes" (the first line when there's no title), so Alt+Tab and Narrator say which note it is (D-44).
- **Layer pin**: `pin` outline when the note is on the desktop, `pin-fill` when it stays on top. Its label and tooltip say what a click does, as on the Dashboard: "Keep on top" or "Put on the desktop". On a note, the active pin uses note ink, not marigold, so the paper colour isn't fighting the accent.
- **`note-header-button`**: 20px square, 14px icon, note ink at 65% opacity at rest; on hover 100%, on a chip of 8% note ink (12% pressed). Buttons sit 4px apart, so their centres are 24px apart, which meets WCAG 2.5.8 by spacing.
- **Move to Trash** closes the window at once. The Trash is the undo: the note can be restored from the Dashboard.
- **A note's time came** (R-09): a note hidden with "Hide until…" comes back at its time, or at the next launch if the app wasn't running. It opens where it was and in front of other windows, without taking focus, so typing elsewhere carries on. No notification and no sound. A desktop note settles back to the desktop on the next click anywhere else; a note on top stays on top. Moving it to the Trash or showing it early cancels the wait.
- The header's buttons fade in when the pointer is over the note or the note has focus, and fade out otherwise. The drag region always works.
- Delete lives in the `dots-horizontal` menu or the Dashboard, never as a one-click header button. Hide (`multiply`) is safe because hidden notes stay in the Dashboard.

### Body

- All text is `{typography.note-body}`, Parkinsans 14px/1.5, in note ink. Settings sets the size for every note at once: Small 12px, Medium 14px (the default), Large 16px. Padding 8px 14px 14px under the header.
- **Text notes**: plain paragraphs. No headings, bold or font-size controls.
- **Checklist notes**: each **`checklist-item`** is a 16px checkbox plus text, 8px apart. The box is a 1.5px note-ink outline with `{rounded.xs}` corners; checked fills with note ink and shows `check` in the paper colour. Checked text drops to 72% opacity with a line-through.
- **Placeholder**: "Write something" or "Add a task" in an empty note's only row, at 70%, and only while that row has the caret. At 70% it's close to real text, so it never shows in a note you aren't typing in.
- **Sub-tasks**: one level only, indented 24px.
- **For screen readers** (D-44): the rows are a list named "Tasks" or "Lines", and each row's text box says where it is, "Task 2 of 5", counting only the rows that show.
- **Links**: note ink, 1px underline at 2px offset; the underline thickens on hover. No blue. A plain click edits; **Ctrl+click opens** the link, and hovering one shows the tooltip "Ctrl+click to open".
- **Keys**: Enter splits the row, Tab and Shift+Tab indent and outdent, Backspace at the start of a row outdents it or joins it to the row above, and **Ctrl+X with nothing selected cuts the whole line**.
- **Scrollbar** (`scrollbar-note`; see the scrollbar rule): 6px wide with a 4px rounded thumb in note ink at 30%, turning 50% on hover or drag. No arrows, no track.
- **Overflow fade**: while the body has more below, its bottom 16px fades out (`scroll-fade` in layout.css, a scroll timeline, no script). It goes in the last 32px of scrolling and isn't there when the note fits.
- Focus inside a note uses the same 2px `{colors.focus-ring}` outline as the app. On a `note-header-button` it sits inside the button (a -2px offset), since the paper's edge would cut off a ring outside it (D-47).

### Customisation

- **Colour picker**: six 20px swatches in one row. In a note it opens the "More actions" menu, under a `{typography.label}` "Colour" and above a hairline; picking one closes the menu. In the Dashboard pane it's a `popover` from the pane's own colour button. The swatches are `{rounded.sm}`, each ringed in its `swatch-ring-<colour>` (see the note list), the current one ringed in note ink at 1.5px with a `check` on top. Each swatch has its colour name as its label.
- **Layer mode**: the header pin toggles it; the default for new notes is set in Settings, with the default colour.
- **Kind**: the header toggle switches between Text and Checklist.
- **Text size**: one setting for all notes (see Body). Ctrl+= and Ctrl+- step through Small, Medium and Large, and Ctrl+0 goes back to Medium, in any note and in the Dashboard.
- Any further note customisation is added to this section before it is built.

## Motion

- Hover and press: 120ms ease-out on colour, background and shadow.
- Popovers and menus: 160ms, fade plus 4px rise in, 100ms fade out.
- Note header buttons: 150ms fade.
- Rows making room for a dragged row: 160ms ease-out.
- Switch thumb: 150ms ease-out.
- Nothing bounces, and nothing animates on page load in the app.
- Under `prefers-reduced-motion: reduce`, keep the colour changes and drop the movement.

## Do's and Don'ts

### Do

- Put working content on a `{colors.surface}` card and navigation on `{colors.canvas}`.
- Give every raised thing its 1px top highlight.
- Keep marigold scarce: the primary action, the on-top pin in lists, a switch that is on, and focus.
- Use `{colors.accent-ink}` wherever the accent has to be readable as text or a line on a light background.
- Check both themes for every screen.
- Use Google Sans Flex for all interface text and Parkinsans only for the headings and notes listed above.

### Don't

- Don't use emoji or Unicode symbols as icons, bullets, separators or decoration.
- Don't use icons from any set other than MageIcons, and don't draw custom ones.
- Don't put white text on marigold.
- Don't add a second accent colour or use a note colour in the chrome.
- Don't use Parkinsans in the Dashboard, Settings, menus or buttons.
- Don't use Boldonse for anything except the wordmark.
- Don't pill-round buttons.
- Don't use translucency anywhere except the window base described above.
- Don't use pure #000000 or #ffffff as a dark-mode surface or text colour.
- Don't use gradients as decoration. The only gradients are the subtle ones on controls and the primary button.

## Responsive behaviour

The app windows are desktop-only but resizable:

- The Dashboard opens at 1040 × 640, minimum 720 × 480. Below 860px wide (1180px with the pane open), the time column hides. With the pane open below 1040px, the sidebar folds to its rail and comes back when the pane closes.
- Settings lives in the Dashboard, so it shares its 720px minimum; a row's control wraps below its text when the row runs out of room.
- Notes have a minimum size of 200 × 160.

The landing page:

| Width    | Changes                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| ≥ 1200px | Full layout                                                                                                         |
| < 1024px | Feature cards 2-up                                                                                                  |
| < 768px  | Nav links collapse into a menu; feature cards 1-up; `display-xl` scales to about 40px, `display-lg` to `display-md` |
| < 480px  | Single column, hero product frame scrolls horizontally inside its own container                                     |

Tap targets on the landing page are at least 40px tall.

## Iteration guide

1. Theme switching: the Settings theme choice sets `data-theme="light"` or `data-theme="dark"` on `<html>`; "System" removes it and lets `prefers-color-scheme` decide. Define every `colors` token on `:root`, and the `colors-dark` values under both `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }` and `:root[data-theme="dark"]`.
2. Map the tokens into Tailwind v4's `@theme` in `src/routes/layout.css` (for example `--color-canvas: var(--canvas);`, `--font-ui: "Google Sans Flex", …`, `--radius-md: 8px`), so components use classes like `bg-canvas` and `rounded-md` instead of raw values.
3. Build one component at a time and name it by its `components:` key.
4. Before adding a surface, decide which elevation level it lives on.
5. New variants get their own entry under `components:`.
6. Add any new icon to the icon map above.

## Known gaps

- Form validation and error states for inputs aren't designed yet. Start from `{colors.danger}` text under the field and a danger-coloured border.
- Inline notifications other than the toast aren't designed yet.
