/**
 * Server entry point
 * Starts the Express server
 */

import 'dotenv/config';
import { createApp, createDefaultDependencies } from './api/app';

const PORT = process.env.PORT || 4000;

const deps = createDefaultDependencies();
const app = createApp(deps);

app.listen(PORT, () => {
  console.log(`Rule Engine API server running on port ${PORT}`);
});
