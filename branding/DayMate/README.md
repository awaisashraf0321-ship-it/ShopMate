# DayMate — logo files

The mark is a calendar page with a tick, meaning "your day, your money, your plans — sorted."
The wordmark is Plus Jakarta Sans ExtraBold, already converted to outlines in the SVGs, so no font is needed to open them.

## Files

| Folder | File | Use |
|---|---|---|
| ios/ | daymate-ios-1024.png (+ .svg) | App Store / iPhone icon. 1024×1024, square corners, no transparency. |
| android/ | ic_launcher_background.png / .svg | Adaptive icon background layer, 432×432 (brand gradient). |
| android/ | ic_launcher_foreground.png / .svg | Adaptive icon foreground layer, 432×432, white mark inside the central 264 px safe zone. |
| android/ | ic_launcher_monochrome.png / .svg | Android 13+ themed (monochrome) icon layer. |
| mark/ | daymate-mark.svg + daymate-mark-512.png | Mark on its own, transparent background (in-app header at 40×40, splash screen). |
| mark/ | daymate-mark-white.svg / -purple.svg (+ 512 px PNGs) | One-colour marks for dark backgrounds, small sizes and print. |
| mark/ | daymate-app-icon-rounded.svg + -512.png | Rounded icon tile for websites, decks and store graphics. |
| lockup/ | daymate-lockup.svg + .png | Horizontal logo (mark + name) for white backgrounds: login screen, store listing. |
| lockup/ | daymate-lockup-white.svg | For brand-purple or dark backgrounds. |
| lockup/ | daymate-lockup-purple-1colour.svg / -white-1colour.svg | One-colour lockups for print and stamps. |

## Colours

No new colours: the logo uses the existing app theme (`app/theme/palette.js`).

| Role | Hex | Theme token |
|---|---|---|
| Mark, "Mate" | #4A24B8 | purple700 (`primary`) |
| "Day" | #17142B | gray900 (`textPrimary`) |
| App icon gradient | #8A56FF → #FF6B9E (top-left to bottom-right) | purple500 → pink500 (`gradient`) |
| "Mate" on purple | #D8CCFF | purple200 |

## Rules

- Keep clear space around the logo of at least the height of the calendar's tabs.
- Don't recolour the mark outside the colours above, add effects, or put text inside the icon.
- Below 24 px, use the mark alone (no wordmark).
