# Checklist

## P0

- `inputs.json` is valid JSON and includes `design_system.id`.
- The selected design system resolves to a package with `manifest.json`,
  `DESIGN.md`, `tokens.css`, `components.html`, and
  `components.manifest.json`.
- Missing packages are fetched with `scripts/fetch-design-system.ts` or the
  loader's equivalent sparse/raw fallback; no full Open Design repo checkout.
- All required manifest slots exist as PNG or SVG in the output asset
  directory after generation or placeholder fallback.
- Prompt compiler output includes one prompt per manifest slot.
- No prompt hardcodes Atelier Zero unless the loaded design system id is
  `atelier-zero`.
- Image generation path uses Open Design media dispatcher, not provider
  REST APIs.
- `index.html` is self-contained except for relative image assets.
- Page has sticky nav, scroll reveal, and reduced-motion fallback.
- No `REPLACE`, lorem ipsum, "Feature One", or fake metrics.

## P1

- The unscoped `:root` block from the design system's `tokens.css` is
  pasted verbatim into the first style block.
- Each section has a distinct focal point.
- Experiment/lab filters work with keyboard and pointer.
- Copy buttons show success/failure state.
- 560px and 880px layouts do not horizontally scroll.

## P2

- `critique.json` score is 4 or higher.
- Generated prompts are saved for audit.
- Failed image slots can be regenerated independently with `--only`.
