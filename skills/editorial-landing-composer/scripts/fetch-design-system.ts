#!/usr/bin/env -S npx -y tsx
import { access, mkdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';

const OPEN_DESIGN_REPO = 'https://github.com/nexu-io/open-design.git';
const execFileAsync = promisify(execFile);
const DESIGN_SYSTEM_ALIASES: Record<string, string> = {
  google: 'material',
  'google-material': 'material',
  'material-design': 'material',
};

function arg(name: string, fallback = ''): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

async function isDir(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function normalizeDesignSystemId(value: string): string {
  return DESIGN_SYSTEM_ALIASES[value] ?? value;
}

function assertDesignSystemId(value: string): void {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(value)) {
    throw new Error(`Invalid design-system id "${value}". Use a package id such as atelier-zero, material, or apple.`);
  }
}

async function git(args: string[], cwd?: string): Promise<string> {
  const result = await execFileAsync('git', args, {
    cwd,
    timeout: 120000,
    maxBuffer: 1024 * 1024,
  });
  return result.stdout.trim();
}

async function main(): Promise<void> {
  const requested = process.argv[2];
  if (!requested || requested.startsWith('--')) {
    throw new Error(
      'Usage: fetch-design-system.ts <design-system-id> [--cache-dir=<tmp-cache>] [--ref=main]',
    );
  }

  const id = normalizeDesignSystemId(requested);
  assertDesignSystemId(id);

  const ref = arg('ref', 'main');
  const cacheDir = resolve(arg('cache-dir', process.env.OD_OPEN_DESIGN_CACHE ?? resolve(tmpdir(), 'open-design-design-systems')));
  const repoRoot = resolve(cacheDir, 'open-design');
  const packageRoot = resolve(repoRoot, 'design-systems', id);
  const sparsePattern = `design-systems/${id}/**`;

  await mkdir(dirname(repoRoot), { recursive: true });

  if (!(await isDir(resolve(repoRoot, '.git')))) {
    await git([
      'clone',
      '--depth=1',
      '--filter=blob:none',
      '--sparse',
      '--no-checkout',
      '--branch',
      ref,
      OPEN_DESIGN_REPO,
      repoRoot,
    ]);
    await git(['-C', repoRoot, 'sparse-checkout', 'init', '--no-cone']);
  } else {
    await git(['-C', repoRoot, 'fetch', 'origin', ref, '--depth=1', '--filter=blob:none']);
  }

  await git(['-C', repoRoot, 'sparse-checkout', 'set', '--no-cone', sparsePattern]);
  await git(['-C', repoRoot, 'fetch', 'origin', ref, '--depth=1', '--filter=blob:none']);
  await git(['-C', repoRoot, 'checkout', '--detach', 'FETCH_HEAD']);

  if (!(await exists(resolve(packageRoot, 'manifest.json')))) {
    throw new Error(`Fetched Open Design repo, but ${sparsePath}/manifest.json was not found.`);
  }

  const sparseCheckout = await git(['-C', repoRoot, 'sparse-checkout', 'list']);
  console.log(
    JSON.stringify(
      {
        requested,
        resolved: id,
        source: OPEN_DESIGN_REPO,
        ref,
        cacheDir,
        repoRoot,
        packageRoot,
        sparseCheckout: sparseCheckout.split(/\r?\n/).filter(Boolean),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
