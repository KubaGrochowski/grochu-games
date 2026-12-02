/**
 * Serwer gry Grochu Games — na razie tylko szkielet z /health.
 * Socket.IO (obecność, zaproszenia, bitwy, skrzynki) dochodzi w etapach 5–12.
 */
import { createServer } from 'node:http';
import { ITEMS } from '@grochu/shared';

const PORT = Number(process.env.PORT ?? 3001);

const server = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, items: ITEMS.length }));
    return;
  }
  res.writeHead(404).end();
});

server.listen(PORT, () => {
  console.log(`[grochu] serwer działa na http://localhost:${PORT}`);
});
