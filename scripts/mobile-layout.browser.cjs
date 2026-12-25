'use strict';
// Render the real help, header and footer at both sides of the mobile breakpoint.
// Test tools only; the published HTML contains no Playwright or network dependency.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium,firefox,webkit}=require('playwright');
const config=require('../app.config.json');
const evidence=path.resolve(process.env.LOAN_EVIDENCE_DIR || 'test-results/mobile-layout');
const engine=process.env.LOAN_ENGINE || 'chromium';
const bp=620;
async function bounds(el,width,height,label,vertical=true) {
  const r=await el.boundingBox();
  assert.ok(r && r.x>=-1 && r.x+r.width<=width+1 && (!vertical || r.y>=-1 && r.y+r.height<=height+1),label+': '+JSON.stringify(r));
}
async function screen(page,language,width,height,file) {
  const label=[language,width+'x'+height,file].join(' '), $=s=>page.locator(s);
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  await page.goto(pathToFileURL(path.resolve(file)).href);
  await page.waitForFunction(()=>/^\d+\.\d+\.\d+$/.test(document.querySelector('#buildVersion')?.textContent||''));
  const lang=async l=>{
    if(await $('html').getAttribute('lang')!==l)await $('#languageButton').click();
    assert.equal(await $('html').getAttribute('lang'),l);
  };
  await lang(language);
  await $('#boardName').fill('Synthetic equipment desk');
  assert.equal(await $('#boardName').inputValue(),'Synthetic equipment desk');
  // Wait for the CSS viewport (Playwright's viewport setter can return before a compositor resize).
  const settle=async w=>{
    await page.waitForFunction(w=>matchMedia('(width: '+w+'px)').matches,w);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };
  // One rotation in each locale, on the same live document; all remaining cases start at their target size.
  const widths=width===390 && file==='dist/index.html' ? [844,390] : [width];
  for (const w of widths) {
    if(widths.length>1)await page.setViewportSize({width:w,height:w===844?390:height});
    await settle(w);
    const shortTouch=await page.evaluate(()=>matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:500px) and (max-width:960px)').matches);
    const showInfo=w>820 && !shortTouch;
    assert.equal(await $('body > footer').isVisible(),page.viewportSize().width > 820,label+': desktop footer');
    assert.equal(await $('.local-badge').isVisible(),showInfo,label+': fully local badge');
  }
  const typography=()=>$('#brandName').evaluate(e=>{
    const s=getComputedStyle(e); return [s.fontFamily,s.fontSize,s.fontWeight];
  });
  const painted=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await painted();const type=await typography();
  await lang(language==='ja'?'en':'ja');await painted();assert.deepEqual(await typography(),type,label+': header typography');
  await lang(language);
  await page.evaluate(()=>scrollTo({left:0,top:0,behavior:'instant'}));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page overflow');
  assert.equal(await $('#versionBadge').count(),0);
  assert(!/v\d+\.\d+\.\d+/.test(await $('header').innerText()));
  assert.equal(await $('#footerVersion').textContent(),'v'+config.version);
  const title=$('#brandName');
  await bounds(title,width,height,label+': title');
  assert(await title.evaluate(e=>{
    const range=document.createRange();range.selectNodeContents(e);
    const t=range.getBoundingClientRect(),box=e.getBoundingClientRect();
    return t.left>=box.left-1 && t.right<=box.right+1;
  }),label+': full title must fit');
  const help=$('#helpButton');
  await bounds(help,width,height,label+': Help');
  assert(await help.locator('svg').isVisible(),label+': help icon');
  assert(await help.locator('svg').evaluate(svg=>{
    const d=[...svg.querySelectorAll('path')].map(p=>p.getAttribute('d')).join(' ');
    return /[aAcC]/.test(d) && svg.getBBox().width>0;
  }),label+': painted Help icon');
  if(file==='dist/index.html'&&[320,390,1360].includes(width))await page.screenshot({path:path.join(evidence,language+'-'+width+'-main.png')});
  await help.focus();
  await page.keyboard.press('Enter');
  const dialog=$('#helpDialog'),body=dialog.locator('.dialog-body');
  const details=dialog.locator('details.build-details');
  assert(await dialog.isVisible(),label+': keyboard opens help');
  const helpText=await dialog.innerText();
  assert(!/(?:EN\s*\/\s*JA|JA\s*[\/／]\s*EN|ヘッダーのEN|Use EN in the header|Escapeキー・背景のクリック)/.test(helpText));
  assert.match(helpText,language==='ja'?/検索で隠れた選択も返却件数に含まれます/:/selected items hidden by search/i);
  await details.locator(':scope > summary').focus();await page.keyboard.press('Enter');
  assert(await details.evaluate(e=>e.open),label+': disclosure opened');
  assert(await details.evaluate(e=>!e.nextElementSibling),label+': app info last');
  assert.equal(await details.locator('.about-row').count(),3);
  for(const id of ['buildVersion','builtAt','appLicenseText'])assert.equal(await $('#'+id).count(),1);
  assert.equal(await $('#buildVersion').textContent(),config.version);
  const manifestTime=await page.evaluate(()=>window.StandaloneAssets.manifest.generatedAtUtc);
  assert.equal(await $('#builtAt').textContent(),new Date(manifestTime).toISOString().slice(0,16).replace('T',' ')+' UTC');
  assert.match(await $('#builtAt').textContent(),/^\d{4}-\d\d-\d\d \d\d:\d\d UTC$/);
  assert.equal((await details.locator('.about-row dd').nth(1).textContent()).trim(),'MIT License');
  await details.locator('.license-details > summary').click();
  assert.match(await $('#appLicenseText').innerText(),/permission is hereby granted/i);
  assert.match(await $('#appLicenseText').innerText(),/in connection with the software/i);
  await body.evaluate(e=>{e.scrollTop=e.scrollHeight;});
  assert(await body.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label+': scrollable Help fits width');
  await bounds(dialog.locator('.dialog-header'),width,height,label+': fixed help header');
  await bounds($('#closeHelpButton'),width,height,label+': close always available');
  if(file==='dist/index.html' && [1360,320].includes(width)){
    await details.locator('.license-details > summary').click();
    await body.evaluate(e=>{e.scrollTop=e.scrollHeight;});
    await page.screenshot({path:path.join(evidence,language+'-'+width+'-about.png')});
  }
  const r=await dialog.boundingBox(),point=[[1,1],[width-1,1],[1,height-1],[width-1,height-1]].find(([x,y])=>x<r.x||x>r.x+r.width||y<r.y||y>r.y+r.height);
  assert.ok(point,label+': genuine outside area');
  const y=await page.evaluate(()=>scrollY);
  await page.mouse.move(...point);await page.mouse.wheel(0,400);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>scrollY),y,label+': background locked');
  const closed=async()=>{
    assert(!await dialog.isVisible(),label+': closed');
    assert(await help.evaluate(e=>e===document.activeElement),label+': focus returned to Help');
  };
  await page.keyboard.press('Escape');await closed();
  await help.click();await $('#closeHelpButton').click();await closed();
  await help.click();await page.mouse.click(...point);await closed();
  assert.deepEqual(errors,[],label+': console');assert.deepEqual(requests,[],label+': external requests');
  console.log('PASS '+engine+' '+label);
}
(async()=>{
  fs.mkdirSync(evidence,{recursive:true});
  const browser=await ({chromium,firefox,webkit}[engine]).launch(process.env.LOAN_BROWSER_PATH?{executablePath:process.env.LOAN_BROWSER_PATH}:{});
  try{
    const cases=[];
    for(const language of ['ja','en'])for(const [w,h] of [[1360,900],[bp+1,568],[bp,568],[320,568],[360,640],[390,844],[844,390],[393,252]])
      cases.push(['dist/index.html',language,w,h]);
    cases.push(['dist/index.self-extract.html','en',360,640],['loan-board.html','ja',1360,900]);
    for(const [file,language,width,height] of cases){
      const context=await browser.newContext({viewport:{width,height},locale:language,hasTouch:width<=bp || width===844,reducedMotion:'reduce'}),page=await context.newPage();
      try{await screen(page,language,width,height,file);}
      catch(err){await page.screenshot({path:path.join(evidence,'failure.png')}).catch(()=>{});throw new Error(file+' '+language+' '+width+'x'+height+': '+err.message,{cause:err});}
      finally{await context.close();}
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
