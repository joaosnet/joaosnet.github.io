# Design system

How this portfolio should look and behave. Read it before touching `templates/` or `assets/css/portfolio.css`.

- Values live in `:root` at the top of `assets/css/portfolio.css`, mirrored in `specs/brand/tokens.json`. The tables below repeat them; `tests/test_design_system.py` fails when the three disagree. Change all three together.
- Owner's rules (`.github/agent-brief.md`) win over this file.
- Edit sources and run `build_site.py`. Never edit generated HTML.

## Purpose and audiences

1. **Recruiters and hiring managers** (remote job). In one screen: who I am, what I do, that I am available, how to talk to me and my CV. Proof starts on that screen on a desktop at least 900px tall, and right after it on a phone.
2. **Freelance clients.** One short visible path to `/services/`. It never competes with the recruiter's actions on the first screen, and prices stay off the home page.
3. **Engineers who check.** Case pages with decisions, limits and links to code.

## Principles

1. **Proof before decoration.** A real project image and its published result come before the portrait on a phone.
2. **One filled button per group.** If two things look primary, neither is.
3. **A line before a box.** Group with space and hairlines. Use a bordered surface only for something clickable or compared as a unit.
4. **Mono is for data.** Labels, numbers and status are mono; sentences are never mono.
5. **The accent means something.** Cyan marks action, position or a result, not mood.
6. **Quiet at rest.** Movement answers the visitor or explains a system; the page is complete without it.

## Colour

Accents derive from `--theme-hue` (default 192), which the visitor can change. Write accents only through the tokens, never as a fixed colour.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#080b10` | `#f7f9fc` | Page |
| `--surface` | `#10151d` | `#fff` | Cards, tables, header panels |
| `--surface-2` | `#141c27` | `#eaf0f6` | Hover, image wells |
| `--text` | `#f2f5fa` | `#172033` | Titles, key sentences |
| `--muted` | `#a2afc1` | `#506078` | Body text, all small mono |
| `--subtle` | `#798ba3` | `#53657e` | Placeholders, footer, notes in sans |
| `--line` | `#233041` | `#d3deeb` | Hairlines; decorative, not the only sign of a control |
| `--on-accent` | `#07131b` | `#fff` | Text on a filled accent |
| `--cyan` | `hsl(hue 85% 71%)` | `hsl(hue 90% 23%)` | Action, focus, result, section number |
| `--violet` | `hsl(hue+68 85% 81%)` | `hsl(hue+68 47% 30%)` | Second voice: gradient end, diagrams |
| `--mint` | `hsl(hue-37 65% 72%)` | `hsl(hue-37 70% 26%)` | Availability and project status |

Accent lightness is chosen so text keeps at least 4.5:1 on all three backgrounds at **every** hue. The test checks all 360, so do not raise light-theme or lower dark-theme lightness by eye.

The cyan-to-violet gradient appears on one phrase of the home title and in thin progress lines. Nowhere else.

## Type

Outfit (`--font-sans`) for reading, JetBrains Mono (`--font-mono`) for data. Both self-hosted. Loading rules are in `specs/brand/typography.md`.

| Token | Size | Use |
| --- | --- | --- |
| `--step--2` | `0.64rem` | Reserved for drawings. Never for text |
| `--step--1` | `0.8rem` | Labels, captions, tags, notes |
| `--step-0` | `1rem` | Body, buttons |
| `--step-1` | `1.25rem` | `h3`, case lead |
| `--step-2` | `1.563rem` | Card titles, case row titles, rates |
| `--step-3` | `1.953rem` | Result figures |
| `--step-4` | `2.441rem` | `h2` inside a page |
| `--step-5` | `3.052rem` | Title of a text page such as privacy |

- `h1` and section `h2` use fluid `clamp()`: home title `clamp(2.6rem, 3.9vw, 3.6rem)`, section title `clamp(2.15rem, 3.35vw, 3.45rem)`.
- Body line height 1.65, titles 1.08 to 1.3. Text measure 58 to 68ch.
- Nothing that must be read goes below `--step--1`. Kept exceptions: the status bar and metrics notice (11 to 12px, deliberately thin) and labels inside drawings.
- Uppercase only in `.eyebrow` style labels, tracking 0.08em.

## Spacing and shape

| Token | Value | Use |
| --- | --- | --- |
| `--space-1` | `4px` | Label to value |
| `--space-2` | `8px` | Inside a control |
| `--space-3` | `12px` | Between buttons |
| `--space-4` | `16px` | Between cards |
| `--space-6` | `24px` | Card padding, title to text |
| `--space-8` | `32px` | Between groups |
| `--space-12` | `48px` | Section head to content |
| `--space-16` | `64px` | Column gutter |
| `--section-y` | `clamp(52px, 5.6vw, 80px)` | Top and bottom of a section |
| `--radius-1` | `4px` | Tags |
| `--radius-2` | `8px` | Buttons, inputs, small labels |
| `--radius-3` | `12px` | Cards, tables, images |
| `--target` | `44px` | Smallest touch target |

The container is 1200px. Round shapes are for icon-only controls and the portrait. Shadows belong to floating or framed media, not to cards.

## Components

| Component | Rest | Hover / focus / other states |
| --- | --- | --- |
| `.button` | 48px high, `--radius-2`, 1px border, transparent | Border goes cyan, lifts 2px; pressed returns; disabled 60% opacity |
| `.button.primary` | Filled cyan, `--on-accent` text, weight 600 | Fill moves 12% toward `--text`. One per group |
| `.hero-paths a` | Text with a 2px `--line` underline, 44px line | Text and underline go cyan |
| `.section-heading` | Hairline on top; number and name left, `fig.` note right; then `h2` and intro | Static |
| `.proof-strip` | Three links: real image, name, first published result | Border cyan, `--surface-2` fill. Row on desktop, image on top below 1150px, list on a phone |
| `.project-card` | 16:9 poster, mono category, `h3`, tags, links | Border toward cyan, lifts 5px; pointer glow on fine pointers only |
| `.outcomes-grid` | A `dl` between two cyan lines, figures at `--step-3` | Static; stacked below 800px |
| `.case-row` | Number and question left, answer right, hairline below | Static; one column below 800px |
| `.pricing-grid` | One bordered table with three columns, not three cards | Buttons outlined; the filled one is the call at the top |
| Fields | `--surface`, 1px `--line`, `--radius-2`, visible label | Cyan border on focus plus the global ring; errors in text |

Focus is always a 3px cyan ring, 5px away. Do not remove or restyle it per component.

**Page order**

- Home: availability, title, intro, contact and CV, quieter paths, proof strip, then projects (01) before services (02).
- Case: name and summary beside the image, results, then problem, context, decisions, limits, evidence, and one invitation to talk.
- Services: title beside the 15-minute call, the rates table, steps, proof strip.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--dur-1` | `160ms` | Hover, press |
| `--dur-2` | `320ms` | Open, close |
| `--dur-3` | `640ms` | Reveal on scroll |
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Anything entering |

- Animate `transform` and `opacity`. All durations become 0 under `prefers-reduced-motion`.
- Pointer effects: fine pointers only, off with reduced motion, and off with the switch in the appearance panel.
- Posters load first. A heavy animation loads only when the visitor presses its play button, on every device. Scrolling, hovering and keyboard focus never load it. A project card answers the pointer with a light CSS movement and keeps its poster; animations play in the featured stream and on project pages.
- Nothing covers the page on opening. Entry questions stay optional in a corner.

## Mobile

Check 360, 390, 768 and 1440px. Breakpoints: 1150, 800, 540.

- Below 540px: evidence before the portrait, contact and CV side by side, one column for the rest.
- No horizontal scroll, no clipped or truncated text. A label that does not fit gets shorter or wraps.
- Do not hide content to save height; reorder or tighten it.

## Accessibility

- WCAG 2.2 AA in both themes: 4.5:1 for text, 3:1 for large text and focus.
- Touch targets of `--target`. A smaller drawing, such as the 36px header circles, extends its hit area with `::before`. Known exception: on a phone the language links are 44px high but only 28px wide, so the name is never cut.
- One `h1`, headings in order, real lists and `dl` for results. Meaning never depends on colour alone.
- Everything essential works without JavaScript. Controls that need it start `hidden`.
- No inline styles or handlers: the CSP blocks them.

## Voice

First person, short, concrete. Portuguese, English and Spanish say the same thing, and new text ships in all three.

- Facts come from the site or the CVs, with their limits stated. Graduation is expected in 2027.
- Buttons say what happens: "Baixar currículo", not "Saiba mais".
- No superlatives, no invented metrics, no urgency, no exclamation marks.

## Do and don't

| Do | Don't |
| --- | --- |
| Use a step, space and radius token | Add 13px, 7px or a new radius |
| Show the real screen, uncropped on its case page | Show a generic illustration beside a project name |
| Reuse an existing `data-track` id | Create an id: the collector rejects the whole batch |
| Put a new section between hairlines | Wrap every block in a card |
| Keep caption, label and image about one project | Mix projects in one figure |

## Evidence and hypotheses

What is known, as of 25 December 2026, from aggregated counts only:

- About 1 December, 30 days: 94 events (38 page views, 54 clicks, 2 changes). Possibly skewed, including by my own testing.
- 7 December: 11 events, all page views, no clicks.
- Measured on a 390px phone on 7 December: projects began at 3806px and the first project image at 4301px.

This sample is too small to show what visitors prefer. Do not quote it as proof or turn it into a conversion rate. It supports a question: are the main actions and the proof easy enough to find?

| Hypothesis | Change made | Signal to watch (existing ids) |
| --- | --- | --- |
| Recruiters act sooner with two clear actions | Filled contact, outlined CV | `hero-contact`, `cv-download` |
| Proof on the first screens leads to case pages | Proof strip under the hero actions | Page views of `/projects/*` |
| Clients need a path, not a pitch | One line to `/services/`, call beside the title | `contact-schedule` on `/services/` |

Next: exclude my own visits, count per element by language and device width, wait for a few hundred outside visits, and change one thing at a time. If a signal does not move, revert or rethink the change instead of adding to it.
