// Takes the screenshots the website uses, from the built game: node tools/site-shots.cjs [outdir]   (then: python3 tools/site-images.py [outdir])
const { chromium } = require('playwright');
const OUT=(process.argv[2]||'site-raw')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const URL='file://'+require('path').resolve(__dirname,'..','dist','commonplace.html');
(async()=>{const b=await chromium.launch();
const shot=async(name,q,fn,opts={})=>{const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});await p.goto(URL+q);await p.waitForTimeout(1000);if(fn)await p.evaluate(fn);await p.waitForTimeout(opts.wait||700);await p.screenshot({path:OUT+name+'.png'});await p.close();};
const out=`(()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;const r=g.renderer;r.follow=false;})()`;
// 1 hero: large river town, zoomed out
await shot('town-large','?play=1&size=large&theme=river',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;s.t=Math.floor(s.t/1440)*1440+16*60+40;const r=g.renderer;r.follow=false;const [x,y]=r.view.p(s.world.W*0.5,s.world.H*0.45);r.cam.x=x;r.cam.y=y;r.cam.tz=0.9;document.getElementById('panel').classList.add('hidden');});
// 2 country county town
await shot('country','?play=1&county=maple-county',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;s.skyOverride='clear';s.t=Math.floor(s.t/1440)*1440+17*60;const r=g.renderer;r.follow=true;r.cam.tz=1.25;document.getElementById('panel').classList.add('hidden');});
// 3 interior (home)
await shot('interior','?play=1',null);
// 4 county map
await shot('county-map','?play=1&county=maple-county',()=>{const g=window.game;g.ui.openTab('city');});
// 5 rain
await shot('rain','?play=1&county=quail-run',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;s.skyOverride='rain';s.t=Math.floor(s.t/1440)*1440+15*60;g.renderer.follow=true;g.renderer.cam.tz=1.3;document.getElementById('panel').classList.add('hidden');});
// 6 halloween
await shot('halloween','?play=1&size=large',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;s.t=18*1440+19*60;g.renderer.follow=true;g.renderer.cam.tz=1.15;g.ui.openTab('city');});
// 7 july 4
await shot('july4','?play=1&size=large&theme=coastal',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;const d=Math.round((Date.UTC(2027,6,4)-Date.UTC(2026,9,13))/86400000);s.t=d*1440+22*60+10;g.renderer.follow=true;g.renderer.cam.tz=1.0;document.getElementById('panel').classList.add('hidden');});
// 8 snow mountain
await shot('snow','?play=1&county=hollow-ridge',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;s.skyOverride='snow';s.t=Math.floor(s.t/1440)*1440+13*60;g.renderer.follow=true;g.renderer.cam.tz=1.2;document.getElementById('panel').classList.add('hidden');});
// 9 people panel
await shot('people','?play=1&size=large',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;g.renderer.follow=true;g.renderer.cam.tz=1.3;g.ui.openTab('people');});
// 10 business tab
await shot('business','?play=1&size=large',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;g.renderer.follow=true;g.renderer.cam.tz=1.3;s.player.money=4000;g.ui.openTab('business');});
// 11 desert + industrial themes
await shot('desert','?play=1&size=small&theme=desert',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;g.renderer.follow=true;g.renderer.cam.tz=1.2;document.getElementById('panel').classList.add('hidden');});
await shot('industrial','?play=1&size=small&theme=industrial',()=>{const g=window.game,s=g.sim;g.exec({k:'exit'});s.player.in=null;g.renderer.follow=true;g.renderer.cam.tz=1.2;document.getElementById('panel').classList.add('hidden');});
// 12 creator (title -> creator)
{const p=await b.newPage({viewport:{width:1440,height:900}});await p.goto(URL);await p.waitForTimeout(900);await p.evaluate(()=>window.game.titleAction('play'));await p.waitForTimeout(900);await p.screenshot({path:OUT+'creator.png'});await p.close();}
// 13 studio
{const p=await b.newPage({viewport:{width:1440,height:900}});await p.goto(URL+'?play=1');await p.waitForTimeout(900);await p.evaluate(()=>window.game.studio.show('worlds'));await p.waitForTimeout(900);await p.screenshot({path:OUT+'studio.png'});await p.close();}
// title screen
{const p=await b.newPage({viewport:{width:1440,height:900}});await p.goto(URL);await p.waitForTimeout(1200);await p.screenshot({path:OUT+'title.png'});await p.close();}
await b.close();})();
