module.exports = {
  buildIdentifier: require('./package.json').version,
  packagerConfig: {
    asar: true,
    executableName: 'To My Future Self',
    ignore: [
      /^\/(?!$|package\.json$|desktop(?:\/main\.cjs)?$|app(?:\/(?:index\.html|style\.css|main\.mjs|format\.mjs|goals\.mjs|storage\.mjs))?$|node_modules(?:\/|$))/,
    ],
  },
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: { name: 'to_my_future_self', setupExe: 'To-My-Future-Self-Setup.exe' },
    },
  ],
};
