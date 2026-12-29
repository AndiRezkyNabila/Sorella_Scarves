import { fork } from 'node:child_process';
import { createServer } from 'node:http';
import { shopApp, recommendationApp } from './apps.mjs';
import { Accounts } from './accounts.mjs';

async function listen(app, port, host = '0.0.0.0') {

  const server = createServer(app);

  const open = number => new Promise((resolve, reject) => {

    server.once('error', reject);

    server.listen(number, host, () => {
      server.removeListener('error', reject);
      resolve();
    });

  });

  try {
    await open(port);
  }

  catch (error) {

    if (
      error.code !== 'EADDRINUSE' ||
      host !== '127.0.0.1'
    ) throw error;

    await open(0);

  }

  return `http://127.0.0.1:${server.address().port}`;

}

// LAYANAN REKOMENDASI

if (process.argv[2] === '--recommendations') {

  process.on('disconnect', () => process.exit(0));

  const url = await listen(
    recommendationApp(process.argv[3]),
    Number(process.env.REC_PORT ?? 0),
    '127.0.0.1'
  );

  process.send({ url });

}

// SERVER UTAMA

else {

  let recommendations;

  const url = await listen(
    shopApp(() => recommendations, new Accounts()),
    Number(process.env.PORT ?? 3100),
    process.env.HOST || '0.0.0.0'
  );

  const child = fork(
    new URL('./start.mjs', import.meta.url),
    ['--recommendations', url]
  );

  child.on('message', message => {

    recommendations = message.url;

    console.log(
      `Sorella Scarves: ${url}\nLayanan rekomendasi: ${recommendations}`
    );

  });

  child.on('exit', () => {
    recommendations = undefined;
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {

    process.once(signal, () => {

      child.kill();
      process.exit(0);

    });

  }

}