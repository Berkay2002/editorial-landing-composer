# Page Grammar

Keep the Open Design Landing shape, but let the selected Open Design
design-system package decide styling.

## Required Sections

1. Hero: metadata/nav, headline, lead, primary CTA, secondary action,
   stat or proof row, hero image plate.
2. About: manifesto copy plus one image plate.
3. Capabilities: four capability cards plus one matrix image.
4. Labs or experiments: five cards with filterable categories.
5. Method: four steps with matching thumbnail images.
6. Selected work: two case-study cards.
7. Proof: testimonial, partner strip, or evidence module.
8. CTA: final image plate, email or launch action, footer.

## Interaction Requirements

- Sticky nav with short hide/reveal or compacting behavior.
- Scroll reveal with `prefers-reduced-motion` fallback.
- Filterable experiment cards when labs are present.
- Copy feedback when command or email actions are present.
- No design/demo controls inside the product surface.

## Design-System Boundary

Core can decide:

- section order
- image slot IDs and dimensions
- required interactions
- responsive breakpoints
- self-check criteria

The design-system package must decide:

- typography posture
- color tokens
- image subject matter
- texture/material vocabulary
- section-rule style
- motion restraint
- anti-patterns

## Design-System Contract

Load packages with this standard shape:

```text
design-systems/<id>/
  manifest.json
  DESIGN.md
  tokens.css
  components.html
  components.manifest.json
```

Use `manifest.json` as the file map. Paste the unscoped `:root` block
from `tokens.css` verbatim into the artifact before component CSS.
Use `components.manifest.json` to pick existing class/component language
before inventing new controls.

## Missing Local Packages

Do not invent a substitute visual language when `design-systems/<id>` is
missing locally. Resolve it from the Open Design repository:

```text
https://github.com/nexu-io/open-design/tree/main/design-systems/<id>
```

Quick view: inspect the GitHub tree or raw required files. Long-lived work:
clone or reuse the cached sparse checkout of `nexu-io/open-design` and read
`design-systems/<id>` locally. Local inspection keeps context smaller and
lets the composer paste the real `tokens.css` `:root` block.

Use the bundled fetch script when the package is missing locally:

```bash
npx tsx scripts/fetch-design-system.ts material --cache-dir=/tmp/open-design-design-systems
```

The script performs a depth-1 partial sparse checkout and restricts the
working tree to non-cone pattern `design-systems/<id>/**`. Do not clone,
checkout, or browse the full repo.
Open Design names Google's Material-family fixture `material`; treat
`google` as an alias only when resolving user wording.
