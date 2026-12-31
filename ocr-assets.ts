import { createReadStream, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import type { Plugin } from 'vite';

const require = createRequire(import.meta.url);
const root = (pkg: string) => dirname(require.resolve(`${pkg}/package.json`));
const { version } = require('tesseract.js/package.json') as { version: string };

/** Lleva la versión para que una actualización no use archivos viejos de la caché. */
const base = `/ocr/${version}`;

const files = [
  join(root('tesseract.js'), 'dist/worker.min.js'),
  // El motor elige una de estas según lo que soporte el teléfono
  join(root('tesseract.js-core'), 'tesseract-core-lstm.wasm.js'),
  join(root('tesseract.js-core'), 'tesseract-core-simd-lstm.wasm.js'),
  join(root('tesseract.js-core'), 'tesseract-core-relaxedsimd-lstm.wasm.js'),
  join(root('tesseract.js-core'), 'LICENSE'),
  join(root('@tesseract.js-data/spa'), '4.0.0_best_int/spa.traineddata.gz'),
];

/** Publica el lector de texto junto a la app, para no depender de un CDN de terceros. */
export function ocrAssets(): Plugin {
  return {
    name: 'margen-ocr-assets',
    config: () => ({ define: { __OCR_PATH__: JSON.stringify(base) } }),
    configureServer(server) {
      server.middlewares.use(base, (req, res, next) => {
        const file = files.find(f => `/${basename(f)}` === req.url?.split('?')[0]);
        if (!file) return next();
        res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const file of files) {
        this.emitFile({
          type: 'asset',
          fileName: `${base.slice(1)}/${basename(file)}`,
          source: readFileSync(file),
        });
      }
    },
  };
}
