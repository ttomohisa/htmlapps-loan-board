const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../src/index.template.html'),'utf8');
test('phone informational footer is omitted; desktop has license, version and repository',()=>{
  assert.match(html,/@media\s*\(max-width:\s*620px\)\s*{\s*body\s*>\s*footer\s*{\s*display:\s*none/);
  const footer=html.match(/<footer\b[^]*?<\/footer>/)[0];
  assert.match(footer,/id="footerVersion"/);assert.match(footer,/MIT License/);assert.match(footer,/github\.com\/ttomohisa\/htmlapps-loan-board/);
});
test('one app information disclosure, at the end of Help, with a complete MIT license',()=>{
  const h=html.match(/<dialog id="helpDialog"[^]*?<\/dialog>/)[0];
  for(const id of ['buildVersion','builtAt','appLicenseText']){
    assert.ok(h.includes('id="'+id+'"'));assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
  }
  assert.match(h,/<details class="build-details">/);assert.match(h,/<details class="license-details">/);
  assert.match(h,/Permission is hereby granted/);assert.match(h,/IN CONNECTION WITH THE SOFTWARE/);
  assert.match(h,/<\/details>\s*<\/details>\s*(?:<\/div>\s*)+<\/dialog>$/);
});
