import { preview } from 'vite';

// A local test server must never load a usable Formspree URL from an environment file.
process.env.FORMSPREE_URL = 'disabled-for-baseline';

await preview({
  preview: { host: '127.0.0.1', port: 5214, strictPort: true },
  logLevel: 'error',
});
