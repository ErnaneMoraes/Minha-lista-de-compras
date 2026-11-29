const { execSync } = require('child_process');
const appJson = require('./app.json');

function detectRepoSlug() {
  try {
    const remoteUrl = execSync('git remote get-url origin', {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const match = remoteUrl.match(/github\.com[:/][^/]+\/([^/.]+?)(?:\.git)?$/i);
    if (match && match[1]) {
      return match[1];
    }
  } catch {
    // Fallback to configured repo slug
  }
  return 'Minha-lista-de-compras';
}

module.exports = ({ config }) => {
  const baseExpo = config || appJson.expo || {};
  const isGitHubPages = process.env.EXPO_PUBLIC_GITHUB_PAGES === 'true';
  const extra = {
    ...(baseExpo.extra || {}),
    ...(process.env.EXPO_PUBLIC_SUPABASE_URL
      ? { EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL }
      : {}),
    ...(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
      ? {
          EXPO_PUBLIC_SUPABASE_ANON_KEY:
            process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
        }
      : {}),
  };

  if (!isGitHubPages) {
    return {
      ...baseExpo,
      extra,
    };
  }

  const repoSlug = detectRepoSlug();
  const baseUrl = process.env.GITHUB_PAGES_BASE_URL || `/${repoSlug}`;

  return {
    ...baseExpo,
    extra,
    experiments: {
      ...(baseExpo.experiments || {}),
      baseUrl,
    },
  };
};
