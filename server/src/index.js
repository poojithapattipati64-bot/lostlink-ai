import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createInfra } from './repo/index.js';
import { seedDemo } from './seed.js';

const config = loadConfig();
const infra = await createInfra(config);
const app = createApp({ config, ...infra });
if (config.seedDemo) {
  if (!config.demoPassword) throw new Error('SEED_DEMO requires DEMO_PASSWORD');
  await seedDemo(app.locals.agents, infra.repo, config.demoPassword);
  console.log('Seeded demo data: admin@lostlink.demo / asha@lostlink.demo / ravi@lostlink.demo');
}
app.listen(config.port, () => console.log(`LostLink AI listening on :${config.port} (firebase=${config.useFirebase}, gemini=${Boolean(config.geminiApiKey)})`));
