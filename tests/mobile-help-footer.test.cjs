const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../src/index.template.html'),'utf8');
test('phone informational footer is omitted; desktop has license, version and repository',()=>{
  assert.match(html,/@media\s*\(max-width:\s*620px\)\s*{\s*body\s*>\s*footer\s*{\s*display:\s*none/);
  const footer=html.match(/<footer\b[^]*?<\/footer>/)[0];
  assert.match(footer,/(?:id="footerVersion"|v<!--BK:VERSION-->)/);assert.match(footer,/(?:MIT License|<!--BK:LICENSE-->)/);assert.match(footer,/github\.com\/ttomohisa\/htmlapps-loan-board/);
});
test('one app information disclosure, at the end of Help, with a complete MIT license',()=>{
  const h=html.match(/<dialog id="helpDialog"[^]*?<\/dialog>/)[0];
  for(const id of ['buildVersion','builtAt','appLicenseText']){
    assert.ok(h.includes('id="'+id+'"'));assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
  }
  assert.match(h,/<details data-bk-about class="build-details">/);assert.match(h,/<details data-bk-license class="license-details">/);
  assert.match(h,/Permission is hereby granted/);assert.match(h,/IN CONNECTION WITH THE SOFTWARE/);
  assert.match(h,/<\/details>[\s\S]*?data-bk-copy[\s\S]*?<\/details>\s*(?:<\/div>\s*)+<\/dialog>$/);
});

test('the footer identifies the main license', () => {
  const dir = require('node:path').join(__dirname, '..');
  const read = f => require('node:fs').readFileSync(require('node:path').join(dir,f), 'utf8');
  assert.equal(JSON.parse(read('src/app-info.json')).license, 'MIT License');
  const footer = read('src/index.template.html').match(/<footer\b[\s\S]*?<\/footer>/)[0];
  assert.ok(footer.includes('<!--BK:LICENSE-->') || footer.includes('MIT License'));
  assert.ok(read('LICENSE').includes('MIT License'));
});
