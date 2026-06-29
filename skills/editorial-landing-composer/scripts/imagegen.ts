#!/usr/bin/env -S npx -y tsx
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

interface PromptItem {
  id: string;
  file: string;
  ratio: string;
  prompt: string;
}

interface PromptBundle {
  prompts: PromptItem[];
}

function arg(name: string, fallback = ''): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function fileExists(path: string): Promise<boolean> {
  try {
    const s = await stat(path);
    return s.isFile() && s.size > 128;
  } catch {
    return false;
  }
}

function parseLastJson(output: string): any {
  const lines = output.trim().split(/\r?\n/).reverse();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      return JSON.parse(trimmed);
    } catch {
      continue;
    }
  }
  return {};
}

function run(command: string, args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolveRun) => {
    const child = spawn(command, args, { shell: false, windowsHide: true });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('close', (code) => {
      resolveRun({ code: code ?? 0, stdout, stderr });
    });
  });
}

function outputPathFromResult(result: any): string {
  return (
    result?.file?.absolutePath ??
    result?.file?.path ??
    result?.file?.localPath ??
    result?.output?.path ??
    result?.path ??
    ''
  );
}

async function waitForTask(nodeBin: string, odBin: string, taskId: string, since = 0): Promise<any> {
  let cursor = since;
  for (;;) {
    const waited = await run(nodeBin, [odBin, 'media', 'wait', taskId, '--since', String(cursor)]);
    const last = parseLastJson(waited.stdout || waited.stderr);
    cursor = Number(last?.nextSince ?? cursor ?? 0);
    if (waited.code === 0) return last;
    if (waited.code === 2) continue;
    throw new Error(waited.stderr || waited.stdout || `media wait failed for ${taskId}`);
  }
}

async function generateOne(item: PromptItem, outDir: string, model: string, force: boolean): Promise<void> {
  const target = resolve(outDir, item.file);
  if (!force && (await fileExists(target))) {
    console.log(`${item.id}: skip existing ${item.file}`);
    return;
  }

  const nodeBin = process.env.OD_NODE_BIN;
  const odBin = process.env.OD_BIN;
  const projectId = process.env.OD_PROJECT_ID;
  if (!nodeBin || !odBin || !projectId) {
    throw new Error('OD_NODE_BIN, OD_BIN, and OD_PROJECT_ID are required. Use Open Design runtime media dispatcher.');
  }

  const generated = await run(nodeBin, [
    odBin,
    'media',
    'generate',
    '--project',
    projectId,
    '--surface',
    'image',
    '--model',
    model,
    '--prompt',
    item.prompt,
    '--aspect',
    item.ratio,
  ]);

  if (generated.code !== 0) {
    throw new Error(generated.stderr || generated.stdout || `media generate failed for ${item.id}`);
  }

  let last = parseLastJson(generated.stdout || generated.stderr);
  if (last?.taskId) {
    last = await waitForTask(nodeBin, odBin, last.taskId, Number(last.nextSince ?? 0));
  }

  const source = outputPathFromResult(last);
  if (source && (await fileExists(source))) {
    await copyFile(source, target);
    console.log(`${item.id}: generated ${item.file}`);
    return;
  }

  await writeFile(resolve(outDir, `${item.id}.media-result.json`), JSON.stringify(last, null, 2), 'utf8');
  console.log(`${item.id}: generation finished but no copyable file path was returned; wrote result JSON`);
}

async function main(): Promise<void> {
  const promptsPath = process.argv[2];
  if (!promptsPath || promptsPath.startsWith('--')) {
    throw new Error('Usage: imagegen.ts .generated/prompts/prompts.json --out=assets --model=gpt-image-2 [--only=hero,cta] [--force]');
  }

  const outDir = resolve(process.cwd(), arg('out', 'assets'));
  const model = arg('model', 'gpt-image-2');
  const force = hasFlag('force');
  const onlyArg = arg('only', '');
  const only = onlyArg ? new Set(onlyArg.split(',').map((value) => value.trim()).filter(Boolean)) : undefined;

  const bundle = JSON.parse(await readFile(resolve(process.cwd(), promptsPath), 'utf8')) as PromptBundle;
  await mkdir(outDir, { recursive: true });

  const items = bundle.prompts.filter((item) => !only || only.has(item.id));
  for (const item of items) {
    await generateOne(item, outDir, model, force);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

