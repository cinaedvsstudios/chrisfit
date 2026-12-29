const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const scope = 'https://example.test/chrisfit/';
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest')));
function boot() {
  const handlers = {}, entries = new Map(), deleted = [], fetched = [];
  let claimed = false;
  const cache = { async addAll(requests) {
    for (const req of requests) entries.set(req.url, 'asset:' + req.url);
  }, async match(url) { return entries.get(url); } };
  const ctx = {
    URL, Request,
    self: { registration: {scope}, clients: {claim: async () => {claimed = true;}},
      addEventListener: (name, fn) => {handlers[name] = fn;} },
    caches: {open: async () => cache, keys: async () => ['chrisfit-shell-v2.20','other-app','chrisfit-shell-v2.21'],
      delete: async key => {deleted.push(key);} },
    fetch: async req => {fetched.push(req.url); return 'network';}
  };
  vm.runInNewContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),ctx);
  const lifecycle = async name => { let task; handlers[name]({waitUntil(p){task=p;}}); await task; };
  const intercept = (url, method='GET', mode='cors') => {
    let output; handlers.fetch({request:{url,method,mode},respondWith(p){output=p;}}); return output;
  };
  return {entries,deleted,fetched,lifecycle,intercept,claimed:()=>claimed};
}
test('manifest has subdirectory-safe standalone install metadata and correct PNG dimensions', () => {
  assert.equal(manifest.start_url,'./'); assert.equal(manifest.scope,'./'); assert.equal(manifest.display,'standalone');
  assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/rel="manifest" href="manifest.webmanifest"/);
  for (const icon of manifest.icons) {
    const bytes=fs.readFileSync(path.join(root,icon.src)); const [w,h]=icon.sizes.split('x').map(Number);
    assert.equal(bytes.readUInt32BE(16),w); assert.equal(bytes.readUInt32BE(20),h);
  }
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
});
test('install caches every runtime JS/CSS file and navigates to cached index offline', async () => {
  const sw=boot(); await sw.lifecycle('install');
  for(const dir of ['js','css']) for(const file of fs.readdirSync(path.join(root,dir))) {
    if(file==='config.example.js') continue;
    assert.ok(sw.entries.has(scope+dir+'/'+file), file);
  }
  for(const url of sw.entries.keys()) assert.ok(fs.existsSync(path.join(root,url.slice(scope.length))));
  assert.equal(await sw.intercept(scope,'GET','navigate'),'asset:'+scope+'index.html');
  assert.equal(await sw.intercept(scope+'?launch=1','GET','navigate'),'asset:'+scope+'index.html');
  assert.equal(await sw.intercept(scope+'js/app.js'),'asset:'+scope+'js/app.js');
  assert.equal(sw.fetched.length,0);
});
test('external API, POST, unrelated scope and unknown files are not intercepted', async () => {
  const sw=boot(); await sw.lifecycle('install');
  for(const [url,method] of [['https://script.google.com/macros/s/example/exec?action=manifest','GET'],
    ['https://script.google.com/macros/s/example/exec?action=batch','POST'],
    [scope+'index.html','POST'],['https://example.test/other/index.html','GET'],
    [scope+'js/app.js?query=1','GET'],[scope+'unknown.json','GET']]) assert.equal(sw.intercept(url,method),undefined);
});
test('activation removes only obsolete ChrisFit shell caches', async () => {
  const sw=boot(); await sw.lifecycle('activate');
  assert.deepEqual(sw.deleted,['chrisfit-shell-v2.20']); assert.ok(sw.claimed());
});
