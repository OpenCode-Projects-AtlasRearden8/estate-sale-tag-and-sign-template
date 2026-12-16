import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const TOP_LEVEL_PAGES = [
  'index.html',
  'tags.html',
  'signs.html',
  'bundles.html',
  'checklist.html',
  'sample-sale.html'
];

const SAMPLE_PAGES = [
  'samples/sample-tags.html',
  'samples/sample-signs.html',
  'samples/sample-bundles.html',
  'samples/sample-checklist.html'
];

const HTML_PAGES = [...TOP_LEVEL_PAGES, ...SAMPLE_PAGES];

const TASK_FIELDS = Array.from({ length: 10 }, (_, index) => `task-${index + 1}`);

const BUILDER_PAGES = [
  {
    file: 'tags.html',
    collection: 'tags',
    storageKey: 'estate-sale-kit:tags:v1',
    templateId: 'tag-template',
    gridClass: 'tag-grid',
    cardClass: 'tag-card',
    noun: 'tag',
    primaryField: 'item',
    sampleCount: 8,
    textFields: ['category', 'lot', 'item', 'price', 'note'],
    checkboxFields: []
  },
  {
    file: 'signs.html',
    collection: 'signs',
    storageKey: 'estate-sale-kit:signs:v1',
    templateId: 'sign-template',
    gridClass: 'sign-grid',
    cardClass: 'sign-card',
    noun: 'category sign',
    primaryField: 'name',
    sampleCount: 6,
    textFields: ['code', 'name', 'range', 'includes', 'note'],
    checkboxFields: []
  },
  {
    file: 'bundles.html',
    collection: 'bundles',
    storageKey: 'estate-sale-kit:bundles:v1',
    templateId: 'bundle-template',
    gridClass: 'bundle-grid',
    cardClass: 'bundle-card',
    noun: 'bundle label',
    primaryField: 'name',
    sampleCount: 4,
    textFields: ['price', 'code', 'name', 'contents', 'note'],
    checkboxFields: []
  },
  {
    file: 'checklist.html',
    collection: 'checklist',
    storageKey: 'estate-sale-kit:checklist:v1',
    templateId: 'room-template',
    gridClass: 'checklist-grid',
    cardClass: 'room-card',
    noun: 'room checklist',
    primaryField: 'room',
    sampleCount: 4,
    textFields: ['code', 'room', 'lead', 'goal', 'note'],
    checkboxFields: TASK_FIELDS
  }
];

const SAMPLE_SHEETS = [
  { file: 'samples/sample-tags.html', gridClass: 'tag-grid', cardClass: 'tag-card', count: 8, builder: '../tags.html' },
  { file: 'samples/sample-signs.html', gridClass: 'sign-grid', cardClass: 'sign-card', count: 6, builder: '../signs.html' },
  { file: 'samples/sample-bundles.html', gridClass: 'bundle-grid', cardClass: 'bundle-card', count: 4, builder: '../bundles.html' },
  { file: 'samples/sample-checklist.html', gridClass: 'checklist-grid', cardClass: 'room-card', count: 4, builder: '../checklist.html' }
];

function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), 'utf8');
}

function exists(relativePath) {
  return existsSync(join(ROOT, relativePath));
}

function parseAttrs(source = '') {
  const attrs = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = pattern.exec(source))) {
    if (match[1] === '/') {
      continue;
    }
    attrs[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

function findTags(html, tagName) {
  const pattern = new RegExp(`<${tagName}\\b([^>]*)>`, 'gi');
  const tags = [];
  let match;
  while ((match = pattern.exec(html))) {
    tags.push({
      name: tagName,
      attrs: parseAttrs(match[1]),
      raw: match[0],
      index: match.index,
      openEnd: match.index + match[0].length
    });
  }
  return tags;
}

function allOpenTags(html) {
  const pattern = /<([a-z][a-z0-9-]*)\b([^>]*)>/gi;
  const tags = [];
  let match;
  while ((match = pattern.exec(html))) {
    tags.push({
      name: match[1].toLowerCase(),
      attrs: parseAttrs(match[2]),
      raw: match[0],
      index: match.index,
      openEnd: match.index + match[0].length
    });
  }
  return tags;
}

function hasClass(attrs, className) {
  return (attrs.class || '').split(/\s+/).includes(className);
}

function extractBalanced(html, tagName, tag) {
  const pattern = new RegExp(`<(/?)${tagName}\\b[^>]*>`, 'gi');
  pattern.lastIndex = tag.openEnd;
  let depth = 1;
  let match;
  while ((match = pattern.exec(html))) {
    if (match[1]) {
      depth -= 1;
      if (depth === 0) {
        return {
          inner: html.slice(tag.openEnd, match.index),
          outer: html.slice(tag.index, pattern.lastIndex),
          end: pattern.lastIndex
        };
      }
    } else if (!match[0].endsWith('/>')) {
      depth += 1;
    }
  }
  throw new Error(`Unclosed <${tagName}> near index ${tag.index}`);
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(value) {
  return decodeEntities(value.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function findGrid(html, predicate) {
  const gridTag = findTags(html, 'div').find((tag) => hasClass(tag.attrs, 'print-grid') && predicate(tag.attrs));
  assert.ok(gridTag, 'Expected a print-grid element');
  return { tag: gridTag, ...extractBalanced(html, 'div', gridTag) };
}

function getTopLevelItems(gridHtml) {
  return findTags(gridHtml, 'div')
    .filter((tag) => hasClass(tag.attrs, 'print-item'))
    .map((tag) => ({ tag, ...extractBalanced(gridHtml, 'div', tag) }));
}

function getFields(itemHtml) {
  const pattern = /<([a-z][a-z0-9-]*)\b([^>]*\bdata-field="[^"]+"[^>]*)>/gi;
  const fields = [];
  let match;
  while ((match = pattern.exec(itemHtml))) {
    const attrs = parseAttrs(match[2]);
    fields.push({
      tagName: match[1].toLowerCase(),
      attrs,
      raw: match[0],
      index: match.index,
      openEnd: match.index + match[0].length
    });
  }
  return fields;
}

function fieldText(itemHtml, field) {
  const { inner } = extractBalanced(itemHtml, field.tagName, field);
  return stripTags(inner);
}

function getTemplate(html, id) {
  const tag = findTags(html, 'template').find((candidate) => candidate.attrs.id === id);
  assert.ok(tag, `Expected template #${id}`);
  return { tag, ...extractBalanced(html, 'template', tag) };
}

function assertNoPlaceholders(source, label) {
  const blocked = [
    /\bTODO\b/,
    /\bFIXME\b/,
    /\bTBD\b/,
    /lorem ipsum/i,
    /placeholder/i,
    /coming soon/i,
    /href="#"/i,
    /example\.com/i,
    /javascript:/i
  ];
  blocked.forEach((pattern) => {
    assert.doesNotMatch(source, pattern, `${label} contains blocked placeholder-like content: ${pattern}`);
  });
}

test('idea gate is complete and verdict is BUILD', () => {
  const idea = read('idea.md').trimEnd();
  const lines = idea.split(/\r?\n/);
  assert.equal(lines.length, 6, 'idea.md should contain five labeled lines plus the verdict line');
  const labels = ['Problem: ', 'Who: ', 'Today: ', 'Alternatives: ', 'Why this wins: '];
  labels.forEach((label, index) => {
    assert.ok(lines[index].startsWith(label), `Line ${index + 1} should start with "${label}"`);
    assert.ok(lines[index].slice(label.length).trim().length >= 40, `Line ${index + 1} needs concrete detail`);
  });
  assert.match(lines[0], /estate sale|household items/i);
  assert.match(lines[3], /\(1\).+\(2\)/);
  assert.equal(lines[5], 'VERDICT: BUILD');
});

test('required project files exist', () => {
  const required = [
    'idea.md',
    'README.md',
    'LICENSE',
    'STATUS.md',
    'package.json',
    'css/styles.css',
    'js/app.js',
    'tests/site.test.mjs',
    ...HTML_PAGES
  ];
  required.forEach((file) => {
    assert.ok(exists(file), `Missing required file: ${file}`);
  });
});

test('LICENSE is MIT with the exact Asdale Dynamics copyright line', () => {
  const license = read('LICENSE');
  assert.ok(license.startsWith('MIT License\n\n'));
  const copyrightLines = license.split(/\r?\n/).filter((line) => line.startsWith('Copyright'));
  assert.deepEqual(copyrightLines, ['Copyright (c) 2026 Asdale Dynamics, LLC']);
  assert.match(license, /Permission is hereby granted, free of charge/);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/);
});

test('README has a Usage section with copy-paste commands, credit, and working local links', () => {
  const readme = read('README.md');
  assert.match(readme, /^## Usage$/m, 'README needs an exact "## Usage" section');
  assert.match(readme, /Asdale Dynamics, LLC/);
  assert.match(readme, /MIT License/);

  const codeBlocks = [...readme.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((match) => match[1]);
  const code = codeBlocks.join('\n');
  for (const command of ['python3 -m http.server 8000', 'npm test', 'node --test']) {
    assert.ok(code.includes(command), `README Usage code blocks should include: ${command}`);
  }

  const links = [...readme.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((match) => match[1]);
  links.forEach((target) => {
    if (/^(https?:|#)/.test(target)) {
      return;
    }
    const filePart = target.split('#')[0];
    assert.ok(exists(filePart), `README local link target missing: ${target}`);
  });

  const remote = [...readme.matchAll(/https?:\/\/[^\s>)]+/g)].map((match) => match[0]);
  remote.forEach((url) => {
    assert.ok(url.startsWith('http://localhost'), `README should not link to external sites: ${url}`);
  });
});

test('package.json declares a dependency-free offline test command', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts?.test, 'node --test');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.match(pkg.author, /Asdale Dynamics, LLC/);
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

for (const file of HTML_PAGES) {
  test(`${file}: document structure, accessibility landmarks, and local-only assets`, () => {
    const html = read(file);
    const inSamples = file.startsWith('samples/');
    const assetPrefix = inSamples ? '../' : '';

    assert.match(html, /^<!DOCTYPE html>/i);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<meta charset="utf-8">/);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);

    const metas = findTags(html, 'meta');
    const description = metas.find((tag) => tag.attrs.name === 'description');
    assert.ok(description && description.attrs.content.length >= 40, 'Meta description must be specific');

    const title = html.match(/<title>([\s\S]*?)<\/title>/);
    assert.ok(title && stripTags(title[1]).length >= 10, 'Title must be present');

    const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
    assert.equal(h1Matches.length, 1, 'Each page needs exactly one h1');
    assert.ok(stripTags(h1Matches[0][1]).length >= 3, 'h1 must have readable text');

    const mains = findTags(html, 'main');
    assert.equal(mains.length, 1, 'Each page needs exactly one main');
    assert.equal(mains[0].attrs.id, 'main');
    assert.equal(mains[0].attrs.tabindex, '-1');

    const skipLink = findTags(html, 'a').find((tag) => hasClass(tag.attrs, 'skip-link'));
    assert.ok(skipLink, 'Each page needs a skip link');
    assert.equal(skipLink.attrs.href, '#main');

    const headers = findTags(html, 'header');
    assert.ok(headers.some((tag) => hasClass(tag.attrs, 'site-header')), 'Missing site header');
    assert.ok(findTags(html, 'footer').some((tag) => hasClass(tag.attrs, 'site-footer')), 'Missing site footer');

    const navs = findTags(html, 'nav');
    assert.ok(navs.length >= 1);
    navs.forEach((nav) => assert.ok((nav.attrs['aria-label'] || '').length > 0, 'Each nav needs an aria-label'));

    const current = allOpenTags(html).filter((tag) => 'aria-current' in tag.attrs);
    assert.equal(current.length, 1, 'Exactly one nav link should be current');
    assert.equal(current[0].attrs['aria-current'], 'page');

    const stylesheets = findTags(html, 'link').filter((tag) => (tag.attrs.rel || '').split(/\s+/).includes('stylesheet'));
    assert.equal(stylesheets.length, 1, 'Exactly one local stylesheet expected');
    assert.equal(stylesheets[0].attrs.href, `${assetPrefix}css/styles.css`);

    const scripts = findTags(html, 'script');
    assert.equal(scripts.length, 1, 'Exactly one local script expected');
    assert.equal(scripts[0].attrs.src, `${assetPrefix}js/app.js`);
    assert.ok('defer' in scripts[0].attrs, 'Script should be deferred');
    assert.equal([...html.matchAll(/<\/script>/gi)].length, 1, 'No inline scripts expected');

    allOpenTags(html).forEach((tag) => {
      Object.keys(tag.attrs).forEach((name) => {
        assert.ok(!name.startsWith('on'), `Inline event handler not allowed: ${tag.raw}`);
        assert.notEqual(name, 'style', `Inline style attribute not allowed: ${tag.raw}`);
      });
      for (const name of ['href', 'src', 'action', 'poster', 'data']) {
        const value = tag.attrs[name];
        if (value && /^(https?:)?\/\//i.test(value)) {
          assert.fail(`External resource or link not allowed in ${file}: ${value}`);
        }
      }
    });

    const images = findTags(html, 'img');
    images.forEach((image) => assert.ok((image.attrs.alt || '').length > 0, 'Images need alt text'));

    const balanceTags = ['div', 'section', 'article', 'header', 'footer', 'main', 'nav', 'label', 'template', 'ul', 'ol', 'li', 'p', 'h1', 'h2', 'h3', 'a', 'button', 'span', 'time', 'aside', 'svg'];
    balanceTags.forEach((tagName) => {
      const opens = [...html.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))].length;
      const closes = [...html.matchAll(new RegExp(`</${tagName}>`, 'gi'))].length;
      assert.equal(opens, closes, `Unbalanced <${tagName}> tags in ${file}`);
    });

    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, 'IDs should be unique within a page');

    allOpenTags(html).forEach((tag) => {
      for (const attrName of ['aria-labelledby', 'aria-describedby']) {
        const value = tag.attrs[attrName];
        if (!value) {
          continue;
        }
        value.split(/\s+/).forEach((id) => {
          assert.ok(ids.includes(id), `${attrName} references missing id "${id}" in ${file}`);
        });
      }
    });

    assertNoPlaceholders(html, file);
  });
}

test('all internal links, fragments, assets, and script references resolve locally', () => {
  HTML_PAGES.forEach((file) => {
    const html = read(file);
    const fromDir = dirname(join(ROOT, file));
    const idCache = new Map();

    const checkTarget = (rawTarget, context) => {
      if (!rawTarget) {
        return;
      }
      assert.ok(!/^(https?:)?\/\//i.test(rawTarget), `${file}: external link not allowed (${context}): ${rawTarget}`);
      assert.ok(!/^(mailto:|tel:|data:|javascript:)/i.test(rawTarget), `${file}: unsupported link scheme (${context}): ${rawTarget}`);
      const hashIndex = rawTarget.indexOf('#');
      const rawPath = (hashIndex >= 0 ? rawTarget.slice(0, hashIndex) : rawTarget).split('?')[0];
      const fragment = hashIndex >= 0 ? decodeURIComponent(rawTarget.slice(hashIndex + 1)) : '';
      const targetPath = rawPath ? resolve(fromDir, decodeURIComponent(rawPath)) : resolve(ROOT, file);
      const targetRelative = relative(ROOT, targetPath);
      assert.ok(targetRelative && !targetRelative.startsWith('..') && !targetRelative.startsWith(sep), `${file}: link escapes project (${context}): ${rawTarget}`);
      assert.ok(exists(targetRelative), `${file}: link target missing (${context}): ${rawTarget}`);
      if (fragment) {
        assert.ok(targetRelative.endsWith('.html'), `${file}: fragment target must be an HTML page (${context}): ${rawTarget}`);
        if (!idCache.has(targetRelative)) {
          idCache.set(targetRelative, new Set([...read(targetRelative).matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])));
        }
        assert.ok(idCache.get(targetRelative).has(fragment), `${file}: missing fragment #${fragment} in ${targetRelative}`);
      }
    };

    for (const tag of findTags(html, 'a')) {
      assert.ok(tag.attrs.href, `${file}: anchor is missing href`);
      checkTarget(tag.attrs.href, 'anchor');
    }
    for (const tag of findTags(html, 'link')) {
      checkTarget(tag.attrs.href, 'link');
    }
    for (const tag of findTags(html, 'script')) {
      checkTarget(tag.attrs.src, 'script');
    }
    for (const tag of findTags(html, 'img')) {
      checkTarget(tag.attrs.src, 'image');
    }
  });
});

for (const config of BUILDER_PAGES) {
  test(`${config.file}: editable ${config.collection} sheet, samples, and template are complete`, () => {
    const html = read(config.file);
    const main = findTags(html, 'main')[0];
    assert.ok('data-sheet-root' in main.attrs, 'Builder main needs data-sheet-root');

    const grid = findGrid(html, (attrs) => attrs['data-collection'] === config.collection);
    assert.ok(hasClass(grid.tag.attrs, config.gridClass), `Grid needs class ${config.gridClass}`);
    assert.equal(grid.tag.attrs['data-storage-key'], config.storageKey);
    assert.equal(grid.tag.attrs['data-noun'], config.noun);
    assert.equal(grid.tag.attrs['data-template'], config.templateId);

    const items = getTopLevelItems(grid.inner);
    assert.equal(items.length, config.sampleCount, `Expected ${config.sampleCount} sample cards`);

    const expectedFields = [...config.textFields, ...config.checkboxFields].sort();

    for (const item of items) {
      assert.ok(item.outer.includes(`print-card ${config.cardClass}`), 'Each item needs its print card');

      const fields = getFields(item.inner);
      const names = fields.map((field) => field.attrs['data-field']);
      assert.equal(new Set(names).size, names.length, 'Field names must be unique within a card');
      assert.deepEqual([...names].sort(), expectedFields, 'Card fields do not match the expected schema');

      for (const field of fields) {
        const name = field.attrs['data-field'];
        if (config.checkboxFields.includes(name)) {
          assert.equal(field.tagName, 'input');
          assert.equal(field.attrs.type, 'checkbox');
        } else {
          assert.ok((field.attrs['aria-label'] || '').length > 0, `Field ${name} needs an aria-label`);
          assert.equal(field.attrs.contenteditable, 'true', `Field ${name} should be editable`);
          assert.equal(field.attrs.role, 'textbox');
          assert.equal(field.attrs['aria-multiline'], 'false');
          assert.ok(fieldText(item.inner, field).length > 0, `Sample field ${name} should have real content`);
        }
      }

      const actions = findTags(item.inner, 'button').map((button) => button.attrs['data-action']);
      assert.ok(actions.includes('duplicate') && actions.includes('remove'), 'Each card needs Duplicate and Remove buttons');

      const removeButton = findTags(item.inner, 'button').find((button) => button.attrs['data-action'] === 'remove');
      const primaryField = fields.find((field) => field.attrs['data-field'] === config.primaryField);
      const primaryValue = fieldText(item.inner, primaryField);
      assert.ok(removeButton.attrs['aria-label'].includes(primaryValue), 'Remove button should name the card in its label');

      if (config.checkboxFields.length > 0) {
        const taskLabels = findTags(item.inner, 'label').filter((label) => hasClass(label.attrs, 'task'));
        assert.equal(taskLabels.length, config.checkboxFields.length, 'Every room should have ten labeled tasks');
        taskLabels.forEach((label) => {
          const { inner } = extractBalanced(item.inner, 'label', label);
          assert.equal(findTags(inner, 'input').length, 1, 'Each task label should wrap one checkbox');
          assert.ok(stripTags(inner).length > 12, 'Each task label needs readable text');
        });
      }
    }

    if (config.checkboxFields.length > 0) {
      const checkedCount = items.reduce((sum, item) => sum + findTags(item.inner, 'input').filter((input) => 'checked' in input.attrs).length, 0);
      assert.ok(checkedCount > 0 && checkedCount < items.length * config.checkboxFields.length, 'Sample checklist should show realistic partial progress');
    }

    const template = getTemplate(html, config.templateId);
    assert.equal(template.tag.attrs['data-primary-field'], config.primaryField);
    const templateItems = getTopLevelItems(template.inner);
    assert.equal(templateItems.length, 1, 'Template should hold exactly one card');
    const templateItem = templateItems[0];
    assert.ok(templateItem.outer.includes(`print-card ${config.cardClass}`));

    const templateFields = getFields(templateItem.inner);
    const templateNames = templateFields.map((field) => field.attrs['data-field']);
    assert.equal(new Set(templateNames).size, templateNames.length);
    assert.deepEqual([...templateNames].sort(), expectedFields, 'Template fields do not match the expected schema');

    for (const field of templateFields) {
      const name = field.attrs['data-field'];
      if (config.checkboxFields.includes(name)) {
        assert.equal(field.tagName, 'input');
        assert.equal(field.attrs.type, 'checkbox');
        assert.ok(!('checked' in field.attrs), 'New room checklists should start with empty checkboxes');
      } else {
        assert.equal(field.attrs.contenteditable, 'true');
        assert.equal(field.attrs.role, 'textbox');
        assert.ok((field.attrs['aria-label'] || '').length > 0);
        assert.equal(fieldText(templateItem.inner, field), '', `Template field ${name} must start blank`);
      }
    }

    if (config.checkboxFields.length > 0) {
      const taskLabels = findTags(templateItem.inner, 'label').filter((label) => hasClass(label.attrs, 'task'));
      assert.equal(taskLabels.length, config.checkboxFields.length, 'Template needs all ten task labels');
    }

    const actionButtons = allOpenTags(html)
      .filter((tag) => tag.name === 'button' && tag.attrs['data-action'])
      .map((tag) => tag.attrs['data-action']);
    for (const action of ['print', 'add', 'clear', 'reset', 'duplicate', 'remove']) {
      assert.ok(actionButtons.includes(action), `Missing action button: ${action}`);
    }
    assert.ok(actionButtons.includes('add'), 'Missing add action');

    const status = allOpenTags(html).find((tag) => 'data-status' in tag.attrs);
    assert.ok(status, 'Missing save status region');
    assert.equal(status.attrs.role, 'status');
    assert.equal(status.attrs['aria-live'], 'polite');

    const emptyState = allOpenTags(html).find((tag) => 'data-empty-state' in tag.attrs);
    assert.ok(emptyState, 'Missing empty-state message');
    assert.ok('hidden' in emptyState.attrs, 'Empty-state message should start hidden');
    assert.ok(stripTags(html).includes(config.noun), 'Page should use its own item noun');
  });
}

test('builder pages use unique storage keys', () => {
  const keys = BUILDER_PAGES.map((config) => config.storageKey);
  assert.equal(new Set(keys).size, keys.length);
});

for (const config of SAMPLE_SHEETS) {
  test(`${config.file}: printable sample sheet has ${config.count} finished cards and no editing controls`, () => {
    const html = read(config.file);
    const grid = findGrid(html, (attrs) => hasClass(attrs, config.gridClass) && !('data-collection' in attrs));
    assert.ok(hasClass(grid.tag.attrs, config.gridClass));
    assert.ok(!('data-collection' in grid.tag.attrs), 'Sample sheets should be static, not editable collections');

    const items = getTopLevelItems(grid.inner);
    assert.equal(items.length, config.count, `Expected ${config.count} sample cards`);

    items.forEach((item) => {
      assert.ok(item.outer.includes(`print-card ${config.cardClass}`), 'Each sample card needs its print card class');
      assert.equal(findTags(item.inner, 'button').length, 0, 'Sample cards should not include edit buttons');
      assert.equal(findTags(item.inner, 'input').filter((input) => input.attrs.contenteditable).length, 0);
    });

    assert.ok(!/contenteditable/i.test(grid.outer), 'Sample sheets must not be contenteditable');
    assert.ok(!/data-field/i.test(grid.outer), 'Sample sheets should not carry collection field hooks');

    const printButton = findTags(html, 'button').find((button) => button.attrs['data-action'] === 'print');
    assert.ok(printButton, 'Sample sheet needs a print button');
    assert.ok(stripTags(html).includes('Print this sheet'));

    const links = findTags(html, 'a').map((link) => link.attrs.href);
    assert.ok(links.includes(config.builder), `Sample sheet should link to ${config.builder}`);
    assert.ok(links.includes('../sample-sale.html'), 'Sample sheet should link back to the sample sale');

    if (config.cardClass === 'room-card') {
      const inputs = findTags(grid.outer, 'input').filter((input) => input.attrs.type === 'checkbox');
      assert.equal(inputs.length, config.count * 10, 'Each sample room should have ten checkboxes');
      inputs.forEach((input) => assert.ok('disabled' in input.attrs, 'Sample checkboxes should be non-editable'));
      assert.ok(inputs.some((input) => 'checked' in input.attrs), 'Sample rooms should show completed steps');
    }

    assertNoPlaceholders(html, config.file);
  });
}

test('sample sale page previews all four sheet types and explains the fictional sale', () => {
  const html = read('sample-sale.html');
  const classes = allOpenTags(html).flatMap((tag) => (tag.attrs.class || '').split(/\s+/));
  for (const className of ['tag-card', 'sign-card', 'bundle-card', 'room-card']) {
    assert.ok(classes.includes(className), `Sample sale should preview .${className}`);
  }
  assert.match(html, /fictional/i);
  assert.match(html, /Cedar House/);
  assert.ok(html.includes('samples/sample-tags.html'));
  assert.ok(html.includes('samples/sample-signs.html'));
  assert.ok(html.includes('samples/sample-bundles.html'));
  assert.ok(html.includes('samples/sample-checklist.html'));
  assert.ok(html.includes('samples/sample-checklist.html'));
});

test('home page links to every builder page and every printable sample', () => {
  const html = read('index.html');
  const hrefs = findTags(html, 'a').map((tag) => tag.attrs.href);
  for (const target of ['tags.html', 'signs.html', 'bundles.html', 'checklist.html', 'sample-sale.html', 'samples/sample-tags.html']) {
    assert.ok(hrefs.includes(target), `Home page should link to ${target}`);
  }
});

test('print stylesheet defines letter pages, print hiding, cut lines, and page-break-safe cards', () => {
  const css = read('css/styles.css');
  assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, 'CSS braces should balance');
  assert.ok(!/@import\b/.test(css), 'CSS must not use @import');
  assert.ok(!/url\(/i.test(css), 'CSS must not load external or image URL resources');
  assert.ok(!/https?:\/\//i.test(css), 'CSS must not contain remote URLs');

  const pageRule = css.match(/@page\s*\{([^}]*)\}/);
  assert.ok(pageRule, 'Missing @page rule');
  assert.match(pageRule[1], /size:\s*letter portrait;/);
  assert.match(pageRule[1], /margin:\s*0\.4in;/);

  const printMatch = /@media print\s*\{/.exec(css);
  assert.ok(printMatch, 'Missing @media print block');
  let depth = 0;
  let endIndex = -1;
  for (let index = printMatch.index; index < css.length; index += 1) {
    if (css[index] === '{') {
      depth += 1;
    } else if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        endIndex = index + 1;
        break;
      }
    }
  }
  assert.ok(endIndex > 0, 'Print media block should close');
  const printCss = css.slice(printMatch.index, endIndex);

  for (const selector of ['.no-print', '.site-header', '.site-footer', '.toolbar', '.item-actions', '.empty-state', '.sample-sheet-toolbar']) {
    assert.ok(printCss.includes(selector), `Print CSS should account for ${selector}`);
  }
  assert.match(printCss, /display:\s*none\s*!important;/);
  assert.ok(printCss.includes('break-inside: avoid;'));
  assert.ok(printCss.includes('page-break-inside: avoid;'));
  assert.ok(printCss.includes('-webkit-print-color-adjust: exact;'));
  assert.ok(printCss.includes('print-color-adjust: exact;'));
  assert.ok(printCss.includes('@page') === false, 'The @page rule should live at top level');
  assert.ok(printCss.includes('background: #ffffff !important;'));
  assert.ok(printCss.includes('content: none !important;'), 'Empty-field hints must be hidden in print');

  for (const size of ['height: 2.38in;', 'height: 4.9in;', 'height: 2.34in;', 'height: 4.92in;']) {
    assert.ok(printCss.includes(size), `Print card height missing: ${size}`);
  }
  for (const selector of ['.tag-grid .print-card', '.sign-grid .print-card', '.bundle-grid .print-card', '.checklist-grid .print-card']) {
    assert.ok(printCss.includes(selector), `Print card layout missing: ${selector}`);
  }

  assert.ok(css.includes(':focus-visible'), 'Screen styles need a visible focus indicator');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Reduced-motion support is required');
  assert.ok(css.includes('.skip-link:focus'), 'Skip link should become visible on focus');
  assert.ok(css.includes('[contenteditable="true"]:empty::before'), 'Empty editable fields need visible screen hints');
  assert.ok(css.includes('@media screen'), 'Empty-field hints should be screen-only');
});

test('JavaScript parses cleanly and stays local, dependency-free, and storage-based', () => {
  const js = read('js/app.js');
  const syntax = spawnSync(process.execPath, ['--check', join(ROOT, 'js/app.js')], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, `node --check failed: ${syntax.stderr}`);

  assert.ok(!/https?:\/\//i.test(js), 'JavaScript must not contain remote URLs');
  for (const pattern of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /new WebSocket/, /\beval\s*\(/, /new Function\s*\(/]) {
    assert.doesNotMatch(js, pattern, `Unexpected network or dynamic-code API: ${pattern}`);
  }

  for (const token of [
    "data-storage-key",
    "localStorage",
    "beforeprint",
    "pagehide",
    "visibilitychange",
    "contenteditable",
    "clipboardData",
    "prefers-reduced-motion",
    "window.print",
    "data-action",
    "data-empty-state",
    "data-status"
  ]) {
    assert.ok(js.includes(token), `JavaScript should implement ${token}`);
  }
});

test('HTML, CSS, JS, README, and idea files contain no placeholder or stub markers', () => {
  const files = [
    ...HTML_PAGES,
    'css/styles.css',
    'js/app.js',
    'README.md',
    'idea.md',
    'LICENSE',
    'package.json'
  ];
  files.forEach((file) => assertNoPlaceholders(read(file), file));
});

test('no secrets, tokens, or personal data patterns appear in project source files', () => {
  const files = [...HTML_PAGES, 'css/styles.css', 'js/app.js', 'README.md', 'idea.md', 'package.json', 'tests/site.test.mjs'];
  const patterns = [
    /AKIA[0-9A-Z]{16}/,
    /sk-[A-Za-z0-9]{20,}/,
    /ghp_[A-Za-z0-9]{20,}/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
  ];
  files.forEach((file) => {
    const text = read(file);
    patterns.forEach((pattern) => {
      assert.doesNotMatch(text, pattern, `${file} appears to contain a secret or email address: ${pattern}`);
    });
  });
});
