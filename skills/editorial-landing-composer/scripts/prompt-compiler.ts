#!/usr/bin/env -S npx -y tsx
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { EditorialLandingInputs, ImageManifest, ImageSlot, LoadedDesignSystem, MixedText } from '../schema';
import { abs, arg, loadDesignSystem, readJson } from './design-system-loader';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface CompiledPrompt {
  id: string;
  file: string;
  width: number;
  height: number;
  ratio: string;
  purpose: string;
  prompt: string;
}

function mixed(text: MixedText | undefined): string {
  return (text ?? []).map((segment) => segment.text).join('');
}

function oneLine(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function sectionSummary(inputs: EditorialLandingInputs): string {
  return inputs.sections
    .map((section) => `${section.roman} ${section.label}: ${mixed(section.headline)}`)
    .join('\n');
}

function brandVars(inputs: EditorialLandingInputs): string {
  const brand = inputs.brand;
  const nav = inputs.nav.map((item) => item.label).join(', ');
  const stats = (inputs.hero.stats ?? [])
    .map((stat) => `${stat.value} ${stat.label}${stat.sub ? ` ${stat.sub}` : ''}`)
    .join('; ');
  return [
    `Brand name: ${brand.name}`,
    `Brand mark: ${brand.mark}`,
    `Tagline: ${brand.tagline}`,
    `Description: ${oneLine(brand.description)}`,
    `Location: ${brand.location ?? 'unspecified'}`,
    `Navigation: ${nav}`,
    `Hero label: ${inputs.hero.label}`,
    `Hero headline: ${mixed(inputs.hero.headline)}`,
    `Hero lead: ${oneLine(inputs.hero.lead)}`,
    `Primary CTA: ${inputs.hero.primary.label}`,
    `Secondary CTA: ${inputs.hero.secondary?.label ?? 'none'}`,
    `Proof stats: ${stats || 'none supplied'}`,
    `Sections:\n${sectionSummary(inputs)}`,
  ].join('\n');
}

function promptForSlot(slot: ImageSlot, inputs: EditorialLandingInputs, designSystem: LoadedDesignSystem): string {
  const override = inputs.imagery.prompt_overrides?.[slot.id] ?? '';
  const chunks = [
    'Use case: ads-marketing',
    'Asset type: editorial landing-page image plate',
    `Design system package: ${designSystem.name}`,
    `Design system id: ${designSystem.id}`,
    `Design system category: ${designSystem.category}`,
    `Design system description: ${designSystem.manifest.description}`,
    'Source standard: Open Design od-design-system-project/v1 package. The following guidance is extracted from DESIGN.md, tokens.css, and components.manifest.json; do not invent an unrelated visual language.',
    `Token contract:\n${designSystem.rootTokensCss}`,
    `Component inventory:\n${designSystem.componentSummary}`,
    `Design guidance:\n${designSystem.promptGuide}`,
    brandVars(inputs),
    `Slot: ${slot.id}`,
    `Output file: ${slot.file}`,
    `Dimensions: ${slot.width}x${slot.height}`,
    `Aspect ratio: ${slot.ratio}`,
    `Slot purpose: ${slot.purpose}`,
    `Composition recipe: ${slot.recipe}`,
    override ? `Project slot override: ${override}` : '',
    'Prompting rules: infer image medium, subjects, materials, palette, texture, camera/framing, and negative constraints only from the design-system package and the brand brief.',
    'Text policy: no readable marketing copy, logos, watermarks, UI screenshots, or hallucinated captions inside generated images unless DESIGN.md explicitly requires them. Abstract registration marks or non-readable annotation marks are allowed only when consistent with the design system.',
    'Quality bar: premium editorial art direction, clear focal hierarchy, design-system fidelity, no generic stock-photo feel, no watermark.',
  ].filter(Boolean);
  return chunks.join('\n\n');
}

async function main(): Promise<void> {
  const inputsPath = process.argv[2];
  if (!inputsPath || inputsPath.startsWith('--')) {
    throw new Error('Usage: prompt-compiler.ts <inputs.json> --design-system=<id-or-path> --design-system-root=<path> --manifest=assets/image-manifest.json --out=.generated/prompts');
  }

  const rootArg = arg('design-system-root', '');
  const manifestPath = abs(arg('manifest', 'assets/image-manifest.json'), ROOT);
  const outDir = abs(arg('out', '.generated/prompts'));

  const inputs = await readJson<EditorialLandingInputs>(abs(inputsPath));
  const designSystemRef = inputs.design_system.path || arg('design-system', inputs.design_system.id);
  const designSystem = await loadDesignSystem(designSystemRef, rootArg);
  const manifest = await readJson<ImageManifest>(manifestPath);

  if (inputs.design_system.id && inputs.design_system.id !== designSystem.id) {
    console.warn(`warning: inputs design_system.id=${inputs.design_system.id} but loaded design system id=${designSystem.id}`);
  }

  await mkdir(outDir, { recursive: true });

  const prompts: CompiledPrompt[] = manifest.slots.map((slot) => ({
    id: slot.id,
    file: slot.file,
    width: slot.width,
    height: slot.height,
    ratio: slot.ratio,
    purpose: slot.purpose,
    prompt: promptForSlot(slot, inputs, designSystem),
  }));

  for (const item of prompts) {
    await writeFile(resolve(outDir, `${item.id}.prompt.txt`), item.prompt, 'utf8');
  }

  await writeFile(
    resolve(outDir, 'prompts.json'),
    JSON.stringify(
      {
        design_system: {
          id: designSystem.id,
          name: designSystem.name,
          category: designSystem.category,
          root: designSystem.root,
          schemaVersion: designSystem.manifest.schemaVersion,
          importMode: designSystem.manifest.importMode,
        },
        generated_at: new Date().toISOString(),
        source_inputs: abs(inputsPath),
        prompts,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log(`compiled ${prompts.length} prompt(s) to ${outDir}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
