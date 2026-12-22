'use strict';
// End-to-end coverage of the real local HTML. No host, account, fixtures on a server,
// or new runtime dependency. Use the same Playwright install as mobile-layout.browser.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium, firefox, webkit} = require('playwright');
const engine = process.env.LOAN_ENGINE || 'chromium';
const target = pathToFileURL(path.resolve(process.argv[2] || 'dist/index.html')).href;
const key = 'loan-board:state:v1';

async function run(browser, locale, width) {
  const height = width === 320 ? 640 : 900;
  const context = await browser.newContext({viewport:{width,height}, hasTouch:width===320, locale,
    reducedMotion:'reduce', acceptDownloads:true});
  const page = await context.newPage();
  const errors = [], externalRequests = [];
  page.on('pageerror', e => errors.push(e.message));
  await context.route(/^https?:/i, route => {
    externalRequests.push(route.request().url());
    return route.abort('internetdisconnected');
  });
  const $ = selector => page.locator(selector);
  const text = async selector => (await $(selector).textContent()).trim();
  const count = async (selector, n) => assert.equal(await text(selector), String(n), selector);
  const held = n => count('#outstandingCount', n);
  const setLang = async value => {
    if (await $('html').getAttribute('lang') !== value) await $('#languageButton').click();
    assert.equal(await $('html').getAttribute('lang'), value);
  };
  const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const flush = async n => {
    await page.waitForFunction(({key,n}) => {
      const e=JSON.parse(localStorage.getItem(key));
      return !!e && e.data.events.length===n;
    },{key,n});
    return (await saved()).data;
  };
  const download = async selector => {
    const [file] = await Promise.all([page.waitForEvent('download'), $(selector).click()]);
    assert.equal(await file.failure(), null);
    return {name:file.suggestedFilename(), bytes:await fs.readFile(await file.path())};
  };
  const replace = async (bytes, choice) => {
    const input = $('#restoreBackupInput');
    const upload = {name:'synthetic-board.json', mimeType:'application/json', buffer:bytes};
    if (choice === undefined) { await input.setInputFiles(upload); return; }
    const answer = page.waitForEvent('dialog').then(d => d[choice ? 'accept':'dismiss']());
    await Promise.all([answer,input.setInputFiles(upload)]);
  };
  const reset = async choice => {
    const done = page.waitForEvent('dialog').then(d => d[choice ? 'accept':'dismiss']());
    await Promise.all([done,$('#resetDataButton').click()]);
  };
  // Never use a real borrower. All state is private to this fresh browser context.
  try {
    await page.goto(target);
    await $('#helpButton').waitFor();
    await setLang(locale);
    await $('#boardName').fill('Synthetic equipment desk');
    await held(0);
    assert(await $('#checkoutButton').isDisabled());
    await $('[data-board-add-item]').focus();await page.keyboard.press('Enter');
    assert(await $('#itemName').evaluate(e=>e===document.activeElement),'first action focuses equipment');
    for (const [name,code] of [['Tripod 01','TR-01'],['Tripod 02','TR-02']]) {
      await $('#itemName').fill(name);
      await $('#itemCode').fill(code);
      await $('#itemForm [type=submit]').click();
    }
    await count('#itemPanelCount',2);
    await $('[data-board-start-checkout]').click();
    assert(await $('#checkoutBorrowerQuery').evaluate(e=>e===document.activeElement),'next action focuses borrower');
    await $('#checkoutBorrowerQuery').fill('Team A');
    await $('[data-new-checkout-borrower]').click();
    await $('[data-checkout-item]').nth(0).check();
    await $('[data-checkout-item]').nth(1).check();
    await $('#checkoutButton').click();
    await held(2);
    assert(await $('#checkoutButton').isDisabled(),'cannot double-checkout');
    const initial = await flush(1);
    assert.equal(initial.borrowers.length,1);
    assert.equal(initial.events[0].type,'checkout');
    assert.equal(initial.items.filter(i => i.status==='checked-out').length,2);
    await page.reload();
    await held(2);
    assert.equal(await $('#boardName').inputValue(),'Synthetic equipment desk');

    // One return stays selected despite a new filter and a language change.
    await $('[data-board-partial-return]').click();
    await $('#returnItemSearch').fill('TR-01');
    await $('[data-return-item]').check();
    await $('#returnItemSearch').fill('TR-02');
    assert.equal(await $('[data-return-item]').count(),1);
    assert(!await $('[data-return-item]').isChecked());
    const other = locale==='ja' ? 'en' : 'ja';
    await setLang(other);
    assert.equal(await $('#returnItemSearch').inputValue(),'TR-02');
    assert(!await $('#returnSelectedButton').isDisabled());
    await $('#cancelPartialReturn').click();
    await held(2);
    await $('#startPartialReturn').click();
    assert.equal(await $('#returnItemSearch').inputValue(),'');
    assert.equal(await $('[data-return-item]:checked').count(),0);
    await $('#returnItemSearch').fill('TR-01');
    await $('[data-return-item]').check();
    await $('#returnItemSearch').fill('TR-02');
    await $('#returnSelectedButton').click();
    await held(1);
    const partial = await flush(2);
    assert.deepEqual(partial.items.map(i=>i.status),['available','checked-out']);
    await $('#historySearch').fill('TR-01');
    assert.equal(await $('[data-history-undo]').count(),1);
    await $('[data-history-undo]').click();
    await held(2);
    const undone=await flush(3);
    assert.deepEqual(undone.items.map(i=>i.currentCheckoutAt),initial.items.map(i=>i.currentCheckoutAt));
    assert.equal(undone.events[2].relatedEventId,partial.events[1].eventId);
    await setLang(locale);

    // Check actual exported bytes, not a toast or a count alone.
    for (const [selector, expected] of [
      ['#exportOutstandingCsvButton','Team A'],
      ['#exportHistoryCsvButton','Team A'],
      ['#exportItemsCsvButton','TR-02']
    ]) {
      const csv = await download(selector);
      assert.match(csv.name,/\.csv$/);
      assert.deepEqual([...csv.bytes.subarray(0,3)],[239,187,191],'UTF-8 BOM');
      assert(csv.bytes.toString('utf8').includes(expected));
    }
    const backup = await download('#downloadBackupButton');
    assert.match(backup.name,/\.json$/);
    const envelope = JSON.parse(backup.bytes);
    assert.equal(envelope.schemaVersion,2);
    assert.deepEqual(envelope.data,undone);

    // Invalid/cancelled/old-format restores, then return the remaining equipment.
    await replace(Buffer.from('not JSON'));
    await page.waitForFunction(() => /not a valid|有効なJSONバックアップではありません/i.test(document.querySelector('#appToastMessage').textContent));
    assert.equal((await saved()).data.items.length,2);
    const {kits: unusedV2Kits, ...v1Data}=envelope.data;
    v1Data.events=v1Data.events.map(({inspectionItemIds: unusedV2Inspections,...event})=>event);
    const old = {...envelope, schemaVersion:1, appVersion:'1.0.4', data:{...v1Data, board:{...v1Data.board,name:'Restored training board'}}};
    const oldBytes=Buffer.from(JSON.stringify(old));
    await replace(oldBytes,false);
    assert.equal(await $('#boardName').inputValue(),'Synthetic equipment desk');
    await reset(false);
    await held(2);
    await reset(true);
    await held(0);
    await flush(0);
    await replace(oldBytes,true);
    await page.waitForFunction(()=>document.querySelector('#boardName').value==='Restored training board');
    await page.reload();
    assert.equal(await $('#boardName').inputValue(),'Restored training board');
    await held(2);
    assert.equal((await saved()).schemaVersion,2);
    assert.deepEqual((await saved()).data.kits,[]);
    await $('[data-board-return-all]').click();
    await held(0);
    assert.equal((await flush(4)).events[3].type,'return');
    assert.equal(await $('#returnBorrowerList [data-return-borrower-id]').count(),0);

    // Throw on the storage write only, leaving the last valid bytes readable.
    // The restore/reset must not announce success, orphan data, or replace the on-screen state.
    const previous=await saved();
    await page.evaluate(k=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if (key===k) throw new DOMException('Synthetic storage quota','QuotaExceededError');
        return original.call(this,key,value);
      };
    },key);
    await replace(backup.bytes,true);
    await page.waitForFunction(()=>!document.querySelector('#replacementError').hidden);
    await held(0);
    assert.equal(await $('#boardName').inputValue(),'Restored training board');
    assert.deepEqual((await saved()).data,previous.data);
    await reset(true);
    assert.equal(await $('#boardName').inputValue(),'Restored training board');
    assert.deepEqual((await saved()).data,previous.data);
    await page.reload();
    await held(0);
    await count('#historyCount',4);
    assert.equal(await $('#boardName').inputValue(),'Restored training board');
    // A slow first file must not win after a later selection or a confirmed reset.
    // Defer only our synthetic file's read and release it explicitly (no timing race).
    await page.evaluate(()=>{
      const native=File.prototype.text;
      File.prototype.text=async function(){
        if(this.name==='slow-training-board.json') {
          await new Promise(resolve=>{window.releaseTestRead=resolve;});
        }
        return native.call(this);
      };
    });
    const slow={name:'slow-training-board.json',mimeType:'application/json',buffer:backup.bytes};
    await $('#restoreBackupInput').setInputFiles(slow);
    await page.waitForFunction(()=>typeof window.releaseTestRead==='function');
    await replace(oldBytes,true);
    await page.waitForFunction(()=>document.querySelector('#boardName').value==='Restored training board');
    let staleDialogs=0;
    const dismissStale=dialog=>{staleDialogs++;return dialog.dismiss();};
    page.on('dialog',dismissStale);
    await page.evaluate(()=>{window.releaseTestRead();delete window.releaseTestRead;});
    await page.waitForTimeout(100);
    page.off('dialog',dismissStale);
    assert.equal(staleDialogs,0,'superseded restore never offers confirmation');
    assert.equal(await $('#boardName').inputValue(),'Restored training board');
    await held(2);
    await $('#restoreBackupInput').setInputFiles(slow);
    await page.waitForFunction(()=>typeof window.releaseTestRead==='function');
    await reset(true);
    await held(0);
    page.on('dialog',dismissStale);
    await page.evaluate(()=>{window.releaseTestRead();delete window.releaseTestRead;});
    await page.waitForTimeout(100);
    page.off('dialog',dismissStale);
    assert.equal(staleDialogs,0,'reset invalidates earlier restore');
    await held(0);await count('#historyCount',0);
    // A malformed saved envelope may warn, but rendering an empty board must not overwrite it.
    await page.evaluate(k=>localStorage.setItem(k,'broken storage fixture'),key);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#storageStatus').classList.contains('error'));
    await $('#boardName').fill('Transient');
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'broken storage fixture');
    assert.deepEqual(externalRequests,[],'offline, no runtime network requests');
    assert.deepEqual(errors,[],'no unhandled browser error');
    console.log('PASS',engine,browser.version(),locale,width+'px: checkout / partial / cancel / Undo / JSON / CSV / quota / reload / zero external requests');
  } finally { await context.close(); }
}
(async()=>{
  const launch=process.env.LOAN_BROWSER_PATH ? {executablePath:process.env.LOAN_BROWSER_PATH} : {};
  const browser=await ({chromium,firefox,webkit}[engine]).launch(launch);
  try { for(const [locale,width] of [['ja',320],['en',1360]]) await run(browser,locale,width); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
