const fs = require('node:fs');
const path = require('node:path');

module.exports = ({ config }) => {
  const googleServicesFile = config.android?.googleServicesFile;
  if (!googleServicesFile) return config;

  const absolutePath = path.resolve(__dirname, googleServicesFile);
  if (fs.existsSync(absolutePath)) return config;

  const { googleServicesFile: _missingFile, ...android } = config.android;
  return { ...config, android };
};
