import { createDatabase } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3001);
const db = createDatabase();
const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Ajaia Docs server listening on http://localhost:${PORT}`);
});
