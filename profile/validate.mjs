import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(ROOT_DIR, 'cards');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const PREVIEW_PATH = path.join(ROOT_DIR, 'preview', 'index.html');

const REQUIRED_CARDS = [
  'header',
  'about',
  'stack',
  'stats',
  'languages',
  'streak',
  'projects-heading',
  'project-1',
  'project-2',
  'project-3',
  'project-4',
  'links',
  'link-github',
  'link-linkedin',
  'link-email',
  'link-website',
  'footer'
];

const FORBIDDEN_ACADEMIC_TERMS = [
  /\buniversity\b/i,
  /\bcollege\b/i,
  /\bschool\b/i,
  /\bgraduation\b/i,
  /\bundergraduate\b/i,
  /\bbachelor\b/i,
  /\bb\.?tech\b/i,
  /\bcgpa\b/i,
  /\bgpa\b/i,
  /\bsemester\b/i,
  /\bstudent\b/i
];

const SECRET_PATTERNS = [
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /gho_[A-Za-z0-9]{20,}/
];

async function main() {
  const errors = [];
  const warnings = [];

  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const readmeRaw = await fs.readFile(README_PATH, 'utf8');
  const previewRaw = await fs.readFile(PREVIEW_PATH, 'utf8');

  // 1. Check all required cards exist in both light and dark variants & are valid XML
  for (const base of REQUIRED_CARDS) {
    for (const mode of ['light', 'dark']) {
      const filePath = path.join(CARDS_DIR, `${base}-${mode}.svg`);
      let content;
      try {
        content = await fs.readFile(filePath, 'utf8');
      } catch {
        errors.push(`Missing SVG card: cards/${base}-${mode}.svg`);
        continue;
      }

      const xmlCheck = XMLValidator.validate(content);
      if (xmlCheck !== true) {
        errors.push(`Invalid XML in cards/${base}-${mode}.svg: ${xmlCheck.err?.msg || 'parse error'}`);
      }

      if (!content.includes('@keyframes')) {
        errors.push(`Missing CSS @keyframes animation in cards/${base}-${mode}.svg`);
      }

      if (!content.includes('prefers-reduced-motion')) {
        errors.push(`Missing prefers-reduced-motion support in cards/${base}-${mode}.svg`);
      }

      if (/<script[\s>]/i.test(content)) {
        errors.push(`Forbidden <script> tag inside SVG: cards/${base}-${mode}.svg`);
      }

      if (!content.includes('data:font/woff2;base64,')) {
        errors.push(`Missing embedded base64 JetBrains Mono font in cards/${base}-${mode}.svg`);
      }

      for (const pat of FORBIDDEN_ACADEMIC_TERMS) {
        if (pat.test(content)) {
          errors.push(`Forbidden academic term (${pat}) found in cards/${base}-${mode}.svg`);
        }
      }

      for (const pat of SECRET_PATTERNS) {
        if (pat.test(content)) {
          errors.push(`Potential secret/token pattern found in cards/${base}-${mode}.svg`);
        }
      }
    }
  }

  // 2. Check README references & layout
  const imgMatches = [...readmeRaw.matchAll(/srcset="(cards\/[^"]+)"|src="(cards\/[^"]+)"/g)];
  for (const m of imgMatches) {
    const rel = (m[1] || m[2]).split('?')[0];
    const target = path.join(ROOT_DIR, rel);
    try {
      await fs.access(target);
    } catch {
      errors.push(`Broken image reference in README.md: ${rel}`);
    }
  }

  if (!readmeRaw.includes('<picture>') || !readmeRaw.includes('prefers-color-scheme: dark')) {
    errors.push('README.md is missing <picture> with prefers-color-scheme media queries.');
  }

  if (/<script[\s>]/i.test(readmeRaw)) {
    errors.push('README.md contains forbidden <script> tag.');
  }

  // 3. Check config, README, preview for academic info or exposed secrets
  for (const [label, text] of [
    ['profile/config.json', configRaw],
    ['README.md', readmeRaw],
    ['preview/index.html', previewRaw]
  ]) {
    for (const pat of FORBIDDEN_ACADEMIC_TERMS) {
      if (pat.test(text)) {
        errors.push(`Forbidden academic term (${pat}) found in ${label}`);
      }
    }
    for (const pat of SECRET_PATTERNS) {
      if (pat.test(text)) {
        errors.push(`Potential secret/token pattern found in ${label}`);
      }
    }
  }

  // 4. Check no remote auto-commit/push GitHub workflow exists
  const workflowsDir = path.join(ROOT_DIR, '.github', 'workflows');
  try {
    const files = await fs.readdir(workflowsDir);
    if (files.length > 0) {
      warnings.push(`Found files in .github/workflows: ${files.join(', ')}`);
    }
  } catch {
    // No .github/workflows directory — expected
  }

  // 5. Check package.json has pinned dependencies (no ^ or ~)
  const pkg = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  for (const [dep, ver] of Object.entries(pkg.dependencies || {})) {
    if (/^[\^~]/.test(ver)) {
      errors.push(`Dependency "${dep}" is not exact-pinned: "${ver}"`);
    }
  }

  if (warnings.length > 0) {
    console.warn('[validate] Warnings:');
    warnings.forEach((w) => console.warn(`  - ${w}`));
  }

  if (errors.length > 0) {
    console.error('[validate] Validation FAILED:');
    errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }

  console.log(`[validate] All ${REQUIRED_CARDS.length * 2} SVG cards, README.md, config.json, preview, and dependencies passed validation!`);
}

main().catch((err) => {
  console.error('[validate] Unexpected error:', err);
  process.exit(1);
});
