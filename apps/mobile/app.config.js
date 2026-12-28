const { existsSync } = require('node:fs');

/** Adds what alerts on a locked phone need, once the owner has it (docs/BLOCKERS.md, B4). Without it the app works, and alerts wait inside. */
module.exports = ({ config }) => {
  const projectId = process.env.EAS_PROJECT_ID;
  const file = './google-services.json';
  const firebase = existsSync(`${__dirname}/${file}`);
  return {
    ...config,
    ...(projectId && firebase ? { extra: { ...config.extra, eas: { projectId } } } : {}),
    android: { ...config.android, ...(firebase ? { googleServicesFile: file } : {}) },
  };
};
