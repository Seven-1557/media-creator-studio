/* GitHub 上传辅助脚本
 * 用法：GH_UPLOAD_TOKEN=<token> node tools/github-upload.js [--create] [--owner <login>]
 * 读取环境变量 GH_UPLOAD_TOKEN，验证令牌并检查/创建仓库
 * 退出码：0=仓库已存在（或创建成功） 3=仓库不存在（未创建） 1=令牌无效/其他错误
 */
const https = require('https');
const token = process.env.GH_UPLOAD_TOKEN;
if (!token) { console.error('缺少 GH_UPLOAD_TOKEN'); process.exit(2); }
const REPO = 'media-creator-studio';
const DESCRIPTION = '自媒体创作工具台 - 一站式自媒体创作工作流：账号定位/选材素材/创作打磨/多平台发布/数据复盘（纯前端单文件）';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const r = https.request({
      host: 'api.github.com', path, method,
      headers: {
        'User-Agent': 'dsh-upload', 'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token,
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
      },
    }, (res) => {
      let buf = '';
      res.on('data', (d) => (buf += d));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(buf); } catch (e) {}
        resolve({ status: res.statusCode, json, raw: buf.slice(0, 300) });
      });
    });
    r.on('error', reject);
    r.setTimeout(20000, () => { r.destroy(new Error('timeout')); });
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  const me = await req('GET', '/user');
  if (me.status !== 200) { console.error('令牌无效：HTTP ' + me.status + ' ' + me.raw); process.exit(1); }
  const login = me.json.login;
  const ownerIdx = process.argv.indexOf('--owner');
  const owner = ownerIdx >= 0 ? process.argv[ownerIdx + 1] : login;

  const exist = await req('GET', '/repos/' + owner + '/' + REPO);
  if (exist.status === 200) {
    console.log('仓库已存在：' + exist.json.html_url);
    process.exit(0);
  }
  if (exist.status !== 404) { console.error('查询仓库异常：HTTP ' + exist.status + ' ' + exist.raw); process.exit(1); }

  if (!process.argv.includes('--create')) {
    console.log('仓库尚不存在：https://github.com/' + owner + '/' + REPO + '（请先在网页创建，或加 --create 由脚本创建）');
    process.exit(3);
  }
  const created = await req('POST', '/user/repos', {
    name: REPO, description: DESCRIPTION, private: false, auto_init: false,
    has_issues: true, has_wiki: true,
  });
  if (created.status === 201) { console.log('✅ 仓库创建成功：' + created.json.html_url); process.exit(0); }
  console.error('创建失败：HTTP ' + created.status + ' ' + created.raw);
  process.exit(1);
})().catch((e) => { console.error('网络错误：' + e.message); process.exit(1); });
