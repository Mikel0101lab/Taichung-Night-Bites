import { createApp } from './app.js';
import { config } from './config.js';

// Note: starting the server never seeds or resets the database.
const app = createApp();
app.listen(config.port, () => {
  console.log(`Taichung Night Bites API listening on http://localhost:${config.port} (${config.nodeEnv})`);
});
