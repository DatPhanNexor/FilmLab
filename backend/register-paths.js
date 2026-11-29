'use strict';
const Module = /** @type {{ _resolveFilename: (req: string, parent: unknown, isMain: boolean, options: unknown) => string }} */ (
  /** @type {unknown} */ (require('node:module'))
);
const path = require('node:path');

const serviceName = process.env.SERVICE_NAME;
if (serviceName) {
  const libsBase = path.resolve(process.cwd(), 'dist', 'apps', serviceName, 'libs');
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function (request, parent, isMain, options) {
    if (typeof request === 'string' && request.startsWith('@filmlab/')) {
      const rest = request.slice('@filmlab/'.length);
      const [libName, ...sub] = rest.split('/');
      const target = sub.length
        ? path.join(libsBase, libName, 'src', ...sub)
        : path.join(libsBase, libName, 'src', 'index.js');
      return origResolve.call(this, target, parent, isMain, options);
    }
    return origResolve.call(this, request, parent, isMain, options);
  };
}
