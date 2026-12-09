#!/usr/bin/env node
/**
 * Style audit (001 SC-007 / 003 D1):
 * Counts every Tailwind/CSS class inside `className` attributes of `apps/web/app/**\/*.tsx`
 * (excluding `reference/`), classifies each as layout vs non-layout, and reports the ratio.
 *
 * Usage: node scripts/style-audit.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appRoot = path.join(repoRoot, 'apps', 'web', 'app');

const LAYOUT_CLASS_RE =
  /^(?:(?:sm|md|lg|xl|2xl|first|last|odd|even|hover|focus|focus-visible|active|group-hover|after|before|\[[^\]]+\]):)*-?(?:flex|inline-flex|grid|inline-grid|block|inline-block|inline|hidden|contents|table|sr-only|not-sr-only|flex-|grid-|col-|row-|auto-cols-|auto-rows-|place-|items-|justify-|content-|self-|order-|gap-|space-|p[trblxyse]?-|m[trblxyse]?-|w-|min-w-|max-w-|h-|min-h-|max-h-|size-|inset-|top-|right-|bottom-|left-|start-|end-|z-|static|fixed|absolute|relative|sticky|overflow-|overscroll-|aspect-|shrink|grow|basis-|object-|isolate|container)/;

function walkTsx(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'reference') continue;
      results.push(...walkTsx(full));
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results.sort();
}

function extractClassStrings(source) {
  const strings = [];
  // Match className="..." or className={`...`} or className={...}
  const attrRe = /\bclassName=(?:"([^"]*)"|'([^']*)'|\{(`[^`]*`|[^}]*)\})/g;
  for (const match of source.matchAll(attrRe)) {
    if (match[1] !== undefined) {
      strings.push(match[1]);
    } else if (match[2] !== undefined) {
      strings.push(match[2]);
    } else if (match[3] !== undefined) {
      const expr = match[3];
      if (expr.startsWith('`') && expr.endsWith('`')) {
        const inner = expr.slice(1, -1);
        // Strip `${...}` expressions (e.g. font variable names), extracting any string literals inside them.
        const withoutInterp = inner.replace(/\$\{([^}]*)\}/g, (_, sub) => {
          for (const lit of sub.matchAll(/["']([^"']+)["']/g)) strings.push(lit[1]);
          return ' ';
        });
        strings.push(withoutInterp);
      } else {
        for (const lit of expr.matchAll(/["']([^"']+)["']/g)) strings.push(lit[1]);
      }
    }
  }
  return strings;
}

const files = walkTsx(appRoot);
let total = 0;
let nonLayoutCount = 0;
const nonLayoutItems = [];

for (const file of files) {
  const rel = path.relative(repoRoot, file).replace(/\\/g, '/');
  const source = fs.readFileSync(file, 'utf8');
  for (const raw of extractClassStrings(source)) {
    for (const cls of raw.trim().split(/\s+/).filter(Boolean)) {
      total += 1;
      if (!LAYOUT_CLASS_RE.test(cls)) {
        nonLayoutCount += 1;
        nonLayoutItems.push({ file: rel, cls });
      }
    }
  }
}

const pct = total === 0 ? 0 : (nonLayoutCount / total) * 100;
console.log(`Files scanned: ${files.length}`);
console.log(`Classes counted: ${total}`);
console.log(`Non-layout: ${nonLayoutCount} (${pct.toFixed(1)} %)`);
if (nonLayoutItems.length > 0) {
  console.log('\nRemaining non-layout classes:');
  for (const item of nonLayoutItems) {
    console.log(`  ${item.file}: ${item.cls}`);
  }
}
