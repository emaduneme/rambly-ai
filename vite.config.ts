import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Dev only: serve api/*.ts the way Vercel does, so `npm run dev` works without `vercel dev`.
function devApiRoutes(): Plugin {
  return {
    name: 'dev-api-routes',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        // Like Vercel, names starting with "_" (api/_lib) are helpers, not routes.
        const route = req.url?.match(/^\/api\/([a-z][\w-]*)$/)?.[1];
        if (!route || req.method !== 'POST') return next();
        try {
          const { POST } = await server.ssrLoadModule(`/api/${route}.ts`);
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk);
          const response: Response = await POST(new Request(`http://localhost${req.url}`, {
            method: 'POST',
            headers: {
              'Content-Type': req.headers['content-type'] || 'application/json',
              Authorization: req.headers.authorization || '',
            },
            body: Buffer.concat(chunks),
          }));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          // Pass chunks through as they arrive so /api/process still streams.
          const reader = response.body?.getReader();
          for (let r = await reader?.read(); r && !r.done; r = await reader!.read()) res.write(r.value);
          res.end();
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server-side only: lets the api handlers read keys from .env in dev. Nothing here reaches the browser.
  process.env = { ...loadEnv(mode, '.', ''), ...process.env };
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [
      tailwindcss(),
      devApiRoutes(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      }
    }
  };
});
