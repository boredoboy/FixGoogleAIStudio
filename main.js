const { app, BrowserWindow, ipcMain, dialog, clipboard, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { marked } = require('marked');
const hljs = require('highlight.js');

const LANG_ALIASES = {
  py: 'python',
  py3: 'python',
  python3: 'python',
  js: 'javascript',
  node: 'javascript',
  nodejs: 'javascript',
  ts: 'typescript',
  gd: 'gdscript',
  godot: 'gdscript',
  'c#': 'csharp',
  cs: 'csharp',
  'c++': 'cpp',
  'f#': 'fsharp',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  fish: 'bash',
  pwsh: 'powershell',
  ps1: 'powershell',
  yml: 'yaml',
  md: 'markdown',
  golang: 'go',
  rs: 'rust',
  kt: 'kotlin',
  rb: 'ruby',
  pl: 'perl',
  jl: 'julia',
  hs: 'haskell',
  ex: 'elixir',
  sol: 'solidity',
  dos: 'bat',
  batch: 'bat',
  cmd: 'bat',
  htm: 'html',
  gql: 'graphql',
  dotenv: 'env',
};

// Язык подсветки для highlight.js (учитывая, что GDScript/шейдеры подсвечиваются через близкие грамматики)
const HLJS_LANG_MAP = {
  javascript: 'javascript',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  typescript: 'typescript',
  ts: 'typescript',
  tsx: 'typescript',
  python: 'python',
  gdscript: 'python',
  gd: 'python',
  gdshader: 'glsl',
  shader: 'glsl',
  wgsl: 'glsl',
  hlsl: 'glsl',
  glsl: 'glsl',
  tscn: 'ini',
  tres: 'ini',
  'godot-project': 'ini',
  toml: 'ini',
  cfg: 'ini',
  conf: 'ini',
  env: 'ini',
  bash: 'bash',
  powershell: 'powershell',
  bat: 'dos',
  yaml: 'yaml',
  markdown: 'markdown',
  csharp: 'csharp',
  cpp: 'cpp',
  c: 'c',
  h: 'c',
  hpp: 'cpp',
  rust: 'rust',
  go: 'go',
  java: 'java',
  kotlin: 'kotlin',
  kts: 'kotlin',
  swift: 'swift',
  dart: 'dart',
  lua: 'lua',
  luau: 'lua',
  php: 'php',
  ruby: 'ruby',
  perl: 'perl',
  r: 'r',
  julia: 'julia',
  elixir: 'elixir',
  haskell: 'haskell',
  scala: 'scala',
  sql: 'sql',
  json: 'json',
  jsonc: 'json',
  html: 'xml',
  xml: 'xml',
  svg: 'xml',
  vue: 'xml',
  svelte: 'xml',
  astro: 'xml',
  css: 'css',
  scss: 'scss',
  sass: 'scss',
  less: 'less',
  dockerfile: 'dockerfile',
  makefile: 'makefile',
  cmake: 'cmake',
  graphql: 'graphql',
  protobuf: 'protobuf',
  proto: 'protobuf',
  tex: 'latex',
  latex: 'latex',
  txt: 'plaintext',
  text: 'plaintext',
};

const EXT_BY_LANG = {
  python: 'py',
  py: 'py',
  pyw: 'pyw',
  ipynb: 'ipynb',
  gdscript: 'gd',
  gd: 'gd',
  godot: 'gd',
  gdshader: 'gdshader',
  shader: 'shader',
  tscn: 'tscn',
  tres: 'tres',
  javascript: 'js',
  js: 'js',
  mjs: 'mjs',
  cjs: 'cjs',
  jsx: 'jsx',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  html: 'html',
  htm: 'html',
  xml: 'xml',
  svg: 'svg',
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  styl: 'styl',
  vue: 'vue',
  svelte: 'svelte',
  astro: 'astro',
  pug: 'pug',
  ejs: 'ejs',
  hbs: 'hbs',
  handlebars: 'hbs',
  json: 'json',
  jsonc: 'jsonc',
  json5: 'json5',
  yaml: 'yml',
  yml: 'yml',
  toml: 'toml',
  ini: 'ini',
  cfg: 'cfg',
  conf: 'conf',
  properties: 'properties',
  sql: 'sql',
  prisma: 'prisma',
  graphql: 'graphql',
  gql: 'graphql',
  proto: 'proto',
  protobuf: 'proto',
  bash: 'sh',
  sh: 'sh',
  zsh: 'sh',
  fish: 'fish',
  shell: 'sh',
  powershell: 'ps1',
  ps1: 'ps1',
  bat: 'bat',
  cmd: 'cmd',
  vbs: 'vbs',
  c: 'c',
  h: 'h',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'hpp',
  hh: 'hpp',
  csharp: 'cs',
  cs: 'cs',
  fsharp: 'fs',
  fs: 'fs',
  rust: 'rs',
  rs: 'rs',
  go: 'go',
  java: 'java',
  kotlin: 'kt',
  kt: 'kt',
  kts: 'kts',
  groovy: 'groovy',
  gradle: 'gradle',
  scala: 'scala',
  swift: 'swift',
  objc: 'm',
  objectivec: 'm',
  mm: 'mm',
  dart: 'dart',
  lua: 'lua',
  luau: 'luau',
  php: 'php',
  ruby: 'rb',
  rb: 'rb',
  perl: 'pl',
  pl: 'pl',
  r: 'r',
  julia: 'jl',
  jl: 'jl',
  zig: 'zig',
  nim: 'nim',
  v: 'v',
  d: 'd',
  crystal: 'cr',
  cr: 'cr',
  elixir: 'ex',
  ex: 'ex',
  exs: 'exs',
  erlang: 'erl',
  erl: 'erl',
  clojure: 'clj',
  clj: 'clj',
  haskell: 'hs',
  hs: 'hs',
  ocaml: 'ml',
  ml: 'ml',
  pascal: 'pas',
  delphi: 'pas',
  fortran: 'f90',
  f90: 'f90',
  cobol: 'cob',
  vb: 'vb',
  vbnet: 'vb',
  asm: 'asm',
  nasm: 'asm',
  wat: 'wat',
  wasm: 'wat',
  glsl: 'glsl',
  hlsl: 'hlsl',
  wgsl: 'wgsl',
  solidity: 'sol',
  sol: 'sol',
  move: 'move',
  cairo: 'cairo',
  tf: 'tf',
  hcl: 'tf',
  nix: 'nix',
  tex: 'tex',
  latex: 'tex',
  rst: 'rst',
  markdown: 'md',
  md: 'md',
  csv: 'csv',
  tsv: 'tsv',
  diff: 'diff',
  patch: 'patch',
  log: 'log',
  txt: 'txt',
  text: 'txt',
};

const SPECIAL_FILENAMES_BY_LANG = {
  dockerfile: 'Dockerfile',
  docker: 'Dockerfile',
  makefile: 'Makefile',
  cmake: 'CMakeLists.txt',
  gitignore: '.gitignore',
  dockerignore: '.dockerignore',
  env: '.env',
  dotenv: '.env',
  'godot-project': 'project.godot',
};

const SPECIAL_EXACT_NAMES = new Set([
  'dockerfile', 'makefile', 'cmakelists.txt', 'procfile', 'vagrantfile',
  '.gitignore', '.gitattributes', '.dockerignore', '.env', '.env.local',
  '.env.example', '.eslintrc', '.prettierrc', 'requirements.txt',
  'package.json', 'tsconfig.json', 'cargo.toml', 'go.mod', 'go.sum',
  'pubspec.yaml', 'project.godot', 'export_presets.cfg',
]);

const KNOWN_EXT_REGEX_PART = 'py|pyw|ipynb|gd|gdshader|shader|tscn|tres|godot|js|mjs|cjs|jsx|ts|tsx|html|htm|xml|svg|css|scss|sass|less|styl|vue|svelte|astro|pug|ejs|hbs|json|jsonc|json5|yml|yaml|toml|ini|cfg|conf|properties|env|sql|prisma|graphql|gql|proto|sh|bash|zsh|fish|ps1|bat|cmd|vbs|c|h|cpp|cc|cxx|hpp|hh|cs|fs|rs|go|java|kt|kts|groovy|gradle|scala|swift|m|mm|dart|lua|luau|php|rb|pl|r|jl|zig|nim|v|d|cr|ex|exs|erl|clj|hs|ml|pas|f90|asm|wat|glsl|hlsl|wgsl|sol|tf|hcl|nix|tex|rst|md|csv|tsv|txt|log';

const FRAMEWORK_NAMES = new Set([
  'node.js', 'next.js', 'vue.js', 'nuxt.js', 'react.js',
  'express.js', 'three.js', 'highlight.js', 'marked.js', 'angular.js',
  'discord.js', 'electron.js', 'chart.js',
]);

let lastSavedRepoDir = '';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|form)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, '$1=$2#$2');
}

function normalizeLangToken(rawToken) {
  const low = String(rawToken || '').trim().toLowerCase();
  if (!low) return '';
  return LANG_ALIASES[low] || low;
}

function parseInfoString(rawInfo) {
  const info = String(rawInfo || '').trim();
  if (!info) return { lang: '', fileFromInfo: '' };

  let fileFromInfo = '';

  // 1. Явный title="...", file=..., path=...
  const attrM = info.match(/(?:title|file|filename|path)\s*=\s*["']?([^"'\s]+)["']?/i);
  if (attrM) fileFromInfo = attrM[1].replace(/\\/g, '/');

  // 2. Формат lang:path/to/file.ext
  const colonM = info.match(/^([a-zA-Z0-9_+#-]+):([^\s]+)$/);
  if (colonM) {
    const langPart = normalizeLangToken(colonM[1]);
    const filePart = colonM[2].replace(/\\/g, '/');
    return { lang: langPart, fileFromInfo: filePart };
  }

  // 3. Первый токен перед пробелом или комментарием
  const tokens = info.split(/\s+/);
  const firstTok = tokens[0] || '';

  // Иногда пишут сразу имя файла после ``` (например ```player.gd или ```Dockerfile)
  const extMatch = firstTok.match(new RegExp(`\\.((?:${KNOWN_EXT_REGEX_PART}))$`, 'i'));
  if (extMatch || SPECIAL_EXACT_NAMES.has(firstTok.toLowerCase())) {
    const cleanFile = firstTok.replace(/\\/g, '/');
    const inferredLang = extMatch ? normalizeLangToken(extMatch[1]) : normalizeLangToken(firstTok.replace(/^\./, ''));
    return { lang: inferredLang || 'text', fileFromInfo: cleanFile };
  }

  // 4. Поиск имени файла в остальных токенах строки (например ```gdscript // player.gd)
  if (!fileFromInfo && tokens.length > 1) {
    const restStr = tokens.slice(1).join(' ');
    const restFileRe = new RegExp(`([a-zA-Z0-9_./\\\\-]+\\.(?:${KNOWN_EXT_REGEX_PART})|\\.(?:gitignore|dockerignore|env(?:\\.[a-z]+)?)|Dockerfile|Makefile|CMakeLists\\.txt)`, 'i');
    const rm = restStr.match(restFileRe);
    if (rm) fileFromInfo = rm[1].replace(/\\/g, '/');
  }

  return {
    lang: normalizeLangToken(firstTok),
    fileFromInfo,
  };
}

function inferLanguageFromContent(code) {
  const txt = String(code || '');
  const trimmed = txt.trim();
  if (!trimmed) return 'text';

  // JSON
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    if (trimmed.length <= 250000) {
      try {
        JSON.parse(trimmed);
        return 'json';
      } catch {}
    }
  }

  // Godot файлы ресурсов/сцен/проекта
  if (/^\s*\[gd_scene\b/m.test(txt)) return 'tscn';
  if (/^\s*\[gd_resource\b/m.test(txt)) return 'tres';
  if (/^config_version=\d/m.test(txt) && /\[application\]/m.test(txt)) return 'godot-project';
  if (/^\s*shader_type\s+(?:spatial|canvas_item|particles|sky|fog)\s*;/m.test(txt)) return 'gdshader';

  // Godot GDScript
  if (/^\s*(?:@tool\b|@export(?:_\w+)?\b|@onready\b|extends\s+[A-Z]\w*|class_name\s+[A-Z]\w*|func\s+_(?:ready|process|physics_process|input|unhandled_input|enter_tree|exit_tree)\s*\()/m.test(txt)) {
    return 'gdscript';
  }

  // HTML / XML / SVG
  if (/^\s*<!doctype\s+html/i.test(trimmed) || /^\s*<html[\s>]/i.test(trimmed)) return 'html';
  if (/^\s*<\?xml\b/i.test(trimmed)) return 'xml';
  if (/^\s*<svg[\s>]/i.test(trimmed)) return 'svg';
  if (/<template>[\s\S]*<\/template>/i.test(txt) && /<script[\s>]/i.test(txt)) return 'vue';

  // Шебанги и скрипты ОС
  if (/^#!\s*\/(?:usr\/)?bin\/(?:env\s+)?python/im.test(trimmed)) return 'python';
  if (/^#!\s*\/(?:usr\/)?bin\/(?:env\s+)?(?:ba|z|fi)?sh\b/im.test(trimmed)) return 'bash';
  if (/^\s*@echo\s+off\b/im.test(trimmed)) return 'bat';
  if (/^\s*(?:Write-Host|Get-ChildItem|Set-ExecutionPolicy)\b/m.test(txt)) return 'powershell';
  if (/^\s*FROM\s+[a-z0-9._:/-]+\s*\n[\s\S]*\b(?:RUN|COPY|WORKDIR|CMD|ENTRYPOINT)\b/im.test(trimmed)) return 'dockerfile';

  // Python (если это не GDScript)
  if (/^\s*(?:def\s+\w+\s*\(|async\s+def\s+\w+\s*\(|from\s+[\w.]+\s+import\s+|if\s+__name__\s*==\s*['"]__main__['"]\s*:)/m.test(txt) && !/;\s*$/m.test(txt) && !/^\s*func\s+/m.test(txt)) {
    return 'python';
  }

  // TypeScript / JavaScript
  if (/^\s*(?:import\s+[\s\S]+?\s+from\s+['"]|export\s+(?:default|const|function|async|class|interface|type)\b|const\s+\w+\s*=|module\.exports\s*=|require\(['"])/m.test(txt)) {
    if (/:\s*(?:string|number|boolean|any|void|unknown|never|Record<|Promise<)\b|^\s*(?:interface|type)\s+[A-Z]\w*/m.test(txt)) {
      return 'typescript';
    }
    return 'javascript';
  }

  // C# / C++ / C / Rust / Go / Java / Lua / PHP
  if (/^\s*using\s+System(?:\.\w+)*;/m.test(txt)) return 'csharp';
  if (/^\s*#include\s*<(?:iostream|vector|string|map|memory|algorithm)>/m.test(txt)) return 'cpp';
  if (/^\s*#include\s*<(?:stdio|stdlib|stdint|stdbool)\.h>/m.test(txt)) return 'c';
  if (/^\s*(?:fn\s+main\s*\(\)|pub\s+fn\s+\w+|use\s+\w+::)/m.test(txt)) return 'rust';
  if (/^\s*package\s+\w+\s*\n[\s\S]*\bfunc\s+\w+\s*\(/m.test(txt)) return 'go';
  if (/^\s*public\s+class\s+\w+/m.test(txt) && /System\.out\.print/m.test(txt)) return 'java';
  if (/^\s*<\?php\b/i.test(trimmed)) return 'php';
  if (/^\s*local\s+\w+\s*=[\s\S]*\bfunction\b[\s\S]*\bend\b/m.test(txt)) return 'lua';

  // SQL / CSS / YAML / TOML
  if (/^\s*(?:SELECT\s+[\s\S]+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|CREATE\s+TABLE)\b/im.test(trimmed)) return 'sql';
  if (/^[.#@]?[a-zA-Z0-9_-][^{}\n]*\{\s*\n?\s*[a-z-]+\s*:\s*[^;{}]+;/m.test(txt) && !/\b(?:const|let|var|function|def|func)\b/m.test(txt)) return 'css';
  if (/^\[[a-zA-Z0-9_.-]+\]\s*\n[a-zA-Z0-9_-]+\s*=\s*/m.test(trimmed)) return 'toml';

  // Резерв через highlight.js highlightAuto
  try {
    const auto = hljs.highlightAuto(trimmed.slice(0, 15000));
    if (auto.relevance >= 6 && auto.language && EXT_BY_LANG[auto.language]) {
      return auto.language;
    }
  } catch {}

  return 'text';
}

function extractPathHintsFromDocument(normalizedText) {
  const pathsWithSlash = new Set();
  const lines = normalizedText.split('\n');

  // 1. Все явные пути вида folder/file.ext в тексте
  const slashPathRe = new RegExp(`(^|[^:\\w/])((?:[a-zA-Z0-9._-]+\\/)+[a-zA-Z0-9._-]+\\.(?:${KNOWN_EXT_REGEX_PART})|(?:[a-zA-Z0-9._-]+\\/)+(?:Dockerfile|Makefile|\\.(?:gitignore|env)))`, 'gi');
  for (const line of lines) {
    for (const m of line.matchAll(slashPathRe)) {
      const p = m[2].replace(/\\/g, '/').replace(/^\.\//, '');
      if (!p.includes('..')) pathsWithSlash.add(p);
    }
  }

  // 2. Дерево файлов в стиле ├── / └── / │
  const treeStack = [];
  const treeLineRe = /^([│├└─\s|+`\\-]+)([a-zA-Z0-9._-]+)(\/?)(?:\s+#.*|\s+\(.*)?$/;
  for (const line of lines) {
    if (!/[├└│]/.test(line)) {
      if (line.trim() === '' || /^```/.test(line.trim())) treeStack.length = 0;
      continue;
    }
    const m = line.match(treeLineRe);
    if (!m) continue;
    const prefix = m[1];
    const name = m[2];
    const hasTrailingSlash = m[3] === '/';
    const depth = Math.floor(prefix.length / 2);

    while (treeStack.length > 0 && treeStack[treeStack.length - 1].depth >= depth) {
      treeStack.pop();
    }

    const isFile = !hasTrailingSlash && (
      new RegExp(`\\.(?:${KNOWN_EXT_REGEX_PART})$`, 'i').test(name) ||
      SPECIAL_EXACT_NAMES.has(name.toLowerCase())
    );

    if (isFile) {
      const fullPath = [...treeStack.map((s) => s.name), name].join('/');
      if (fullPath.includes('/')) pathsWithSlash.add(fullPath);
    } else {
      treeStack.push({ depth, name: name.replace(/\/$/, '') });
    }
  }

  return [...pathsWithSlash];
}

function detectFilename(lines, fenceLineIdx, pathHints = []) {
  const fileTokenRe = new RegExp(
    `([a-zA-Z0-9_./\\\\-]+\\.(?:${KNOWN_EXT_REGEX_PART})|(?:[a-zA-Z0-9_./\\\\-]+\\/)?(?:Dockerfile|Makefile|CMakeLists\\.txt|\\.(?:gitignore|gitattributes|dockerignore|env(?:\\.[a-zA-Z0-9_-]+)?)))`,
    'gi'
  );

  let foundName = '';

  // 1. Смотрим до 6 непустых строк перед блоком кода
  const prevLines = [];
  for (let k = Math.max(0, fenceLineIdx - 7); k < fenceLineIdx; k++) {
    const trimmed = lines[k].trim();
    if (trimmed) prevLines.push(trimmed);
  }

  for (let k = prevLines.length - 1; k >= 0; k--) {
    const line = prevLines[k];
    const matches = [...line.matchAll(fileTokenRe)];
    for (let mIdx = matches.length - 1; mIdx >= 0; mIdx--) {
      const m = matches[mIdx];
      const candidate = m[1].replace(/\\/g, '/').replace(/^\.\//, '');
      const pos = m.index || 0;
      const before = line.slice(Math.max(0, pos - 12), pos);
      if (/:\/\/\S*$/.test(before)) continue;
      if (!candidate.includes('/') && FRAMEWORK_NAMES.has(candidate.toLowerCase())) continue;
      foundName = candidate;
      break;
    }
    if (foundName) break;
  }

  // 2. Смотрим первые 4 непустых строки внутри кода (комментарии вида // src/app.js или # scripts/player.gd)
  if (!foundName) {
    const peekLines = [];
    for (let k = fenceLineIdx + 1; k < Math.min(lines.length, fenceLineIdx + 7); k++) {
      const trimmed = lines[k].trim();
      if (trimmed) peekLines.push(trimmed);
      if (peekLines.length >= 4) break;
    }
    const commentFileRe = new RegExp(
      `^(?:\\/\\/|#|\\/\\*|--|<!--)\\s*(?:file(?:name)?:\\s*|path:\\s*)?([a-zA-Z0-9_./\\\\-]+\\.(?:${KNOWN_EXT_REGEX_PART})|Dockerfile|Makefile|\\.(?:gitignore|env))`,
      'i'
    );
    for (const pl of peekLines) {
      const m = pl.match(commentFileRe);
      if (m) {
        foundName = m[1].replace(/\\/g, '/').replace(/^\.\//, '');
        break;
      }
    }
  }

  // 3. Если нашлось только короткое имя (например player.gd), ищем полный путь в дереве документа (scripts/player.gd)
  if (foundName && !foundName.includes('/') && pathHints.length > 0) {
    const lowerTarget = '/' + foundName.toLowerCase();
    const matchedPaths = pathHints.filter((p) => p.toLowerCase().endsWith(lowerTarget));
    if (matchedPaths.length === 1) {
      foundName = matchedPaths[0];
    }
  }

  // 4. Если нашли имя, но перед этим на строке была папка (например: "В папке `scripts/` создай `player.gd`")
  if (foundName && !foundName.includes('/') && prevLines.length > 0) {
    const joinedPrev = prevLines.slice(-2).join(' ');
    const dirMatch = joinedPrev.match(/(?:папк[еау]|директори[ия]|folder|dir|в)\s+[`"']?([a-zA-Z0-9_./-]+\/)[`"']?/i);
    if (dirMatch) {
      foundName = dirMatch[1].replace(/^\.\//, '') + foundName;
    }
  }

  return foundName;
}

function buildSuggestedPath(filename, lang, blockId) {
  const cleanLang = normalizeLangToken(lang) || 'text';
  if (filename) {
    const base = path.posix.basename(filename);
    if (base.includes('.') || SPECIAL_EXACT_NAMES.has(base.toLowerCase())) {
      return filename;
    }
    const ext = EXT_BY_LANG[cleanLang] || 'txt';
    return `${filename}.${ext}`;
  }

  if (SPECIAL_FILENAMES_BY_LANG[cleanLang]) {
    return SPECIAL_FILENAMES_BY_LANG[cleanLang];
  }
  const ext = EXT_BY_LANG[cleanLang] || 'txt';
  return `block_${blockId}.${ext}`;
}

function isProseHeadingBoundary(codeLines) {
  let proseStart = -1;
  for (let k = codeLines.length - 1; k >= 0; k--) {
    const s = codeLines[k].trim();
    if (s === '') {
      if (proseStart !== -1) proseStart = k;
      continue;
    }
    if (/^#{2,6}\s+\S/.test(s) || /^---+\s*$/.test(s) || /^\*{3,}\s*$/.test(s) || /^\*\*[^*]+\*\*:?\s*$/.test(s)) {
      proseStart = k;
    } else {
      break;
    }
  }
  if (proseStart === -1) return -1;
  const hasRealMarker = codeLines.slice(proseStart).some((l) => {
    const s = l.trim();
    return /^#{2,6}\s+\S/.test(s) || /^---+\s*$/.test(s);
  });
  return hasRealMarker ? proseStart : -1;
}

function countRemainingBareCloses(lines, startIdx, fenceChar, fenceLen) {
  let count = 0;
  for (let j = startIdx; j < lines.length; j++) {
    const m = lines[j].match(/^ {0,3}(`{3,}|~{3,})\s*$/);
    if (m && m[1][0] === fenceChar && m[1].length >= fenceLen) {
      count++;
    }
  }
  return count;
}

function highlightCodeSafe(code, lang) {
  if (code.length > 280000) {
    return escapeHtml(code);
  }
  const cleanLang = normalizeLangToken(lang);
  const mapped = HLJS_LANG_MAP[cleanLang] || cleanLang;
  try {
    if (mapped && hljs.getLanguage(mapped)) {
      return hljs.highlight(code, { language: mapped, ignoreIllegals: true }).value;
    }
    if (code.length <= 35000) {
      return hljs.highlightAuto(code).value;
    }
  } catch {}
  return escapeHtml(code);
}

function parseAndRepairMarkdown(rawText, { smartRepair = true } = {}) {
  const normalized = String(rawText || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = normalized.split('\n');
  const pathHints = extractPathHintsFromDocument(normalized);
  const rawSegments = [];
  const blocks = [];

  let inFence = false;
  let fenceChar = '`';
  let fenceLen = 3;
  let fenceLang = '';
  let fenceInfoFile = '';
  let fenceStartIdx = 0;
  let codeLines = [];
  let innerStack = [];
  let proseLines = [];
  let repairsCount = 0;

  const flushProse = () => {
    if (proseLines.length > 0) {
      const txt = proseLines.join('\n');
      if (txt.trim()) {
        rawSegments.push({ type: 'prose', text: txt });
      }
      proseLines = [];
    }
  };

  const pushCodeBlock = (cLines, lang, infoFile, startIdx, autoClosed, repairedNote = '') => {
    const code = cLines.join('\n');
    const blockIdx = blocks.length;
    const id = blockIdx + 1;

    let cleanLang = normalizeLangToken(lang) || 'text';
    const detectedFromText = infoFile || detectFilename(lines, startIdx, pathHints);

    // Если тег языка был пустой (или text), попробуем определить его по расширению имени файла или по самому коду
    if (cleanLang === 'text') {
      if (detectedFromText) {
        const extM = detectedFromText.match(/\.([a-zA-Z0-9]+)$/);
        if (extM) {
          const byExt = normalizeLangToken(extM[1]);
          if (EXT_BY_LANG[byExt]) cleanLang = byExt;
        } else if (SPECIAL_EXACT_NAMES.has(path.posix.basename(detectedFromText).toLowerCase())) {
          cleanLang = normalizeLangToken(path.posix.basename(detectedFromText).replace(/^\./, '')) || 'text';
        }
      }
      if (cleanLang === 'text') {
        cleanLang = inferLanguageFromContent(code);
      }
    }

    const suggestedPath = buildSuggestedPath(detectedFromText, cleanLang, id);

    blocks.push({
      id,
      lang: cleanLang,
      filename: detectedFromText,
      suggestedPath,
      code,
      lineCount: cLines.length,
      autoClosed,
      repairedNote,
      highlightedHtml: highlightCodeSafe(code, cleanLang),
    });
    rawSegments.push({ type: 'code', blockIndex: blockIdx });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);

    if (!inFence) {
      if (m) {
        flushProse();
        inFence = true;
        fenceChar = m[1][0];
        fenceLen = m[1].length;
        const parsedInfo = parseInfoString(m[2]);
        fenceLang = parsedInfo.lang;
        fenceInfoFile = parsedInfo.fileFromInfo;
        fenceStartIdx = i;
        codeLines = [];
        innerStack = [];
      } else {
        proseLines.push(line);
      }
    } else {
      if (m) {
        const seq = m[1];
        const rest = m[2].trim();

        if (seq[0] === fenceChar) {
          if (smartRepair && rest !== '') {
            const isMarkdownOuter = /^(md|markdown|txt|text)$/i.test(fenceLang);
            const proseStart = !isMarkdownOuter ? isProseHeadingBoundary(codeLines) : -1;
            const remCloses = countRemainingBareCloses(lines, i + 1, fenceChar, fenceLen);
            const neededCloses = 1 + innerStack.length + 1;

            if (proseStart !== -1 && remCloses < neededCloses) {
              const firstBlockCode = codeLines.slice(0, proseStart);
              const leakedProse = codeLines.slice(proseStart);
              repairsCount++;
              pushCodeBlock(firstBlockCode, fenceLang, fenceInfoFile, fenceStartIdx, true, 'Авто-разделение (пропущен ```)');

              if (leakedProse.some((l) => l.trim())) {
                rawSegments.push({ type: 'prose', text: leakedProse.join('\n') });
              }

              fenceChar = seq[0];
              fenceLen = seq.length;
              const nextInfo = parseInfoString(rest);
              fenceLang = nextInfo.lang;
              fenceInfoFile = nextInfo.fileFromInfo;
              fenceStartIdx = i;
              codeLines = [];
              innerStack = [];
              continue;
            }

            innerStack.push(seq.length);
            codeLines.push(line);
            repairsCount++;
            continue;
          }

          if (rest === '' && seq.length >= fenceLen) {
            if (smartRepair && innerStack.length > 0) {
              innerStack.pop();
              codeLines.push(line);
              continue;
            }

            if (smartRepair) {
              let nextNonEmpty = '';
              for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
                if (lines[j].trim()) {
                  nextNonEmpty = lines[j].trim();
                  break;
                }
              }
              if (/^(`;|`,|`\)|`\}|`$|"""|''')/.test(nextNonEmpty)) {
                const remCloses = countRemainingBareCloses(lines, i + 1, fenceChar, fenceLen);
                if (remCloses % 2 === 1) {
                  codeLines.push(line);
                  repairsCount++;
                  continue;
                }
              }
            }

            pushCodeBlock(codeLines, fenceLang, fenceInfoFile, fenceStartIdx, false);
            inFence = false;
            codeLines = [];
            innerStack = [];
            continue;
          }
        }
      }

      codeLines.push(line);
    }
  }

  if (inFence) {
    repairsCount++;
    pushCodeBlock(codeLines, fenceLang, fenceInfoFile, fenceStartIdx, true, 'Авто-закрыт в конце');
  } else {
    flushProse();
  }

  const repairedParts = [];
  const finalSegments = [];

  for (const seg of rawSegments) {
    if (seg.type === 'prose') {
      repairedParts.push(seg.text);
      const rawHtml = marked.parse(seg.text, { gfm: true, breaks: false });
      finalSegments.push({
        type: 'prose',
        html: sanitizeHtml(rawHtml),
      });
    } else {
      const b = blocks[seg.blockIndex];
      const tickMatches = b.code.match(/`+/g) || [];
      const maxTicks = tickMatches.reduce((mx, s) => Math.max(mx, s.length), 2);
      const safeFence = '`'.repeat(Math.max(3, maxTicks + 1));
      const langTag = b.lang === 'text' ? '' : b.lang;
      repairedParts.push(`${safeFence}${langTag}\n${b.code}\n${safeFence}`);
      finalSegments.push({
        type: 'code',
        blockIndex: seg.blockIndex,
      });
    }
  }

  return {
    segments: finalSegments,
    blocks,
    repairedMarkdown: repairedParts.join('\n\n'),
    stats: {
      chars: normalized.length,
      lines: lines.length,
      blockCount: blocks.length,
      repairsCount,
    },
  };
}

function sanitizeRelativeFilePath(rawName, fallbackName) {
  const cleaned = String(rawName || '').replace(/\\/g, '/').trim();
  const parts = cleaned
    .split('/')
    .map((p) => p.replace(/[<>:"|?*\x00-\x1f]/g, '_').trim())
    .filter((p) => p && p !== '.' && p !== '..');

  if (parts.length === 0) return [fallbackName];
  return parts;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#191919',
    autoHideMenuBar: true,
    show: false,
    title: 'AI Markdown Fixer',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  ipcMain.handle('clipboard-read', () => clipboard.readText());
  ipcMain.handle('clipboard-write', (_, text) => {
    clipboard.writeText(String(text || ''));
    return true;
  });

  ipcMain.handle('process-markdown', (_, rawText, options) => {
    return parseAndRepairMarkdown(rawText, options);
  });

  ipcMain.handle('open-external', (_, url) => {
    if (/^https?:\/\//i.test(String(url || ''))) {
      return shell.openExternal(url);
    }
    return false;
  });

  ipcMain.handle('open-folder', async (_, dirPath) => {
    const target = String(dirPath || lastSavedRepoDir || '');
    if (target && fs.existsSync(target)) {
      await shell.openPath(target);
      return true;
    }
    return false;
  });

  ipcMain.handle('open-file', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Открыть текстовый или Markdown файл',
      properties: ['openFile'],
      filters: [
        { name: 'Markdown / Text', extensions: ['md', 'txt', 'log', 'json', 'js', 'py', 'gd'] },
        { name: 'Все файлы', extensions: ['*'] },
      ],
    });
    if (res.canceled || !res.filePaths.length) return null;
    const filePath = res.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf8');
    return { filePath, fileName: path.basename(filePath), content };
  });

  ipcMain.handle('save-single-file', async (_, { defaultName, lang, content }) => {
    const fallback = buildSuggestedPath('', lang, 1);
    const baseName = defaultName ? path.basename(defaultName) : fallback;
    const res = await dialog.showSaveDialog({
      title: 'Сохранить код в файл',
      defaultPath: lastSavedRepoDir ? path.join(lastSavedRepoDir, baseName) : baseName,
    });
    if (res.canceled || !res.filePath) return { saved: false };
    fs.writeFileSync(res.filePath, String(content || ''), 'utf8');
    return { saved: true, filePath: res.filePath };
  });

  ipcMain.handle('save-all-files', async (_, blocks) => {
    const dialogOpts = {
      title: 'Выберите папку проекта (например, репозиторий в GitHub Desktop)',
      properties: ['openDirectory', 'createDirectory'],
    };
    if (lastSavedRepoDir && fs.existsSync(lastSavedRepoDir)) {
      dialogOpts.defaultPath = lastSavedRepoDir;
    }

    const res = await dialog.showOpenDialog(dialogOpts);
    if (res.canceled || !res.filePaths.length) return { saved: false };

    const rootDir = path.resolve(res.filePaths[0]);
    lastSavedRepoDir = rootDir;

    const usedPaths = new Set();
    let savedCount = 0;

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const fallback = buildSuggestedPath('', b.lang, b.id || i + 1);
      const chosenName = (b.suggestedPath || b.filename || '').trim();
      const parts = sanitizeRelativeFilePath(chosenName, fallback);

      let relKey = parts.join('/').toLowerCase();
      if (usedPaths.has(relKey)) {
        const last = parts[parts.length - 1];
        const dotIdx = last.lastIndexOf('.');
        const deduped = dotIdx > 0
          ? `${last.slice(0, dotIdx)}_${i + 1}${last.slice(dotIdx)}`
          : `${last}_${i + 1}`;
        parts[parts.length - 1] = deduped;
        relKey = parts.join('/').toLowerCase();
      }
      usedPaths.add(relKey);

      const targetPath = path.resolve(path.join(rootDir, ...parts));
      if (!targetPath.startsWith(rootDir + path.sep)) continue;

      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, String(b.code || ''), 'utf8');
      savedCount++;
    }

    return { saved: true, savedCount, dirPath: rootDir };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});