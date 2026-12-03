const { createHash } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { writeFile } = require('node:fs/promises');
const { basename, dirname, join } = require('node:path');

const setupExe = 'To-My-Future-Self-Setup.exe';
const icon = join(__dirname, 'desktop', 'icon.ico');

module.exports = {
  buildIdentifier: require('./package.json').version,
  packagerConfig: {
    asar: true,
    icon,
    executableName: 'To My Future Self',
    ignore: [
      /^\/(?!$|package\.json$|desktop(?:\/main\.cjs)?$|app(?:\/(?:index\.html|logo\.png|style\.css|main\.mjs|format\.mjs|goals\.mjs|storage\.mjs))?$|node_modules(?:\/|$))/,
    ],
  },
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: { name: 'to_my_future_self', setupExe, setupIcon: icon },
    },
  ],
  hooks: {
    async postMake(_config, results) {
      for (const result of results) {
        const installer = result.artifacts.find(path => basename(path) === setupExe);
        if (!installer) continue;
        const hash = createHash('sha256');
        for await (const bytes of createReadStream(installer)) hash.update(bytes);
        const checksum = join(dirname(installer), 'SHA256SUMS.txt');
        await writeFile(checksum, `${hash.digest('hex')}  ${setupExe}\n`, 'utf8');
        result.artifacts.push(checksum);
      }
      return results;
    },
  },
};
