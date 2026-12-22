'use strict';
// Independent kit + inspection regression using the shipped single-file app.
// No network service, previous-version executable, or account is needed.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium,firefox,webkit}=require('playwright');
const engine=process.env.LOAN_ENGINE||'chromium';
const target=pathToFileURL(path.resolve(process.argv[2]||'dist/index.html')).href;
const evidence=process.env.LOAN_FEATURE_EVIDENCE_DIR;
const key='loan-board:state:v1';
const ja='ja',en='en',one='Rig 01',two='Rig 02',spare='+Spare "clip", 03',kitName='Cedar kit / 撮影セット',person='Training crew';
const expected={
  archived:/archived|アーカイブ/i,checkedOut:/checked out|貸出中/i,
  inspection:/inspection|点検/i,missing:/missing|not found|未登録|見つかりません|見つからない|登録なし|台帳にありません/i
};
async function run(browser,locale,width){
  const height=width===320?650:900;
  const ctx=await browser.newContext({viewport:{width,height},locale,hasTouch:width===320,acceptDownloads:true,reducedMotion:'reduce'});
  const p=await ctx.newPage(),$=s=>p.locator(s),errors=[],requests=[];
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  await ctx.route(/^https?:/i,r=>{requests.push(r.request().url());return r.abort('internetdisconnected');});
  const snapshot=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const count=async(s,n)=>assert.equal((await $(s).textContent()).trim(),String(n),s);
  const items=()=>p.locator('[data-checkout-item]');
  const select=async(name)=>{await $('#checkoutItemSearch').fill(name);await items().check();await $('#checkoutItemSearch').fill('');};
  const selectBorrower=async()=>{
    await $('#checkoutBorrowerQuery').fill(person);
    const found=$('[data-checkout-borrower-id]');
    if(await found.count())await found.click();else await $('[data-new-checkout-borrower]').click();
  };
  const register=async(name,code)=>{
    await $('#itemName').fill(name);await $('#itemCode').fill(code);await $('#itemForm [type=submit]').click();
  };
  const out=async(s)=>{
    const [d]=await Promise.all([p.waitForEvent('download'),$(s).click()]);
    assert.equal(await d.failure(),null);
    return fs.readFile(await d.path());
  };
  const reply=async(f,accept)=>{
    const event=p.waitForEvent('dialog').then(d=>d[accept?'accept':'dismiss']());
    await Promise.all([event,f()]);
  };
  const restore=async(bytes,accept=true)=>{
    const f={name:'qa-lending-board.json',mimeType:'application/json',buffer:bytes};
    await reply(()=>$('#restoreBackupInput').setInputFiles(f),accept);
  };
  const record=async(kind)=>p.waitForFunction(({key,kind})=>JSON.parse(localStorage.getItem(key))?.data.events.at(-1)?.type===kind,{key,kind});
  const isUnavailable=async(kind)=>{
    const status=$('[data-kit-status]').filter({hasText:expected[kind]});
    assert((await status.count())>0,'kit identifies '+kind+' member');
    const apply=$('[data-kit-select]');
    if(await apply.isEnabled())await apply.click();
    else assert(await apply.isDisabled());
    assert(await $('#checkoutButton').isDisabled(),'an incomplete kit is never submittable');
    await count('#selectedItemCount',0);
  };
  const shot=async(name,selector)=>{
    if(!evidence)return;
    await fs.mkdir(evidence,{recursive:true});
    if(selector)await $(selector).scrollIntoViewIfNeeded();
    await p.screenshot({path:path.join(evidence,engine+'-'+locale+'-'+width+'-'+name+'.png')});
  };
  const formOpen=async()=>{
    if(!await $('#kitName').isVisible())await $('#kitTools summary').click();
  };
  try{
    await p.goto(target);await $('#helpButton').waitFor();
    if(await $('html').getAttribute('lang')!==locale)await $('#languageButton').click();
    await $('#boardName').fill('Synthetic training desk');
    await register(one,'RIG-01');await register(two,'RIG-02');await register(spare,'SPARE-03');
    await formOpen();
    assert(await $('#saveKitButton').isDisabled(),'no empty kit');
    await select(one);await select(two);
    await $('#kitName').fill(kitName);await $('#saveKitButton').click();
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.data.kits?.length===1,key);
    const saved=(await snapshot()).data;
    const [alpha,beta,extra]=saved.items.map(i=>i.itemId);
    const firstKit=saved.kits[0];
    assert.deepEqual(firstKit.members.map(m=>m.itemId).sort(),[alpha,beta].sort());
    await p.reload();await formOpen();await selectBorrower();await select(spare);
    await $('[data-kit-select]').click();
    assert.deepEqual((await p.locator('[data-checkout-item]:checked').evaluateAll(els=>els.map(e=>e.value))).sort(),[alpha,beta].sort(),'applying exact kit replaces unrelated prior selections');
    assert(await p.locator('[data-checkout-item]').evaluateAll(boxes=>boxes.every(cb=>cb.disabled)),'active complete kit is not silently editable as partial');
    await shot('kit','#kitTools');
    await $('#checkoutButton').click();await record('checkout');await count('#outstandingCount',2);
    assert.deepEqual((await snapshot()).data.events.at(-1).itemIds.slice().sort(),[alpha,beta].sort());
    assert.equal((await snapshot()).data.items.find(i=>i.itemId===extra).status,'available');
    await formOpen();await selectBorrower();await isUnavailable('checkedOut');
    await $('[data-board-partial-return]').click();
    await $('#returnItemSearch').fill('RIG-01');
    await $('[data-return-item="'+alpha+'"]').check();
    await $('[data-return-inspection="'+alpha+'"]').check();
    await $('#cancelPartialReturn').click();
    await count('#outstandingCount',2);
    await $('#startPartialReturn').click();
    assert.equal(await p.locator('[data-return-inspection]:checked').count(),0);
    assert.equal(await p.locator('[data-return-item]:checked').count(),0);
    await $('[data-return-item="'+alpha+'"]').check();
    await $('[data-return-inspection="'+alpha+'"]').check();
    if(await $('[data-return-inspection="'+beta+'"]').isEnabled())await $('[data-return-inspection="'+beta+'"]').check();
    await $('#returnItemSearch').fill('RIG-02');
    const toggle=locale===ja?en:ja;await $('#languageButton').click();
    assert.equal(await $('html').getAttribute('lang'),toggle);
    assert.equal(await $('#returnItemSearch').inputValue(),'RIG-02');
    await $('#languageButton').click();assert.equal(await $('html').getAttribute('lang'),locale);
    await shot('partial','#returnDetail');
    await $('#returnSelectedButton').click();await record('return');
    await count('#outstandingCount',1);await count('#availableItemCount',1);
    const part=(await snapshot()).data;
    assert.equal(part.items.find(i=>i.itemId===alpha).status,'needs-inspection');
    assert.equal(part.items.find(i=>i.itemId===beta).status,'checked-out','documenting inspection cannot return an unselected item');
    assert.deepEqual(part.events.at(-1).inspectionItemIds,[alpha]);
    assert.equal(await $('[data-checkout-item="'+alpha+'"]').count(),0);
    const toast=await $('#appToast').boundingBox();
    assert(toast && toast.height<=114 && toast.x>=0 && toast.x+toast.width<=width+1,'Undo toast remains compact, readable and within the viewport');
    if(width===320){assert(toast.width>=160,'mobile Undo toast has a readable message column');}
    await shot('hold','#inspectionList');
    await p.reload();await count('#outstandingCount',1);await count('#availableItemCount',1);
    assert.equal(await $('[data-clear-inspection="'+alpha+'"]').count(),1);
    await $('[data-history-undo]').click();await record('undo');
    await count('#outstandingCount',2);await count('#availableItemCount',1);
    assert.equal(await $('[data-clear-inspection="'+alpha+'"]').count(),0);
    assert.equal((await snapshot()).data.items.find(i=>i.itemId===alpha).currentCheckoutAt,saved.items.find(i=>i.itemId===alpha).currentCheckoutAt || part.events[0].timestamp);

    // Once both objects have come back, one hold alone blocks the entire saved kit.
    await $('[data-board-partial-return]').click();
    await $('[data-return-item="'+alpha+'"]').check();
    await $('[data-return-inspection="'+alpha+'"]').check();
    await $('[data-return-item="'+beta+'"]').check();
    await $('#returnSelectedButton').click();
    await record('return');await count('#outstandingCount',0);await count('#availableItemCount',2);
    await formOpen();await selectBorrower();await isUnavailable('inspection');

    // The actual exports honor quoting, availability, and checkout history.
    const csv=await out('#exportItemsCsvButton');
    assert.deepEqual([...csv.subarray(0,3)],[239,187,191]);
    assert.match(csv.toString('utf8'),/"'\+Spare ""clip"", 03"/);
    const lineForAlpha=csv.toString('utf8').split('\r\n').find(line=>line.includes('"RIG-01"'));
    assert.match(lineForAlpha,expected.inspection);
    const history=(await out('#exportHistoryCsvButton')).toString('utf8');
    assert.match(history,expected.inspection);
    const markedRows=history.split('\r\n').filter(line=>line.includes('"RIG-01"') && line.endsWith(locale===ja?'"はい"':'"Yes"'));
    assert.equal(markedRows.length,2,'both inspection-marked returns remain in CSV even after Undo');
    const full=await out('#downloadBackupButton');
    const heldEnvelope=JSON.parse(full);
    assert.equal(heldEnvelope.schemaVersion,2);
    assert.deepEqual(heldEnvelope.data.kits[0],firstKit);

    // Inspection clearance restores checkout eligibility without a new return.
    await $('[data-clear-inspection="'+alpha+'"]').click();await record('inspection-cleared');
    await count('#outstandingCount',0);await count('#availableItemCount',3);
    assert.equal((await snapshot()).data.events.at(-1).borrowerId,null);
    const afterClear=(await snapshot()).data;
    await restore(full,false);
    assert.deepEqual((await snapshot()).data,afterClear,'cancel is nonmutating');
    await p.evaluate(k=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){if(key===k)throw new DOMException('Synthetic quota','QuotaExceededError');return original.call(this,key,value);};
    },key);
    await restore(full,true);
    assert(await $('#replacementError').isVisible());
    assert.deepEqual((await snapshot()).data,afterClear,'rejected write cannot replace prior state');
    await count('#availableItemCount',3);
    await p.reload();
    await restore(full,true);await count('#availableItemCount',2);await p.reload();
    assert.deepEqual((await snapshot()).data,heldEnvelope.data);
    await count('#availableItemCount',2);
    await $('[data-clear-inspection="'+alpha+'"]').click();await record('inspection-cleared');

    // Cleared equipment can actually go back out, then a bulk return can flag only one unit.
    await formOpen();await selectBorrower();await $('[data-kit-select]').click();
    await $('#checkoutButton').click();await record('checkout');await count('#outstandingCount',2);
    await $('[data-return-borrower-id]').click();
    await $('[data-return-inspection="'+beta+'"]').check();
    await $('#returnAllButton').click();await record('return');
    await count('#outstandingCount',0);await count('#availableItemCount',2);
    assert.deepEqual((await snapshot()).data.events.at(-1).inspectionItemIds,[beta]);
    await $('[data-clear-inspection="'+beta+'"]').click();await record('inspection-cleared');
    await count('#availableItemCount',3);

    // If a kit becomes invalid after selection, a stale selection may not lend its surviving part.
    await formOpen();await selectBorrower();await $('[data-kit-select]').click();
    await $('#itemManagementSearch').fill('RIG-02');
    await $('[data-archive-item="'+beta+'"]').click();
    assert(await $('#checkoutButton').isDisabled(),'archiving an active kit member blocks checkout');
    const now=(await out('#downloadBackupButton'));
    assert.equal(JSON.parse(now).data.events.at(-1).type,'inspection-cleared');
    if(await $('#clearKitButton').isVisible())await $('#clearKitButton').click();
    await formOpen();await selectBorrower();await isUnavailable('archived');

    // Imported missing members remain visible as unavailable references, not silently deleted.
    const absent=JSON.parse(now);
    absent.data.kits.push({kitId:'legacy-empty-lookup',name:'Missing training kit',members:[{itemId:'gone-001',name:'Missing rig',code:'GONE-01'},{itemId:extra,name:spare,code:'SPARE-03'}]});
    await restore(Buffer.from(JSON.stringify(absent)));
    await p.reload();await formOpen();
    assert.match((await $('[data-kit-status]').allTextContents()).join(' '),expected.missing);
    assert.equal(JSON.parse(await out('#downloadBackupButton')).data.kits.at(-1).members[0].itemId,'gone-001');
    const missingButton=$('[data-kit-select="legacy-empty-lookup"]');
    if(await missingButton.isEnabled())await missingButton.click();
    await count('#selectedItemCount',0);
    // Bad v2 references cannot be silently normalized into a smaller selectable kit.
    const duplicate=structuredClone(absent);
    duplicate.data.kits.at(-1).members.push(duplicate.data.kits.at(-1).members[0]);
    await $('#restoreBackupInput').setInputFiles({name:'invalid-kit.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(duplicate))});
    await p.waitForFunction(()=>/not a valid|有効なJSONバックアップではありません/i.test(document.querySelector('#appToastMessage').textContent));
    assert.equal((await snapshot()).data.kits.at(-1).members.length,2);
    await shot('missing','#kitTools');
    const deleting=$('[data-kit-delete="legacy-empty-lookup"]');
    await reply(()=>deleting.click(),false);
    assert.equal(await deleting.count(),1);
    await reply(()=>deleting.click(),true);
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.data.kits?.length===1,key);
    assert.equal((await snapshot()).data.items.length,3);
    assert.equal((await snapshot()).data.events.at(-1).type,'inspection-cleared');

    // Data controls stay keyboard-readable and easy to hit without a wall of outlined buttons.
    const dataNav=$('a[href="#dataSection"]');
    await dataNav.focus();await p.keyboard.press('Enter');
    await $('#downloadBackupButton').focus();await p.keyboard.press('Tab');
    assert(await $('#restoreBackupButton').evaluate(e=>document.activeElement===e));
    const [picker]=await Promise.all([p.waitForEvent('filechooser'),$('#restoreBackupButton').press('Enter')]);
    assert.equal(await picker.element().getAttribute('id'),'restoreBackupInput','preserves native file picker');
    await picker.setFiles([]);
    assert.equal((await snapshot()).data.kits.length,1,'cancelled file picker does not change state');
    const buttonGeometry=await $('#dataSection button').evaluateAll(buttons=>buttons.map(b=>{
      const rect=b.getBoundingClientRect(),style=getComputedStyle(b);
      return {id:b.id,w:rect.width,h:rect.height,r:style.borderTopLeftRadius,border:style.borderTopWidth};
    }));
    assert.equal(buttonGeometry.length,6,'backup/restore, 3 CSV downloads, and reset remain');
    assert(buttonGeometry.every(b=>b.w>=44 && b.h>=44),'all data actions still have generous click/touch targets');
    assert(buttonGeometry.filter(b=>parseFloat(b.border)>0).length<=1,'data actions no longer repeat boxed buttons');
    assert.equal(await $('#storageStatus').getAttribute('role'),'status');
    if(evidence)await $('#dataSection').screenshot({path:path.join(evidence,engine+'-'+locale+'-'+width+'-data-panel.png')});
    await shot('data','#dataSection');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no page spill');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS',engine,browser.version(),locale,width+'px:',kitName,'exact lending / checked-out & held & archive & missing reasons / per-item review / Undo / cleared entry / JSON v2 / CSV quotes / offline');
  }finally{await ctx.close();}
}
(async()=>{
  const browser=await ({chromium,firefox,webkit}[engine]).launch(process.env.LOAN_BROWSER_PATH?{executablePath:process.env.LOAN_BROWSER_PATH}:{});
  try{for(const [locale,width] of [[ja,320],[en,1360]])await run(browser,locale,width);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
