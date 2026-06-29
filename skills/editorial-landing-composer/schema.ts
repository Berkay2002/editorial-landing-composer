export type ImageStrategy = 'generate' | 'placeholder' | 'bring-your-own';

export interface MixedTextSegment {
  text: string;
  em?: boolean;
  dot?: boolean;
}

export type MixedText = MixedTextSegment[];

export interface BrandInput {
  name: string;
  mark: string;
  tagline: string;
  description: string;
  location?: string;
  coordinates?: string;
  primary_url?: string;
  contact_email?: string;
}

export interface NavItem {
  label: string;
  href: string;
  count?: string;
}

export interface LandingSection {
  id: string;
  roman: string;
  label: string;
  headline: MixedText;
  body: string;
  meta?: string[];
  cta?: { label: string; href: string };
  cards?: Array<{
    eyebrow?: string;
    title: string;
    body: string;
    href?: string;
    image_slot?: string;
  }>;
}

export interface ImageryInput {
  strategy: ImageStrategy;
  assets_path: string;
  provider_model?: string;
  prompt_overrides?: Record<string, string>;
}

export interface DesignSystemInput {
  id: string;
  path?: string;
}

export interface EditorialLandingInputs {
  $schema?: string;
  design_system: DesignSystemInput;
  brand: BrandInput;
  nav: NavItem[];
  hero: {
    label: string;
    headline: MixedText;
    lead: string;
    primary: { label: string; href: string };
    secondary?: { label: string; href: string };
    stats?: Array<{ value: string; label: string; sub?: string }>;
    command?: string;
  };
  sections: LandingSection[];
  cta: {
    label: string;
    headline: MixedText;
    lead: string;
    primary: { label: string; href: string };
  };
  footer: {
    columns: Array<{ title: string; links: Array<{ label: string; href: string }> }>;
    mega: MixedText;
  };
  imagery: ImageryInput;
}

export interface ImageSlot {
  id: string;
  file: string;
  width: number;
  height: number;
  ratio: string;
  purpose: string;
  recipe: string;
  required: boolean;
  rekey_on_brand_change: boolean;
}

export interface ImageManifest {
  $schema?: string;
  skill: string;
  slots: ImageSlot[];
}

export interface DesignSystemManifest {
  schemaVersion: string;
  id: string;
  name: string;
  category?: string;
  description: string;
  files: {
    design: string;
    tokens: string;
    components: string;
    designTokens?: string;
    tailwind?: string;
  };
  usage?: string;
  componentsManifest: string;
  importMode?: string;
}

export interface ComponentManifestGroup {
  id: string;
  label: string;
  present: boolean;
  selectors: string[];
  classes: string[];
  elements: string[];
  tokenReferences: string[];
}

export interface ComponentsManifest {
  schemaVersion: number;
  brandId: string;
  groups: ComponentManifestGroup[];
  tokens?: {
    declared: string[];
    referenced: string[];
    undeclaredReferenced: string[];
  };
}

export interface LoadedDesignSystem {
  id: string;
  name: string;
  category: string;
  root: string;
  manifest: DesignSystemManifest;
  designMarkdown: string;
  tokensCss: string;
  rootTokensCss: string;
  componentsManifest: ComponentsManifest;
  promptGuide: string;
  componentSummary: string;
}
