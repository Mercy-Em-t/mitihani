import { createMtihaniPlatformApp } from './app.ts';

const PORT = Number(process.env.PORT || 4100);

createMtihaniPlatformApp()
  .then(({ app, pool }) => {
    app.listen(PORT, () => {
      const stats = pool.getPoolStats();
      console.log(
        `Mtihani Platform listening on http://localhost:${PORT} [db=${stats.engine}, maxPool=${stats.maxConnections}]`
      );
    });
  })
  .catch((err) => {
    console.error('Failed to start Mtihani Platform:', err);
    process.exit(1);
  });
