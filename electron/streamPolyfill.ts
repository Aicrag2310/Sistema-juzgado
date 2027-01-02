import Module from 'module';
import * as nodeStream from 'stream';

/**
 * Polyfill de compatibilidad para Electron empaquetado (app.asar):
 * - En app.asar, `archiver/lazystream` requiere `readable-stream/passthrough` (de readable-stream@2.x)
 * - Mientras que `exceljs/lib/utils/parse-sax.js` requiere `readable-stream` con `Symbol.asyncIterator` (de readable-stream@3.x / Node stream)
 * Al redirigir `readable-stream` y `readable-stream/*` a los streams nativos de Node 20 (o inyectar Symbol.asyncIterator),
 * ambos (`lazystream` Y `exceljs`) funcionan al 100% en Mac dev y en Windows app.asar sin jamás lanzar
 * "Cannot find module 'readable-stream/passthrough'" ni "is not async iterable".
 */
const origLoad = (Module as unknown as { _load: (req: string, parent: unknown, isMain: boolean) => unknown })._load;

function attachAsyncIterator(ctor: { prototype?: Record<symbol, unknown> } | undefined): void {
  if (ctor && ctor.prototype && !ctor.prototype[Symbol.asyncIterator]) {
    ctor.prototype[Symbol.asyncIterator] = async function* (this: NodeJS.ReadableStream) {
      const chunks: unknown[] = [];
      let ended = false;
      let err: unknown = null;
      let resolver: (() => void) | null = null;
      const wake = () => {
        if (resolver) {
          const fn = resolver;
          resolver = null;
          fn();
        }
      };
      this.on('data', (chunk: unknown) => {
        chunks.push(chunk);
        wake();
      });
      this.on('end', () => {
        ended = true;
        wake();
      });
      this.on('close', () => {
        ended = true;
        wake();
      });
      this.on('error', (e: unknown) => {
        err = e;
        ended = true;
        wake();
      });

      while (!ended || chunks.length > 0) {
        if (chunks.length > 0) {
          yield chunks.shift();
        } else if (!ended) {
          await new Promise<void>((resolve) => {
            resolver = resolve;
          });
        }
      }
      if (err) throw err;
    };
  }
}

(Module as unknown as { _load: (req: string, parent: unknown, isMain: boolean) => unknown })._load = function (
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request === 'readable-stream/passthrough') {
    return nodeStream.PassThrough;
  }
  if (request === 'readable-stream/readable') {
    return nodeStream.Readable;
  }
  if (request === 'readable-stream/writable') {
    return nodeStream.Writable;
  }
  if (request === 'readable-stream/duplex') {
    return nodeStream.Duplex;
  }
  if (request === 'readable-stream/transform') {
    return nodeStream.Transform;
  }

  const loaded = origLoad.call(this, request, parent, isMain) as Record<string, unknown>;
  if (request === 'readable-stream' && loaded) {
    attachAsyncIterator(loaded as unknown as { prototype?: Record<symbol, unknown> });
    attachAsyncIterator(loaded.Readable as { prototype?: Record<symbol, unknown> });
    attachAsyncIterator(loaded.PassThrough as { prototype?: Record<symbol, unknown> });
    attachAsyncIterator(loaded.Transform as { prototype?: Record<symbol, unknown> });
    attachAsyncIterator(loaded.Duplex as { prototype?: Record<symbol, unknown> });
  }
  return loaded;
};
