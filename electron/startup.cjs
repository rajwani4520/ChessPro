const fs = require('node:fs');
const path = require('node:path');

function resolveUserDataPath(env = process.env) {
  const raw = env?.CHESSPRO_USER_DATA;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { enabled: false, path: null, error: null };
  }

  const candidate = path.resolve(String(raw).trim());
  if (candidate === path.parse(candidate).root) {
    return {
      enabled: false,
      path: null,
      error: 'CHESSPRO_USER_DATA must be a non-root directory.',
    };
  }

  try {
    fs.mkdirSync(candidate, { recursive: true });
    fs.accessSync(candidate, fs.constants.W_OK);
  } catch (err) {
    return {
      enabled: false,
      path: null,
      error: `CHESSPRO_USER_DATA is not usable: ${err.message}`,
    };
  }

  return { enabled: true, path: candidate, error: null };
}

function applyUserDataOverride(app, env = process.env) {
  const result = resolveUserDataPath(env);
  if (result.error) throw new Error(result.error);
  if (result.enabled) app.setPath('userData', result.path);
  return result;
}

module.exports = { resolveUserDataPath, applyUserDataOverride };