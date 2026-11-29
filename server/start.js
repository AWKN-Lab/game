import { createApp } from './app.js';
import { config } from './config.js';
import { closeDatabase } from './db/database.js';

const app = createApp();
// 8787 是约定口（nginx / deploy.sh 都指向它）。本地跑时若已被别的进程占了，
// 往后顺延最多 5 个口并打印实际端口，不再直接崩掉。
const MAX_SHIFT = 5;
let server = null;
let announced = false;

function listen(port, shift = 0) {
  const s = app.listen(port, config.host, () => {
    // Express 的 app.listen 会复用同一个 server 实例，重试时 listening 回调可能触发多遍，
    // 这里只认第一次成功的那一次。
    if (announced) return;
    announced = true;
    const actual = s.address().port;
    console.log(JSON.stringify({
      level: 'info',
      message: 'time-theater server started',
      url: `http://${config.host}:${actual}`,
      mvp: `http://${config.host}:${actual}/ai-mvp.html`,
      aiConfigured: Boolean(config.aiApiKey),
      portShifted: actual !== config.port
    }));
    server = s;
  });

  s.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && shift < MAX_SHIFT) {
      const next = port + 1;
      console.log(JSON.stringify({ level: 'warn', message: 'port in use, trying next', from: port, to: next }));
      listen(next, shift + 1);
      return;
    }
    console.error(JSON.stringify({ level: 'error', message: 'listen failed', port, code: err.code }));
    process.exit(1);
  });

  return s;
}

listen(config.port);

function shutdown(signal) {
  console.log(JSON.stringify({ level: 'info', message: 'shutdown', signal }));
  if (!server) {
    closeDatabase();
    process.exit(0);
    return;
  }
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
