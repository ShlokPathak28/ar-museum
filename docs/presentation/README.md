# Presentation handouts

One A4 page per presenter. Every page answers the same two questions: **which
screens do I show, and which files should I know.**

| Track | Person | Handout |
|---|---|---|
| Visitor experience & accessibility | Person 1 | `person-1.pdf` |
| 3D, AR & 360° rooms | Person 2 | `person-2.pdf` |
| Data, auth, Studio & deployment | Person 3 | `person-3.pdf` |

Each page is the screens in demo order (with what to click and what to say) and
the files that back them up (path plus one line on what it does), then the line
that hands over to the next person.

## Regenerating

The PDFs are built from the HTML beside them. Edit the `.html`, then:

```bash
npm run print:handouts
```

On Windows, if the bundled Playwright browser is not installed:

```powershell
$env:PLAYWRIGHT_CHANNEL="chrome"; npm run print:handouts
```

Layout is `handout.css`. Each document must stay within 1123 px (297 mm at
96 dpi) or the PDF gains a second page — the render script prints the page
count, so it is easy to check.
