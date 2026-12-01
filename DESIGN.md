# DESIGN.md: ÉTOILE ROYALE

Purpose: a fine-dining steakhouse in Luxembourg City. The page has one job: let a guest see the dishes, pick one, and request a table. Everything serves that.

## Theme
- Light only. The site is an ivory-and-gold room; there is no dark mode and no theme toggle.
- References: a parallax food site (floating ingredients, a large rotating plate) for the hero and scroll motion, and a rotating plate wheel for the menu.

## Palette (tokens in `src/styles.css`)
- Ivory `#FBF8F2` base, champagne `#F5EEE3` for alternating bands, `#EFE4D3` for deep panels, white cards.
- Espresso ink `#1E1915` for text and for the few dark accents (cart bag, selected chips, user chat bubbles).
- Champagne gold is the single accent: `#D8B878` to `#B8904F` gradient on primary buttons (espresso text on gold, 5.9:1 or better), `#8A6631` for gold text, eyebrows, prices and focus rings.

## Type
- Newsreader (serif, upright and italic) for headings, dish names, prices and quotes. Italic gold marks the one emphasised word in a headline.
- Hanken Grotesk for UI and body text. Small wide-tracked uppercase is used only for eyebrows and labels.
- Both are self-hosted through Fontsource.

## Shape, depth, motion
- Pills for buttons and chips, 14px radius for inputs, 24px for cards; arches on the story photo.
- Warm, soft shadows (brown-tinted). Thin gold hairlines and a faint paper grain as ornament.
- Section transitions: every section is a sheet with rounded top corners that slides over the previous one; the section being covered fades to ivory (`--exit`).
- Parallax: hand-drawn SVG ingredients (`src/components/Garnish.jsx`) float at different depths (`--p` from `useScrollScenes`), the hero plate rotates with scroll and follows the pointer.
- Menu: the plate wheel spins to the chosen dish; content fades up once on scroll (`data-reveal`).
- Reduced-motion users get a static page: no parallax, no spin, near-zero transitions.

## Structure (one job per section, dishes listed once)
1. Hero: invitation, Reserve a table + Explore the menu, live opening status, seats.
2. Menu: category tabs, dish index, plate wheel, one dish in detail with ingredients, portion, pairing, allergens, Add to cart / Book with this dish.
3. Story: why us (story, four figures, four features). No dishes.
4. Reservations: form + live summary, private salon offer. The dish appears only as a form field.
5. Visit: address, directions, hours, dress code, FAQ.
- A cart dock appears at the bottom once something is in the cart.
- Removed on purpose: duplicate landing nav/footer, menu teaser, spotlight cards, flipbook, unsourced press quotes.

## Honesty rules
- Opening status is computed from the real schedule in Luxembourg time.
- The reservation form prepares an email. It never shows a fake booking code.
- Concierge answers come from the real menu, or from the restaurant's own server endpoint. No API key ships in the browser.
