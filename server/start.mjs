import { fork } from 'node:child_process';
import { createServer } from 'node:http';
import { shopApp, recommendationApp } from './apps.mjs';
import { Accounts } from './accounts.mjs';

async function listen(app, port) {
  const server = createServer(app);
  const open = number => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(number, '127.0.0.1', () => { server.removeListener('error', reject); resolve(); });
  });
  try { await open(port); }
  catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    await open(0);
  }
  return `http://127.0.0.1:${server.address().port}`;
}

if (process.argv[2] === '--recommendations') {
  process.on('disconnect', () => process.exit(0));
  const url = await listen(recommendationApp(process.argv[3]), Number(process.env.REC_PORT ?? 0));
  process.send({ url });
} else {
  let recommendations;
  const url = await listen(shopApp(() => recommendations, new Accounts()), Number(process.env.PORT ?? 3100));
  const child = fork(new URL('./start.mjs', import.meta.url), ['--recommendations', url]);
  child.on('message', message => {
    recommendations = message.url;
    console.log(`Sorella Scarves: ${url}\nLayanan rekomendasi: ${recommendations}`);
  });
  child.on('exit', () => { recommendations = undefined; });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { child.kill(); process.exit(0); });
}