# Presentation handouts

One two-page A4 handout per presenter, splitting the project into three tracks
that each stand on their own and hand off cleanly.

| Track | Person | Handout | Owns |
|---|---|---|---|
| 01 | Person 1 | `person-1.pdf` | Visitor experience, design system, QR → passport, accessibility |
| 02 | Person 2 | `person-2.pdf` | 3D model viewer, AR, reconstruction states, 360° rooms |
| 03 | Person 3 | `person-3.pdf` | Schema, auth, reset mail, Studio, deploy, tests |

Each handout has the same shape: what you own, five things to say, a timed
four-minute demo, likely questions, a pre-flight checklist, fallbacks if the
demo breaks, numbers worth quoting, and the handoff line to the next person.

## Regenerating

The PDFs are built from the HTML beside them, so edit content in the `.html`
and re-render rather than touching the PDF:

```bash
npm run print:handouts
```

That opens each `person-*.html` in Chromium at A4 and writes the matching PDF
(next to the source). Set `PLAYWRIGHT_CHANNEL=chrome` if the bundled browser is
not installed:

```bash
$env:PLAYWRIGHT_CHANNEL="chrome"; npm run print:handouts   # PowerShell
```

Layout lives in `handout.css` and is deliberately two `<div class="page">`
blocks per document, so a table never splits across a page break. If you add
content to page 1, re-check that it still fits: the page block must stay at
1123 px (297 mm at 96 dpi) or the PDF gains a blank third page.

## Shared run of show

| Time | Who |
|---|---|
| 0:00–1:30 | All — problem, pitch, architecture |
| 1:30–5:00 | Person 1 |
| 5:00–9:00 | Person 2 |
| 9:00–13:00 | Person 3 |
| 13:00–15:00 | All — numbers, trade-offs, Q&A |
