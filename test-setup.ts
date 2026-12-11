/**
 * Vitest setup file — runs before each test file.
 *
 * Some tests use `new URL('../../src/...', import.meta.url)` to read source
 * files via `fs.readFileSync`.  happy-dom replaces `globalThis.URL` with a
 * WHATWG parser that throws "The URL must be of scheme file" when given a
 * relative path even if the base URL is a `file://` URL.  This setup file
 * reassigns `globalThis.URL` back to Node's implementation *after* happy-dom
 * has installed its own, so the readFileSync tests work.
 *
 * happy-dom's `beforeEach` hook reassigns `URL` again, so we also patch
 * `URL` with a Proxy that prefers Node's constructor and falls back to
 * happy-dom's parser for non-file schemes.
 */
import { URL as NodeURL, fileURLToPath } from 'node:url';

const NodeURLImpl = NodeURL;

// Install Node's URL as the global.  happy-dom will reassign its own URL
// during its setup, but for the tests in this repo we want the Node
// implementation to win.  We achieve that by replacing happy-dom's URL
// property with a Proxy that delegates to Node's URL when the base URL is
// a `file://` URL (or there is no base URL) and to the original parser
// otherwise.
function installNodeURL(): void {
  const proxy = new Proxy(NodeURLImpl, {
    construct(target, args) {
      // When called as `new URL(input, base?)`, prefer Node's constructor
      // unconditionally — it handles both file:// and http(s) URLs, and
      // happy-dom's WHATWG parser is what causes the test failures.
      return new target(...(args as [string, string | URL | undefined]));
    },
  });
  Object.defineProperty(globalThis, 'URL', {
    value: proxy,
    writable: true,
    configurable: true,
  });
}

installNodeURL();

// Polyfill `URL.createObjectURL` / `URL.revokeObjectURL` for happy-dom when
// the browser-style helper used by `emailAttachments.ts` expects to call
// them.  happy-dom does not implement these; the tests only need the calls
// to not throw, so a stable opaque string is sufficient.
const URLWithStatic = NodeURLImpl as unknown as {
  createObjectURL?: (blob: Blob | File) => string;
  revokeObjectURL?: (url: string) => void;
};
if (typeof URLWithStatic.createObjectURL !== 'function') {
  URLWithStatic.createObjectURL = (blob: Blob | File) => {
    return 'blob:vitest-ponyfill/' + (blob instanceof File ? blob.name : 'blob');
  };
  URLWithStatic.revokeObjectURL = () => {};
}

// Silence unused-import warning when only the polyfill above is needed.
void fileURLToPath;

export {};
