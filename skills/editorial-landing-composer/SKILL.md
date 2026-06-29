---
name: editorial-landing-composer
description: >
  Build a high-fidelity single-page editorial landing site from a brand
  brief and a chosen Open Design design-system package. Use when Codex
  needs the Open Design Landing quality pattern without hardcoding Atelier
  Zero: read Open Design design-system standard files, compile contextual GPT
  Image prompts per image slot, generate or placeholder the assets, compose
  a self-contained HTML landing page, and run editorial critique/checklist
  validation.
---

# Editorial Landing Composer

Create a single-page editorial landing page by combining:

1. a brand/content `inputs.json`
2. a normalized Open Design design-system package
3. the 16-slot image manifest in `assets/image-manifest.json`
4. generated or placeholder images
5. a self-contained HTML composition

Core rule: hardcode the landing-page grammar, not the visual language.
Never bake Atelier Zero imagery, colors, typography, or plaster-collage
motifs into core scripts. Read visual decisions from
`design-systems/<id>/DESIGN.md`, `tokens.css`, and
`components.manifest.json`.

## Workflow

1. Read `references/page-grammar.md`, the chosen design-system package,
   and `references/image-prompting.md`.
2. Fill `inputs.json` from the user's brief. Include
   `design_system.id`, `brand`, `nav`, `sections`, `cta`, `footer`,
   and `imagery.strategy`.
3. Compile prompts:

   ```bash
   npx tsx scripts/prompt-compiler.ts inputs.json \
     --design-system=material \
     --manifest=assets/image-manifest.json \
     --out=.generated/prompts
   ```

4. Generate images when `imagery.strategy` is `generate`:

   ```bash
   npx tsx scripts/imagegen.ts .generated/prompts/prompts.json --out=assets
   ```

   The generator must use the Open Design media dispatcher through
   `OD_NODE_BIN` + `OD_BIN`. Do not call provider REST APIs or ask for
   provider keys.

5. Use placeholders when fast iteration or missing provider config blocks
   image generation:

   ```bash
   npx tsx scripts/placeholder.ts assets/image-manifest.json \
     --design-system=material \
     --out=assets
   ```

6. Compose the HTML:

   ```bash
   npx tsx scripts/compose.ts inputs.json index.html \
     --design-system=material \
     --manifest=assets/image-manifest.json
   ```

7. Run `references/checklist.md`. Every P0 item must pass before delivery.
8. Write `critique.json` with the five-axis panel. Iterate if score is
   below 4.

## Design-System Contract

Use the Open Design standard:

```text
design-systems/<id>/
  manifest.json
  DESIGN.md
  tokens.css
  components.html
  components.manifest.json
```

`manifest.json` must use `schemaVersion: "od-design-system-project/v1"`.
`tokens.css` must provide an unscoped `:root` block. The composer pastes
that block verbatim before component CSS. `components.manifest.json` must
match the package id and must not reference undeclared tokens.

## Design-System Resolution

Resolve the selected design system from real Open Design packages, in this
order:

1. explicit path in `inputs.design_system.path`
2. `--design-system-root=<path-to-design-systems>`
3. `OD_DESIGN_SYSTEMS_DIR`
4. `OD_OPEN_DESIGN_ROOT/design-systems`
5. `OD_OPEN_DESIGN_REPO/design-systems`
6. local `design-systems/` folders near the project or skill
7. cached clone at `OD_OPEN_DESIGN_CACHE/open-design/design-systems/<id>`
8. GitHub fallback: clone `https://github.com/nexu-io/open-design.git`
   sparsely for `design-systems/<id>` only
9. raw GitHub fallback for the required files when `git` is unavailable

Set `OD_OPEN_DESIGN_CACHE` to choose the cache location. Default cache is a
short OS temp path: `<tmp>/open-design-design-systems/`. For quick
inspection, reading
`https://github.com/nexu-io/open-design/tree/main/design-systems/<id>` is
acceptable. For generation work, prefer the cached clone so agents can
inspect files locally without repeatedly pulling web pages into context.

For deterministic local setup, fetch one package with the bundled scoped
script:

```bash
npx tsx scripts/fetch-design-system.ts material \
  --cache-dir=/tmp/open-design-design-systems \
  --ref=main
```

This uses `git clone --depth=1 --filter=blob:none --sparse --no-checkout`
and then sets non-cone sparse checkout to exactly
`design-systems/<id>/**`. It must not checkout the full Open Design working
tree or repo-root files. `google`, `google-material`, and
`material-design` are aliases for the Open Design package id `material`.

The prompt compiler extracts image and style guidance from `DESIGN.md`
sections such as Visual Theme, Color, Typography, Layout, Motion, Imagery,
Anti-patterns, and Agent Prompt Guide. If a design system has specific
image-generation rules, put them in `DESIGN.md`, not in this skill.

## Image Strategy

- `generate`: compile prompts and call Open Design media generation.
- `placeholder`: draw SVG frames matching the slot dimensions.
- `bring-your-own`: verify all manifest files already exist.

Default to `generate` for final delivery. Use `placeholder` only for early
wireframes or when provider config is unavailable.

## Quality Bar

The result must feel like a designed editorial system:

- one obvious focal point per viewport
- text hierarchy stronger than decoration
- generated images match the selected design system
- no generic stock-photo imagery
- no fake metrics unless supplied by the brief
- responsive at 560, 880, 1080, 1280, and 1440 px
- scroll reveal respects reduced motion
- sticky nav never covers focused content
