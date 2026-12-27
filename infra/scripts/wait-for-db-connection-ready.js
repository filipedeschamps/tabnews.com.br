/* eslint-disable no-console */
const retry = require('async-retry');
const { Client } = require('pg');

/**
 * Wait until Postgres accepts connections, using the same `DATABASE_URL` that the migrations use.
 * Connecting directly works for any Postgres (Docker Compose, a native install, CI services),
 * not only for a container named `postgres-dev`.
 */
const healthCheckDB = async () => {
  return await retry(
    async (bail, tries) => {
      if (tries > 25) {
        console.log(
          `> Trying to connect to Database #${tries}. Are you running the postgres container? Run npm run services:up to start database service`,
        );
      }

      const client = new Client({ connectionString: process.env.DATABASE_URL });

      try {
        await client.connect();
        await client.query('SELECT 1;');
        console.log('health check postgres: accepting connections');
      } catch (error) {
        console.log(`health check postgres: ${error.code || error.message}`);
        console.log('Failed to connect to database. A new attempt will be made in 3 seconds ...');
        throw error;
      } finally {
        await client.end().catch(() => {});
      }
    },
    {
      forever: true,
      minTimeout: 3000,
      maxTimeout: 3000,
      factor: 1.1,
    },
  );
};

(async () => {
  await healthCheckDB();
})();
