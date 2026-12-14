import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';

const PORT = Number(process.env.PORT || 4100);

export function createPortalApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      frameguard: { action: 'deny' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
        },
      },
    })
  );
  app.use(
    cors({
      origin: [
        'http://localhost:5174',
        'http://127.0.0.1:5174',
        'http://localhost:4100',
        'http://127.0.0.1:4100',
      ],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'mtihani-platform',
      port: PORT,
      modules: [
        'core-engine',
        'teacher-module',
        'institution-admin',
        'platform-admin',
        'analytics-module',
        'marketing-module',
      ],
    });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  if (fs.existsSync(distIndex)) {
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get(
      '/{*splat}',
      (req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(distIndex);
      }
    );
  }

  return app;
}

const isEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(process.cwd(), 'server', 'index.ts').toLowerCase();

if (isEntry) {
  const app = createPortalApp();
  app.listen(PORT, () => {
    console.log(
      `Mtihani Platform multi-view suite listening on http://localhost:${PORT}`
    );
  });
}
