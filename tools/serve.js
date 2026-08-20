/* 自媒体创作工具台 - 本地静态服务
 * 用法：node tools/serve.js [端口]   默认端口 8899
 * 访问：http://127.0.0.1:8899/
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.normalize(path.join(__dirname, '..'));
const PORT = Number(process.argv[2]) || 8899;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0];
  try { url = decodeURIComponent(url); } catch (e) {}
  if (url === '/' || url === '/index.html') url = '/自媒体创作工具台.html';
  const file = path.normalize(path.join(ROOT, url));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404 Not Found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('Media Creator Studio v2 → http://127.0.0.1:' + PORT + '/');
});
