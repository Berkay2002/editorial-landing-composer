# Image Prompting

Use the Open Design Landing prompt architecture, generalized over the
normalized Open Design design-system package standard:

```text
design-systems/<id>/DESIGN.md extracted guidance
+ design-systems/<id>/tokens.css :root contract
+ design-systems/<id>/components.manifest.json component inventory
+ brand/content variables
+ image slot purpose
+ image slot recipe
+ inputs.imagery.prompt_overrides[slot.id] when present
```

The core prompt compiler must not mention a specific design system unless
that system is loaded from an actual `design-systems/<id>` package. Visual
nouns come from `DESIGN.md`; tokens come from `tokens.css`; component names
come from `components.manifest.json`.

## Prompt Requirements

- State the surface: editorial landing-page image asset.
- State the brand and section purpose.
- State the selected design system id, package category, and source files.
- State exact output dimensions and aspect ratio.
- Prefer live HTML text outside images. Tell image model not to invent
  visible copy.
- Include negative constraints extracted from `DESIGN.md` on every prompt.
- Include one composition instruction per slot. Avoid generic "nice
  image" prompts.

## Generation Policy

Use Open Design media generation:

```bash
"$OD_NODE_BIN" "$OD_BIN" media generate \
  --project "$OD_PROJECT_ID" \
  --surface image \
  --model gpt-image-2 \
  --prompt "..." \
  --aspect 1:1
```

If generation returns a task id, poll with `media wait` until complete.
Do not call provider REST APIs directly. Do not ask for API keys.

## Design-System Availability

If the requested design system is not installed with Open Design, resolve it
from the canonical repository instead of guessing a style:

```text
https://github.com/nexu-io/open-design/tree/main/design-systems/<id>
```

For quick prompt review, reading GitHub/raw files is acceptable. For real
image generation, clone or reuse a cached sparse checkout and inspect
`DESIGN.md`, `tokens.css`, and `components.manifest.json` locally before
compiling prompts. The prompt must cite actual package guidance, not memory
of a brand style.

Use the deterministic package fetcher for repeat work:

```bash
npx tsx scripts/fetch-design-system.ts material --cache-dir=/tmp/open-design-design-systems
```

The fetcher uses depth-1, blobless, non-cone sparse checkout and checks out
only `design-systems/<id>/**`. It is intentionally not a full Open Design
working tree.
The Google-family package in Open Design is `material`; accept `google` as a
human alias, but compile against the package id from `manifest.json`.

## Quality Failures

Reject and regenerate when:

- image contains watermarks, signatures, or generator marks
- image contains prominent misspelled text
- image ignores design-system palette/materials
- image looks like stock photography when DESIGN.md asks for collage,
  diagram, still life, or product art direction
- image has faces looking directly at the viewer unless DESIGN.md allows it
- section purpose is not legible from composition
