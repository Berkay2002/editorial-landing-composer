import { access, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { dirname, isAbsolute, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { ComponentsManifest, DesignSystemManifest, LoadedDesignSystem } from '../schema';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OPEN_DESIGN_REPO = 'https://github.com/nexu-io/open-design.git';
const OPEN_DESIGN_RAW = 'https://raw.githubusercontent.com/nexu-io/open-design/main';
const execFileAsync = promisify(execFile);
const DESIGN_SYSTEM_ALIASES: Record<string, string> = {
  google: 'material',
  'google-material': 'material',
  'material-design': 'material',
};

export function arg(name: string, fallback = ''): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

export function abs(path: string, base = process.cwd()): string {
  return isAbsolute(path) ? path : resolve(base, path);
}

export async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function isDir(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

function cacheRoot(): string {
  return (
    process.env.OD_OPEN_DESIGN_CACHE ??
    process.env.OD_DESIGN_SYSTEMS_CACHE ??
    resolve(tmpdir(), 'open-design-design-systems')
  );
}

function cachedRepoRoot(): string {
  return resolve(cacheRoot(), 'open-design');
}

function cachedRawRoot(): string {
  return resolve(cacheRoot(), 'raw-main');
}

function truncate(value: string, max = 600): string {
  return value.length > max ? `${value.slice(0, max)}... [truncated]` : value;
}

function isDesignSystemId(value: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(value);
}

function normalizeDesignSystemId(value: string): string {
  return DESIGN_SYSTEM_ALIASES[value] ?? value;
}

function packageRootCandidates(id: string, rootArg: string): string[] {
  const roots = [
    rootArg,
    process.env.OD_DESIGN_SYSTEMS_DIR ?? '',
    process.env.OD_OPEN_DESIGN_ROOT ? resolve(process.env.OD_OPEN_DESIGN_ROOT, 'design-systems') : '',
    process.env.OD_OPEN_DESIGN_REPO ? resolve(process.env.OD_OPEN_DESIGN_REPO, 'design-systems') : '',
    resolve(cachedRepoRoot(), 'design-systems'),
    resolve(cachedRawRoot(), 'design-systems'),
    resolve(process.cwd(), 'design-systems'),
    resolve(ROOT, '..', 'design-systems'),
    resolve(ROOT, '..', '..', 'design-systems'),
  ].filter(Boolean);

  return roots.map((root) => resolve(root, id));
}

async function cloneDesignSystemFromGithub(id: string): Promise<string | null> {
  const repoRoot = cachedRepoRoot();
  const designRoot = resolve(repoRoot, 'design-systems', id);
  const sparsePattern = `design-systems/${id}/**`;

  try {
    if (process.platform === 'win32' && repoRoot.length > 180) {
      console.warn(`warning: skipping Open Design git clone because cache path is too long on Windows: ${repoRoot}`);
      return null;
    }

    if (!(await isDir(resolve(repoRoot, '.git')))) {
      await mkdir(dirname(repoRoot), { recursive: true });
      await execFileAsync(
        'git',
        ['clone', '--depth=1', '--filter=blob:none', '--sparse', '--no-checkout', OPEN_DESIGN_REPO, repoRoot],
        { timeout: 120000, maxBuffer: 1024 * 1024 },
      );
      await execFileAsync('git', ['-C', repoRoot, 'sparse-checkout', 'init', '--no-cone'], {
        timeout: 60000,
        maxBuffer: 1024 * 1024,
      });
    }

    await execFileAsync('git', ['-C', repoRoot, 'sparse-checkout', 'set', '--no-cone', sparsePattern], {
      timeout: 60000,
      maxBuffer: 1024 * 1024,
    });
    await execFileAsync('git', ['-C', repoRoot, 'fetch', 'origin', 'main', '--depth=1', '--filter=blob:none'], {
      timeout: 60000,
      maxBuffer: 1024 * 1024,
    });
    await execFileAsync('git', ['-C', repoRoot, 'checkout', '--detach', 'FETCH_HEAD'], {
      timeout: 60000,
      maxBuffer: 1024 * 1024,
    });
    return (await isDir(designRoot)) ? designRoot : null;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`warning: could not clone Open Design design system "${id}" from GitHub: ${truncate(detail)}`);
    return null;
  }
}

type FetchResult = {
  ok: boolean;
  status: number;
  statusText: string;
  text(): Promise<string>;
};

async function fetchText(url: string): Promise<string | null> {
  const fetchFn = (globalThis as unknown as { fetch?: (url: string) => Promise<FetchResult> }).fetch;
  if (!fetchFn) return null;

  const response = await fetchFn(url);
  if (!response.ok) return null;
  return response.text();
}

async function cacheDesignSystemFromGithubRaw(id: string): Promise<string | null> {
  const root = resolve(cachedRawRoot(), 'design-systems', id);
  const manifestUrl = `${OPEN_DESIGN_RAW}/design-systems/${id}/manifest.json`;

  try {
    const manifestText = await fetchText(manifestUrl);
    if (!manifestText) return null;

    const manifest = JSON.parse(manifestText) as DesignSystemManifest;
    const files = [
      ['manifest.json', manifestText],
      [manifest.files.design, await fetchText(`${OPEN_DESIGN_RAW}/design-systems/${id}/${manifest.files.design}`)],
      [manifest.files.tokens, await fetchText(`${OPEN_DESIGN_RAW}/design-systems/${id}/${manifest.files.tokens}`)],
      [manifest.files.components, await fetchText(`${OPEN_DESIGN_RAW}/design-systems/${id}/${manifest.files.components}`)],
      [manifest.componentsManifest, await fetchText(`${OPEN_DESIGN_RAW}/design-systems/${id}/${manifest.componentsManifest}`)],
    ] as Array<[string, string | null]>;

    if (files.some(([, text]) => !text)) return null;

    for (const [relativePath, text] of files) {
      const target = resolve(root, relativePath);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, text ?? '', 'utf8');
    }

    return root;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`warning: could not cache Open Design design system "${id}" from raw GitHub files: ${truncate(detail)}`);
    return null;
  }
}

async function resolveRemoteDesignSystemRoot(id: string): Promise<string | null> {
  if (!isDesignSystemId(id)) return null;

  const existingCachedRepo = resolve(cachedRepoRoot(), 'design-systems', id);
  if (await isDir(existingCachedRepo)) return existingCachedRepo;

  const existingRaw = resolve(cachedRawRoot(), 'design-systems', id);
  if (await isDir(existingRaw)) return existingRaw;

  return (await cloneDesignSystemFromGithub(id)) ?? (await cacheDesignSystemFromGithubRaw(id));
}

export async function resolveDesignSystemRoot(idOrPath: string, rootArg = ''): Promise<string> {
  if (!idOrPath) throw new Error('Missing design system id. Pass --design-system=<id> or set inputs.design_system.id.');

  const direct = abs(idOrPath);
  if (await isDir(direct)) return direct;

  const id = normalizeDesignSystemId(idOrPath);
  if (id !== idOrPath) {
    console.warn(`warning: design system "${idOrPath}" is an alias for Open Design package "${id}".`);
  }

  for (const candidate of packageRootCandidates(id, rootArg)) {
    if (await isDir(candidate)) return candidate;
  }

  const remote = await resolveRemoteDesignSystemRoot(id);
  if (remote) return remote;

  throw new Error(
    [
      `Could not resolve design system "${idOrPath}".`,
      'Expected an Open Design design-system package containing manifest.json, DESIGN.md, tokens.css, components.html, and components.manifest.json.',
      'Pass --design-system-root=<path-to-design-systems> or inputs.design_system.path.',
      `Fallback also checked ${OPEN_DESIGN_REPO} at design-systems/${id}; set OD_OPEN_DESIGN_CACHE to choose clone/cache location.`,
    ].join(' '),
  );
}

function rootBlock(tokensCss: string): string {
  const match = tokensCss.match(/(?:^|\n)(:root\s*\{[\s\S]*?\n\})/);
  if (!match) throw new Error('tokens.css must contain an unscoped :root block.');
  return match[1];
}

function headingName(line: string): string {
  return line.replace(/^#+\s*/, '').replace(/[^\w\s/&-]/g, '').trim().toLowerCase();
}

function extractPromptGuide(markdown: string): string {
  const wanted = [
    'visual',
    'theme',
    'atmosphere',
    'color',
    'typography',
    'layout',
    'composition',
    'components',
    'motion',
    'interaction',
    'image',
    'imagery',
    'anti-pattern',
    'agent prompt',
  ];
  const lines = markdown.split(/\r?\n/);
  const chunks: string[] = [];
  let capture = false;
  let current: string[] = [];

  const flush = () => {
    if (current.length) chunks.push(current.join('\n').trim());
    current = [];
  };

  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line)) {
      flush();
      const name = headingName(line);
      capture = wanted.some((needle) => name.includes(needle));
    }
    if (capture) current.push(line);
  }
  flush();

  const text = chunks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return text.length > 8000 ? `${text.slice(0, 8000)}\n\n[truncated at 8000 chars]` : text;
}

function summarizeComponents(manifest: ComponentsManifest): string {
  return manifest.groups
    .filter((group) => group.present)
    .map((group) => {
      const selectors = group.selectors.slice(0, 8).join(', ') || 'none';
      const classes = group.classes.slice(0, 8).join(', ') || 'none';
      const tokens = group.tokenReferences.slice(0, 12).join(', ') || 'none';
      return `${group.label}: selectors ${selectors}; classes ${classes}; tokens ${tokens}`;
    })
    .join('\n');
}

export async function loadDesignSystem(idOrPath: string, rootArg = ''): Promise<LoadedDesignSystem> {
  const root = await resolveDesignSystemRoot(idOrPath, rootArg);
  const manifestPath = resolve(root, 'manifest.json');
  if (!(await exists(manifestPath))) throw new Error(`Missing design-system manifest: ${manifestPath}`);

  const manifest = await readJson<DesignSystemManifest>(manifestPath);
  if (manifest.schemaVersion !== 'od-design-system-project/v1') {
    throw new Error(`Unsupported design-system schemaVersion "${manifest.schemaVersion}" in ${manifestPath}`);
  }

  const designMarkdown = await readFile(resolve(root, manifest.files.design), 'utf8');
  const tokensCss = await readFile(resolve(root, manifest.files.tokens), 'utf8');
  const componentsManifest = await readJson<ComponentsManifest>(resolve(root, manifest.componentsManifest));

  if (componentsManifest.brandId !== manifest.id) {
    throw new Error(`components.manifest.json brandId "${componentsManifest.brandId}" does not match manifest id "${manifest.id}".`);
  }
  if (componentsManifest.tokens?.undeclaredReferenced?.length) {
    throw new Error(`components.manifest.json references undeclared tokens: ${componentsManifest.tokens.undeclaredReferenced.join(', ')}`);
  }

  return {
    id: manifest.id,
    name: manifest.name,
    category: manifest.category ?? 'Uncategorized',
    root,
    manifest,
    designMarkdown,
    tokensCss,
    rootTokensCss: rootBlock(tokensCss),
    componentsManifest,
    promptGuide: extractPromptGuide(designMarkdown),
    componentSummary: summarizeComponents(componentsManifest),
  };
}
