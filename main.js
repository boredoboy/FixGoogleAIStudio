const { app, BrowserWindow, ipcMain, dialog, clipboard, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { marked } = require('marked');
const hljs = require('highlight.js');

const LANG_MAP = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  ps1: 'powershell',
  yml: 'yaml',
  md: 'markdown',
  cs: 'csharp',
  'c++': 'cpp',
  rs: 'rust',
  kt: 'kotlin',
  rb: 'ruby',
  html: 'xml',
  htm: 'xml',
  svg: 'xml',
  txt: 'plaintext',
  text: 'plaintext',
};

const EXT_BY_LANG = {
  javascript: 'js',
  js: 'js',
  mjs: 'mjs',
  cjs: 'cjs',
  jsx: 'jsx',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  python: 'py',
  py: 'py',
  json: 'json',
  html: 'html',
  xml: 'xml',
  css: 'css',
  scss: 'scss',
  sql: 'sql',
  bash: 'sh',
  sh: 'sh',
  powershell: 'ps1',
  ps1: 'ps1',
  yaml: 'yml',
  yml: 'yml',
  markdown: 'md',
  md: 'md',
  cpp: 'cpp',
  c: 'c',
  csharp: 'cs',
  cs: 'cs',
  rust: 'rs',
  go: 'go',
  java: 'java',
  php: 'php',
  ruby: 'rb',
};

const FRAMEWORK_NAMES = new Set([
  'node.js', 'next.js', 'vue.js', 'nuxt.js', 'react.js',
  'express.js', 'three.js', 'highlight.js', 'marked.js', 'angular.js',
]);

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

function detectFilename(lines, fenceLineIdx) {
  const extPattern = /([a-zA-Z0-9_./\\-]+\.(?:js|mjs|cjs|ts|jsx|tsx|py|json|html|htm|css|scss|sass|sql|md|txt|yml|yaml|sh|bash|bat|cmd|ps1|env|cpp|cc|c|h|hpp|cs|rs|go|java|kt|php|rb|xml|csv|toml|ini|conf|prisma|graphql|vue|svelte))/gi;

  // 1. Смотрим 5 непустых строк перед блоком кода
  const prevLines = [];
  for (let k = Math.max(0, fenceLineIdx - 6); k < fenceLineIdx; k++) {
    const trimmed = lines[k].trim();
    if (trimmed) prevLines.push(trimmed);
  }

  for (let k = prevLines.length - 1; k >= 0; k--) {
    const line = prevLines[k];
    const matches = [...line.matchAll(extPattern)];
    for (let mIdx = matches.length - 1; mIdx >= 0; mIdx--) {
      const m = matches[mIdx];
      const candidate = m[1].replace(/\\/g, '/');
      const pos = m.index || 0;
      const before = line.slice(Math.max(0, pos - 12), pos);
      if (/:\/\/\S*$/.test(before)) continue; // пропускаем URL
      if (!candidate.includes('/') && FRAMEWORK_NAMES.has(candidate.toLowerCase())) continue;
      return candidate;
    }
  }

  // 2. Смотрим первые 3 непустых строки внутри самого кода (комментарии вида // file.js или # app.py)
  const peekLines = [];
  for (let k = fenceLineIdx + 1; k < Math.min(lines.length, fenceLineIdx + 6); k++) {
    const trimmed = lines[k].trim();
    if (trimmed) peekLines.push(trimmed);
    if (peekLines.length >= 3) break;
  }

  const commentFileRe = /^(?:\/\/|#|\/\*|--|<!--)\s*(?:file:\s*)?([a-zA-Z0-9_./\\-]+\.(?:js|mjs|cjs|ts|jsx|tsx|py|json|html|htm|css|scss|sql|md|txt|yml|yaml|sh|bat|ps1|cpp|c|h|cs|rs|go|java|php|rb))/i;
  for (const pl of peekLines) {
    const m = pl.match(commentFileRe);
    if (m) return m[1].replace(/\\/g, '/');
  }

  return '';
}

function isProseHeadingBoundary(codeLines) {
  // Проверяем, есть ли прямо перед новой ```lang строка вида "---" или "## / ### Заголовок"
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
  // Убедимся, что среди найденных строк есть реальный заголовок или разделитель (не только пустые строки)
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
  const cleanLang = String(lang || '').trim().toLowerCase().split(/\s+/)[0];
  const mapped = LANG_MAP[cleanLang] || cleanLang;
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
  const rawSegments = [];
  const blocks = [];

  let inFence = false;
  let fenceChar = '`';
  let fenceLen = 3;
  let fenceLang = '';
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

  const pushCodeBlock = (cLines, lang, filename, autoClosed, repairedNote = '') => {
    const code = cLines.join('\n');
    const blockIdx = blocks.length;
    const cleanLang = (lang || '').trim() || 'text';
    const lineCount = cLines.length;
    blocks.push({
      id: blockIdx + 1,
      lang: cleanLang,
      filename,
      code,
      lineCount,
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
        fenceLang = m[2].trim();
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
          // 1. Внутри блока встретили открывающую конструкцию с языком (например ```python)
          if (smartRepair && rest !== '') {
            const isMarkdownOuter = /^(md|markdown|txt|text)$/i.test(fenceLang);
            const proseStart = !isMarkdownOuter ? isProseHeadingBoundary(codeLines) : -1;
            const remCloses = countRemainingBareCloses(lines, i + 1, fenceChar, fenceLen);
            const neededCloses = 1 + innerStack.length + 1;

            // Если перед ```lang шёл Markdown-заголовок/---, а закрывающих ``` не хватает — чиним забытый ```!
            if (proseStart !== -1 && remCloses < neededCloses) {
              const firstBlockCode = codeLines.slice(0, proseStart);
              const leakedProse = codeLines.slice(proseStart);
              const fname1 = detectFilename(lines, fenceStartIdx);
              repairsCount++;
              pushCodeBlock(firstBlockCode, fenceLang, fname1, true, 'Авто-разделение (пропущен ```)');

              if (leakedProse.some((l) => l.trim())) {
                rawSegments.push({ type: 'prose', text: leakedProse.join('\n') });
              }

              // Открываем новый блок с текущей строки
              fenceChar = seq[0];
              fenceLen = seq.length;
              fenceLang = rest;
              fenceStartIdx = i;
              codeLines = [];
              innerStack = [];
              continue;
            }

            // Иначе это вложенный пример кода внутри текущего блока
            innerStack.push(seq.length);
            codeLines.push(line);
            repairsCount++;
            continue;
          }

          // 2. Встретили пустую закрывающую строку ``` или ~~~
          if (rest === '' && seq.length >= fenceLen) {
            if (smartRepair && innerStack.length > 0) {
              innerStack.pop();
              codeLines.push(line);
              continue;
            }

            if (smartRepair) {
              // Проверяем ложное закрытие прямо перед закрытием шаблонной строки JS/Python (`; или """ / ''')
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

            // Настоящее закрытие блока
            const fname = detectFilename(lines, fenceStartIdx);
            pushCodeBlock(codeLines, fenceLang, fname, false);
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
    const fname = detectFilename(lines, fenceStartIdx);
    repairsCount++;
    pushCodeBlock(codeLines, fenceLang, fname, true, 'Авто-закрыт в конце');
  } else {
    flushProse();
  }

  // Рендерим прозу через marked + собираем гарантированно валидный починенный Markdown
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

  ipcMain.handle('open-file', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Открыть текстовый или Markdown файл',
      properties: ['openFile'],
      filters: [
        { name: 'Markdown / Text', extensions: ['md', 'txt', 'log', 'json', 'js', 'py'] },
        { name: 'Все файлы', extensions: ['*'] },
      ],
    });
    if (res.canceled || !res.filePaths.length) return null;
    const filePath = res.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf8');
    return { filePath, fileName: path.basename(filePath), content };
  });

  ipcMain.handle('save-single-file', async (_, { defaultName, lang, content }) => {
    const ext = EXT_BY_LANG[(lang || '').toLowerCase()] || 'txt';
    const baseName = defaultName ? path.basename(defaultName) : `code.${ext}`;
    const res = await dialog.showSaveDialog({
      title: 'Сохранить код в файл',
      defaultPath: baseName,
    });
    if (res.canceled || !res.filePath) return { saved: false };
    fs.writeFileSync(res.filePath, String(content || ''), 'utf8');
    return { saved: true, filePath: res.filePath };
  });

  ipcMain.handle('save-all-files', async (_, blocks) => {
    const res = await dialog.showOpenDialog({
      title: 'Выберите папку для сохранения всех файлов проекта',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || !res.filePaths.length) return { saved: false };

    const rootDir = path.resolve(res.filePaths[0]);
    const usedPaths = new Set();
    let savedCount = 0;

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const ext = EXT_BY_LANG[(b.lang || '').toLowerCase()] || 'txt';
      const fallback = `block_${i + 1}.${ext}`;
      const parts = sanitizeRelativeFilePath(b.filename, fallback);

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
