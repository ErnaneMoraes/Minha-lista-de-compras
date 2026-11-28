const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectFilesByExt(dirPath, ext) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesByExt(fullPath, ext));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(ext.toLowerCase())) {
      results.push(fullPath);
    }
  }
  return results;
}

function flattenAndRewriteVectorIconFonts(baseUrl) {
  const vectorIconsAssetsDir = path.join(
    DIST_DIR,
    'assets',
    'node_modules',
    '@expo',
    'vector-icons'
  );
  const ttfFiles = collectFilesByExt(vectorIconsAssetsDir, '.ttf');
  if (ttfFiles.length === 0) {
    return;
  }

  const fontsOutDir = path.join(DIST_DIR, 'fonts');
  fs.mkdirSync(fontsOutDir, { recursive: true });

  for (const srcFile of ttfFiles) {
    const destFile = path.join(fontsOutDir, path.basename(srcFile));
    fs.copyFileSync(srcFile, destFile);
  }

  fs.rmSync(vectorIconsAssetsDir, { recursive: true, force: true });

  const webJsDir = path.join(DIST_DIR, '_expo', 'static', 'js', 'web');
  const jsFiles = collectFilesByExt(webJsDir, '.js');
  const fontUrlRegex = new RegExp(
    `(?:${escapeRegExp(baseUrl)})?/assets/node_modules/@expo/vector-icons/[^"'\\s\`]*?/([^/"'\\s\`]+\\.ttf)`,
    'g'
  );

  let totalRewrites = 0;
  for (const jsFile of jsFiles) {
    const original = fs.readFileSync(jsFile, 'utf8');
    let fileRewrites = 0;
    const updated = original.replace(fontUrlRegex, (_, fileName) => {
      fileRewrites += 1;
      return `${baseUrl}/fonts/${fileName}`;
    });

    if (fileRewrites > 0) {
      fs.writeFileSync(jsFile, updated, 'utf8');
      totalRewrites += fileRewrites;
    }
  }

  console.log(
    `[Minha Lista de Compras] Fontes de ícones preparadas em dist/fonts/ (${ttfFiles.length} arquivos .ttf, ${totalRewrites} referências reescritas).`
  );
}

function ensureWebViewportAndLang(indexHtmlPath) {
  let html = fs.readFileSync(indexHtmlPath, 'utf8');
  html = html.replace(/<html\b([^>]*)\blang=["'][^"']*["']/i, '<html$1lang="pt-BR"');

  const viewportTag =
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />';
  if (/<meta[^>]*name=["']viewport["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta[^>]*name=["']viewport["'][^>]*>/i, viewportTag);
  } else {
    html = html.replace(/<head([^>]*)>/i, `<head$1>\n    ${viewportTag}`);
  }

  fs.writeFileSync(indexHtmlPath, html, 'utf8');
}

function resolveGitHubRepoInfo() {
  let username = 'ErnaneMoraes';
  let repoSlug = 'Minha-lista-de-compras';

  try {
    const remoteUrl = execSync('git remote get-url origin', {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    const match = remoteUrl.match(/github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/i);
    if (match) {
      username = match[1];
      repoSlug = match[2];
    }
  } catch {
    // Mantém fallback padrão caso não haja git remote configurado
  }

  return { username, repoSlug };
}

function main() {
  const buildOnly = process.argv.includes('--build-only');
  const { username, repoSlug } = resolveGitHubRepoInfo();
  const baseUrl = `/${repoSlug}`;
  const liveUrl = `https://${username.toLowerCase()}.github.io/${repoSlug}/`;

  console.log(`[Minha Lista de Compras] Preparando build Web estático (${baseUrl})...`);

  fs.rmSync(DIST_DIR, { recursive: true, force: true });

  execSync('npx expo export --platform web', {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      EXPO_PUBLIC_GITHUB_PAGES: 'true',
      GITHUB_PAGES_BASE_URL: baseUrl,
    },
  });

  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error('Build Web concluído, mas dist/index.html não foi gerado.');
  }

  ensureWebViewportAndLang(indexHtmlPath);

  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');
  fs.copyFileSync(indexHtmlPath, path.join(DIST_DIR, '404.html'));
  flattenAndRewriteVectorIconFonts(baseUrl);

  if (buildOnly) {
    console.log('[Minha Lista de Compras] Build Web estático pronto em dist/ (--build-only).');
    return;
  }

  console.log('[Minha Lista de Compras] Publicando dist/ na branch gh-pages...');
  const ghPagesCacheDir = path.join(ROOT_DIR, 'node_modules', '.cache', 'gh-pages');
  fs.rmSync(ghPagesCacheDir, { recursive: true, force: true });
  execSync('npx gh-pages -d dist --dotfiles -m "deploy: publicar versão Web no GitHub Pages"', {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: true,
  });

  try {
    fs.rmSync(DIST_DIR, { recursive: true, force: true });
  } catch {
    // Limpeza auxiliar não crítica
  }

  console.log('');
  console.log(`Aplicativo publicado em: ${liveUrl}`);
}

try {
  main();
} catch (err) {
  console.error(`[Minha Lista de Compras] Falha no deploy Web: ${err?.message || err}`);
  process.exit(1);
}
