import { createMtihaniPlatformApp } from './app.ts';

const PORT = Number(process.env.PORT || 4100);
const HOST = process.env.HOST || '0.0.0.0';

createMtihaniPlatformApp()
  .then(({ app, pool, close }) => {
    const server = app.listen(PORT, HOST, () => {
      const stats = pool.getPoolStats();
      console.log(
        `Mtihani Platform listening on http://localhost:${PORT} [host=${HOST}, db=${stats.engine}, maxPool=${stats.maxConnections}]`
      );
    });

    const shutdown = async (signal: string) => {
      console.log(`[Mtihani] Received ${signal}, shutting down cleanly...`);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await close();
      process.exit(0);
    };

    process.on('SIGTERM', () => void shutdown('SIGTERM'));
    process.on('SIGINT', () => void shutdown('SIGINT'));
  })
  .catch((err) => {
    console.error('Failed to start Mtihani Platform:', err);
    process.exit(1);
  });
