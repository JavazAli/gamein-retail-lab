import * as R from './retail-model.js?v=retail-2.0.0';
import {initRetailUI,retailSummary,showRuleError} from './retail-ui.js?v=retail-2.1.0';
import {icon} from './icons.js?v=retail-2.0.0';
import {worldScene, building, plotPositions} from './world.js?v=retail-2.0.0';
import * as E from './engine.js?v=retail-2.0.0';
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(x??0),credit=x=>`${num(x)} اعتبار`;
const KEY='gamein-retail-spatial-v2'+(typeof location!=='undefined'&&new URLSearchParams(location.search).has('qa')?'-qa':'');let state,loadMessage='';
try{let raw=localStorage.getItem(KEY);state=raw?E.importSave(raw):E.createState();}catch{state=E.createState();loadMessage='ذخیرهٔ قبلی معتبر نبود؛ دنیای تازه بارگذاری شد.';}
let view='world',role='retail',selected=state.assets.find(a=>a.owner==='retail').id,modalData={},resolving=false,toastTimer;
const btn=(text,action,attrs='',cls='')=>`<button class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
const opts=(entries,val)=>entries.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(val)?'selected':''}>${esc(t)}</option>`).join('');
const productOptions=val=>opts(E.pids(state).map(p=>[p,state.config.products[p].name]),val);
const ownAssets=(r=role)=>state.assets.filter(a=>a.owner===r);
const playerAssets=()=>state.assets.filter(a=>['retail','delivery'].includes(a.owner));
const productName=p=>state.config.products[p].name;
const locationName=a=>`${E.CITY_NAMES[E.siteOf(state,a).city]} · ${E.NEIGHBORHOODS[E.siteOf(state,a).neighborhood]}`;
const typeName=a=>state.config.facilities[a.type].name;
const ownerLabel=a=>a.owner===role?'من':a.owner==='retail'||a.owner==='delivery'?'کسب‌وکار من در نقش دیگر':'کسب‌وکار نمونه';
const latest=()=>state.reports.at(-1);
let miniOpen=true;let leftOpen=true;let inspectorOpen=innerWidth>760,dashboardTab='inv',mapFilter='all',mapZoom=1,mapPan={x:0,y:0},nightMode=false,soundOn=false,dragState=null,suppressMapClick=false;
const navItems=[['world','map','نقشهٔ جهان'],['assets','store','دارایی‌های من'],['market','bag','بازار کالا'],['shipments','truck','حمل‌ونقل'],['research','research','تحقیقات'],['reports','chart','گزارش مالی']];
function toast(m,error=false){if(error&&$('#modal')?.open&&$('#modal').classList.contains('retail-modal'))showRuleError(m);clearTimeout(toastTimer);$('#toast').textContent=m;$('#toast').className='anno-toast show'+(error?' error':'');toastTimer=setTimeout(()=>$('#toast').className='anno-toast',7000);}
function persist(){try{localStorage.setItem(KEY,E.exportSave(state));return true;}catch{toast('ذخیره در مرورگر ممکن نشد؛ از خروجی JSON استفاده کنید.',true);return false;}}
function commit(type,p,msg='تغییر ثبت شد.'){try{state=E.act(state,type,p);persist();render();if(msg)toast(msg);return true;}catch(e){toast(e.message,true);return false;}}
function bindSettings(){let f=$('#sales-form');if(!f)return;f.addEventListener('input',()=>{let sum=E.pids(state).reduce((n,p)=>n+Number(f.elements[`slots-${p}`].value),0),a=E.asset(state,f.dataset.asset);$('#slot-hint').textContent=a.retail?'ظرفیت عرضه از پلان فروشگاه می‌آید؛ موجودی و قیمت تصمیم‌های جدا هستند.':`${num(sum)} از ${num(state.config.facilities[a.type].slots)} جایگاه`;$('#slot-hint').className='anno-notice'+(sum>state.config.facilities[a.type].slots?' error':'');for(let p of E.pids(state))$(`[data-final="${p}"]`).textContent='نهایی: '+credit(E.money(Number(f.elements[`price-${p}`].value)*(1-Number(f.elements.discount.value)/100)));});f.addEventListener('submit',e=>{e.preventDefault();let settings={slots:{},prices:{},discount:Number(f.elements.discount.value),offline:!!f.elements.offline?.checked,online:!!f.elements.online?.checked};for(let p of E.pids(state)){settings.slots[p]=Number(f.elements[`slots-${p}`].value);settings.prices[p]=Number(f.elements[`price-${p}`].value);}commit('settings',{assetId:f.dataset.asset,settings},'برنامه ثبت شد.');});}

function facilityIconKey(a){return a.type==='store'?'store':a.type==='dark'?'dark':a.type==='dc'?'dc':a.type==='warehouse'?'warehouse':'hub'}
function facilityTypeFa(a){return a.type==='store'?'فروشگاه':a.type==='dark'?'دارک‌استور':a.type==='dc'?'مرکز توزیع':a.type==='warehouse'?'انبار تأمین':'پایگاه تحویل'}
function assetStatus(a){let r=latest()?.assets[a.id];return r&&r.paused?'stop':(a.owner===role?'ok':'idle')}

// ---------- WORLD ----------
function mapView(){
  return `<section class="world-map ${nightMode?'night':''}" id="world-map" aria-label="نقشه جهان"><div class="map-transform" id="map-transform" style="transform:translate(${mapPan.x}px,${mapPan.y}px) scale(${mapZoom})">${worldScene(state,inspectorOpen?selected:null,mapFilter)}</div><div class="map-vignette"></div></section>`;
}
function objectives(){let a=ownAssets('retail')[0],c=R.layoutStats(a.retail);return `<section class="retail-focus-card" dir="rtl"><h2>داخل فروشگاه چه می‌گذرد؟</h2><p>زمین ثابت است؛ بین انبار، ویترین و بارانداز تصمیم بگیر. حجم را تجهیزات و کالا تعیین می‌کنند.</p><button class="primary wide" data-action="retail-studio" data-id="${a.id}">${icon('map')} پلان دوبعدی فروشگاه</button><div class="retail-current-status"><span>${num(R.GRID.area)} مترمربع زمین</span><span>${num(a.retail.equipment.length)} تجهیز</span><span>${num(c.online)} تحویل / روز</span></div></section>`;}
function portfolio(){
 let assets=playerAssets();
 return `<section class="portfolio-panel" dir="rtl"><div class="portfolio-title"><h2>${icon('store')} قلمرو شما</h2><span>${num(assets.length)} دارایی</span></div>${assets.map(a=>`<button class="portfolio-item ${selected===a.id&&inspectorOpen?'active':''}" data-action="focus-asset" data-id="${a.id}"><span class="portfolio-icon">${icon(facilityIconKey(a))}</span><span><b>${esc(a.name)}</b><small>${facilityTypeFa(a)} · ${E.NEIGHBORHOODS[E.siteOf(state,a).neighborhood]}</small></span><i class="status-dot"></i></button>`).join('')}<button class="portfolio-expand" data-action="build">${icon('plus')} گسترش کسب‌وکار ${icon('chevron')}</button></section>`;
}
function minimap(){return `<div class="minimap-wrap"><div class="minimap-title">${icon('compass')}<span>مجمع‌الجزایر بازرگانان</span><span class="minimap-north">N</span><button type="button" data-action="close-minimap" aria-label="بستن نقشهٔ کوچک">${icon('close')}</button></div><button class="minimap" data-action="reset-map" aria-label="نمایش کامل نقشه"><svg viewBox="0 0 230 120" aria-hidden="true"><path d="M18 45Q8 23 43 23Q87 13 95 51Q109 92 64 95Q12 101 18 45Z M103 73Q96 51 130 51Q170 47 174 83Q177 116 135 114Q96 110 103 73Z M151 32Q145 11 180 12Q218 9 222 40Q225 70 186 70Q148 66 151 32Z" fill="#8d9d6c" stroke="#becea1" stroke-width="2"/><path d="M88 68L109 76M160 60L171 48" stroke="#c3bd8c" stroke-width="3"/><rect id="minimap-viewport" x="58" y="26" width="124" height="73" fill="#f7df9b" fill-opacity=".06" stroke="#eed393" stroke-width="1"/>${state.sites.map((s,i)=>{let a=E.asset(state,s.assetId);return a?`<circle cx="${plotPositions[i][0]/1600*220}" cy="${plotPositions[i][1]/1000*125}" r="${['retail','delivery'].includes(a.owner)?3:2}" fill="${['retail','delivery'].includes(a.owner)?'#f6d283':'#e5e7cb'}"/>`:''}).join('')}</svg><span>برای بازگشت به نمای جهان کلیک کنید</span></button><div class="map-legend"><span><i class="legend-own"></i>دارایی شما</span><span><i class="legend-npc"></i>سایر کسب‌وکارها</span><span><i class="legend-free"></i>زمین آزاد</span></div></div>`;}

// ---------- DASHBOARD ----------
function dashboardInv(a){if(a.retail&&a.owner==='retail')return retailSummary(a,Object.fromEntries(E.pids(state).map(p=>[p,E.stock(state,a.id,p)])))+`<div class="anno-section"><div class="sec-head"><h3>موجودی سالم این فروشگاه</h3></div>${E.pids(state).map(p=>`<div class="stock-card"><span class="sc-info">${productName(p)}</span><b>${num(E.stock(state,a.id,p))}</b><small>${num(E.incomingStock(state,a.id,p))} در راه</small></div>`).join('')}<button class="wide" data-action="retail-inventory" data-id="${a.id}">کالا، حجم و سقف سکشن‌ها</button></div>`;
  let c=E.capacities(state,a),o=E.occupancy(state,a);
  let incoming=state.shipments.filter(t=>t.to===a.id&&t.status==='transit');
  let rows=E.pids(state).map(p=>{let q=E.stock(state,a.id,p),inc=incoming.filter(t=>t.productId===p).reduce((n,t)=>n+state.lots.filter(l=>l.location===t.id).reduce((m,l)=>m+l.quantity,0),0);let lots=state.lots.filter(l=>l.location===a.id&&l.productId===p);let exp=lots.length?Math.min(...lots.map(l=>l.expiresAtRound)):null;return `<div class="stock-card"><span class="sc-tag">${icon(p==='yogurt'?'cold':p==='rice'?'grain':'bottle')}</span><div class="sc-info"><div class="sc-name">${productName(p)}</div><div class="sc-sub">${state.config.products[p].cold?'سرد · ':'خشک · '}حجم ${num(state.config.products[p].volume)}${exp?` · انقضا دور ${num(exp)}`:''}</div></div><div class="sc-qty">${num(q)}<small style="font-size:.65rem;opacity:.7">${num(inc)} در راه</small></div></div>`;}).join('');
  return `<div class="anno-section"><div class="sec-head">${icon('inventory')} <h3>موجودی انبار</h3><span class="sec-note">فضا ${num(o.used+o.reserved)} / ${num(c.total)}</span></div><div class="meter-label"><span>فضای کل</span><b class="ml-val">${num(c.total)} حجم</b></div><div class="meter"><i style="width:${c.total?Math.min(100,(o.used+o.reserved)/c.total*100):0}%"></i></div><div class="meter-label"><span>فضای سرد</span><b class="ml-val">${num(c.cold)} از ${num(c.total)}</b></div><div class="meter cold"><i style="width:${c.cold?Math.min(100,(o.cold+o.reservedCold)/c.cold*100):0}%"></i></div><div class="inventory-grid">${rows}</div><p class="small">ارزش دفتری: ${credit(o.value)} · خشک حاضر: ${num(o.used-o.cold)} · آزاد: ${num(c.total-o.used-o.reserved)}</p></div>`;
}
function dashboardSales(a){
  let c={...E.capacities(state,a),slots:state.config.facilities[a.type].slots};
  if(!['store','dark'].includes(a.type))return `<div class="anno-section"><div class="sec-head">${icon('chart')} <h3>برنامهٔ فروش</h3></div><p class="small">${a.type==='dark'?'فقط کانال آنلاین.':a.type==='dc'?'بدون فروش مصرف‌کننده.':'ناشناخته.'}</p></div>`;
  let rows=E.pids(state).map(p=>`<div class="stock-card"><div class="sc-info"><div class="sc-name">${productName(p)}</div><div class="sc-sub">${a.retail?`جای ویترین ${num(R.layoutStats(a.retail).display[p]||0)} واحد<input type="hidden" name="slots-${p}" value="${a.settings.slots[p]}">`:`جایگاه <input type="number" name="slots-${p}" min="0" max="${c.slots}" value="${a.settings.slots[p]}" style="width:44px">`} · قیمت <input type="number" name="price-${p}" aria-label="قیمت ${productName(p)}" min="0.01" max="1000" step="0.01" value="${a.settings.prices[p]}" style="width:64px"></div></div><div class="sc-qty" data-final="${p}">نهایی ${credit(E.finalPrice(a,p))}</div></div>`).join('');
  let ch=a.type==='store'?`<label class="check"><input type="checkbox" name="offline" ${a.settings.offline?'checked':''}> حضوری</label>`:'';
  ch+=a.type==='dark'||a.modules.online?`<label class="check"><input type="checkbox" name="online" ${a.settings.online?'checked':''}> آنلاین</label>`:'';
  return `<div class="anno-section"><div class="sec-head">${icon('chart')} <h3>برنامهٔ فروش</h3><span class="sec-note">${num(c.service)} سفارش / دور</span></div><form id="sales-form" data-asset="${a.id}">${rows}<div class="anno-notice" id="slot-hint">${a.retail?'ظرفیت عرضهٔ هر کالا از سکشن‌های ویترین می‌آید؛ قیمت کالا را اینجا انتخاب کن.':`${num(Object.values(a.settings.slots).reduce((n,x)=>n+x,0))} از ${num(c.slots)} جایگاه`}</div><div class="field-grid"><label>تخفیف٪ <input type="number" name="discount" min="0" max="80" step="1" value="${a.settings.discount}"></label>${ch}</div><button class="primary wide">ثبت برنامه فروش</button></form></div>`;
}
function dashboardUpg(a){if(a.retail&&a.owner==='retail')return `<div class="anno-section"><h3>توسعه در زمین ثابت</h3><p class="small">قفسه و یخچال جدید بخر، سهم انبار و بارانداز را تغییر بده، یا فقط یک طبقه به انبار اضافه کن. زمین بزرگ‌تر نمی‌شود.</p><button class="primary wide" data-action="retail-plans" data-id="${a.id}">تقسیم زمین و توسعهٔ محدود</button><div class="retail-transfer-note">طبقات فعلی انبار: ${num(a.retail.floors)} از ۲؛ فضای Delivery: ${num(R.layoutStats(a.retail).deliveryArea)} مترمربع.</div></div>`;
  if(a.owner!==role||!['retail','delivery'].includes(role))return '';
  let keys=a.type==='hub'?['parking']:['storage','cold',...(['store','dark'].includes(a.type)?['service']:[]),...(a.type==='store'&&!a.modules.online?['online']:[])];
  let btns=keys.map(k=>{let m=state.config.modules[k];let aff=state.businesses[a.owner].cash>=m.cost;return `<button class="action-btn ${aff?'':'disabled'}" ${aff?'':'disabled'} data-action="upgrade" data-id="${a.id}" data-module="${k}">${icon(k==='cold'?'cold':k==='storage'?'warehouse':k==='online'?'dark':k==='service'?'people':'hub')}<span class="ab-label">${esc(m.name)}<br>${num(m.cost)} اعتبار</span></button>`;}).join('');
  let note=a.type==='hub'?'پارکینگ':`انبار +${num(state.config.modules.storage.amount)} · سرد +${num(state.config.modules.cold.amount)} · خدمت +${num(state.config.modules.service.amount)}`;
  return `<div class="anno-section"><div class="sec-head">${icon('upgrade')} <h3>توسعه دارایی</h3></div><div class="anno-actions">${btns}</div><p class="small">${note}</p></div>`;
}
function dashboardFin(a){
  let r=latest()?.assets[a.id];
  let kpis=r?`<div class="anno-kpi"><span class="kp-label">فروش</span><b class="kp-val">${num(r.sold)}</b></div><div class="anno-kpi"><span class="kp-label">درآمد</span><b class="kp-val">${credit(r.revenue)}</b></div><div class="anno-kpi"><span class="kp-label">هزینه</span><b class="kp-val">${credit(r.cogs+r.operating+r.holding+r.freight+r.lastmile+r.preparation+r.waste)}</b></div><div class="anno-kpi"><span class="kp-label">سود</span><b class="kp-val ${r.profit>=0?'good':'bad'}">${credit(r.profit)}</b></div>`:`<div class="anno-kpi"><span class="kp-label">وضع</span><b class="kp-val">در انتظار اجرا</b></div><div class="anno-kpi"><span class="kp-label">درآمد</span><b class="kp-val">--</b></div><div class="anno-kpi"><span class="kp-label">هزینه</span><b class="kp-val">--</b></div><div class="anno-kpi"><span class="kp-label">سود</span><b class="kp-val">--</b></div>`;
  let tbl;
  if(r){let t=[['فروش قابل دسترس',`${num(r.sold)} / ${num(r.offered)}`],['درآمد فروش',credit(r.revenue)],['بهای کالا',credit(r.cogs)],['حمل تأمین',credit(r.freight)],['آخر مسیر',credit(r.lastmile)],['آماده‌سازی',credit(r.preparation)],['محل + نگهداری',credit(r.operating+r.holding)],['ضایعات',credit(r.waste)],['سود خالص',credit(r.profit)]].map(([l,v])=>`<tr><td>${esc(l)}</td><td>${v}</td></tr>`).join('');tbl=`<table class="anno-table"><thead><tr><th>شرح</th><th>مقدار</th></tr></thead><tbody>${t}</tbody></table>`;}else{tbl='<p class="small">پس از اجرای دور، نتایج نمایش داده می‌شود.</p>';}
  return `<div class="anno-section"><div class="sec-head">${icon('report')} <h3>گزارش دور اخیر</h3><span class="sec-note">${r?`دور ${num(latest().round)}`:'بدون اجرا'}</span></div>${kpis}${tbl}</div>`;
}
function dashboardActs(a){
  if(a.owner!==role)return `<div class="anno-section"><div class="anno-notice amber">${icon('bag')} <span>متعلق به ${esc(state.businesses[a.owner].name)} است.</span></div></div>`;
  let acts=[];if(['store','dark'].includes(a.type))acts.push({label:'خرید کالا',icon:'buy',action:'buy',id:a.id,primary:true});if(!['hub','store','dark'].includes(a.type))acts.push({label:'انتقال موجودی',icon:'transfer',action:'transfer',id:a.id});acts.push({label:'تحقیق بازار',icon:'magnify',action:'research'});acts.push({label:'گزارشات',icon:'report',action:'view',view:'reports'});
  return `<div class="anno-section"><div class="sec-head">${icon('settings')} <h3>عملیات سریع</h3></div><div class="anno-actions">${acts.map(x=>`<button class="action-btn ${x.primary?'primary':''}" data-action="${x.action}" ${x.id?`data-id="${x.id}"`:''} ${x.view?`data-view="${x.view}"`:''}>${icon(x.icon)}<span class="ab-label">${esc(x.label)}</span></button>`).join('')}</div></div>`;
}
function dashboardFleet(a){
 let fleet=state.vehicles.filter(v=>v.hubId===a.id),c=E.capacities(state,a);
 return `<div class="anno-section"><div class="sec-head">${icon('truck')}<h3>ناوگان تحویل</h3><span class="sec-note">${num(fleet.length)} / ${num(c.parking)} پارکینگ</span></div><div class="inventory-grid">${fleet.map(v=>{let cfg=state.config.vehicles[v.type],busy=v.busyUntil>state.round;return `<div class="stock-card"><span class="sc-tag">${icon(cfg.cold?'cold':'truck')}</span><div class="sc-info"><div class="sc-name">${cfg.name}</div><div class="sc-sub">حجم ${num(cfg.bulk)} · ${num(cfg.lastmile)} تحویل در روز</div></div><div class="sc-sub ${busy?'':'good'}">${busy?`بازگشت روز ${num(v.busyUntil)}`:'آمادهٔ حرکت'}</div></div>`}).join('')}</div><div class="anno-notice blue">${icon('transfer')} خودروهای سازگار و آزاد، سفارش‌ها را به‌صورت خودکار تحویل می‌دهند.</div></div>`;
}
function dashboard(a){
 let mine=['retail','delivery'].includes(a.owner),o=E.occupancy(state,a),r=latest()?.assets[a.id];
 let tabs=a.retail?[['inv','map','پلان'],['sales','tag','قیمت و کانال'],['upg','upgrade','توسعه'],['fin','chart','جزئیات']]:a.type==='hub'?[['inv','truck','ناوگان'],['upg','upgrade','توسعه'],['fin','chart','گزارش']]:[['inv','inventory','موجودی'],['sales','tag','فروش'],['upg','upgrade','توسعه'],['fin','chart','گزارش']];
 let content=dashboardTab==='inv'?(a.type==='hub'?dashboardFleet(a):dashboardInv(a)):dashboardTab==='sales'?dashboardSales(a):dashboardTab==='upg'?dashboardUpg(a):dashboardFin(a);
 if(!mine)content=(a.type==='hub'?dashboardFleet(a):dashboardInv(a))+`<div class="anno-notice blue">${icon('people')} متعلق به ${esc(state.businesses[a.owner].name)}</div>`;
 return `<section class="dashboard-panel ${a.retail?'retail-dashboard':''}" dir="rtl"><div class="inspector-heading"><span>${icon('store')} مدیریت دارایی</span><button class="close-btn" data-action="close-inspector" aria-label="بستن مدیریت دارایی">${icon('close')}</button></div><div class="asset-portrait"><div class="portrait-grid"></div><svg viewBox="0 0 340 175" aria-hidden="true">${building(a.type,160,123,1.25,4)}</svg><span class="portrait-badge">${icon(mine?'flag':'people')} ${mine?'دارایی شما':'کسب‌وکار همسایه'}</span><span class="portrait-level">${icon('upgrade')} ${num(1+Object.values(a.modules).reduce((s,n)=>s+Number(n),0))}</span></div><div class="asset-title"><div><span class="eyebrow">${facilityTypeFa(a)}</span><h2>${esc(a.name)}</h2><p>${icon('map')} ${locationName(a)}</p></div><span class="live-badge"><i></i>${r?.paused?'متوقف':'فعال'}</span></div><div class="dashboard-stats"><div class="stat"><span class="stat-label">${icon('coin')} ارزش موجودی</span><b class="stat-val">${num(o.value)} <small>اعتبار</small></b></div><div class="stat"><span class="stat-label">${icon('chart')} سود روز گذشته</span><b class="stat-val ${r?.profit>=0?'good':''}">${r?num(r.profit):'—'} <small>اعتبار</small></b></div></div><div class="dashboard-tabs" role="tablist" aria-label="مدیریت دارایی">${tabs.map(([key,ic,title])=>`<button role="tab" aria-selected="${key===dashboardTab}" class="${key===dashboardTab?'active':''}" data-action="dashboard-tab" data-tab="${key}">${icon(ic)} ${title}</button>`).join('')}</div><div class="dashboard-content" id="dash-content">${content}</div>${mine?`<div class="inspector-bottom"><button class="primary wide" data-action="${a.type==='hub'?'vehicle':'buy'}" data-id="${a.id}">${icon(a.type==='hub'?'truck':'buy')} ${a.type==='hub'?'افزودن خودرو به ناوگان':'تأمین کالا برای این دارایی'} ${icon('chevron')}</button><div class="asset-secondary">${a.retail?btn(icon('inventory')+' موجودی','retail-inventory',`data-id="${a.id}"`):a.type==='hub'?'':btn(icon('transfer')+' انتقال','transfer',`data-id="${a.id}"`)}${btn(icon('research')+' تحقیق','research')}${btn(icon('upgrade')+' توسعه','dashboard-tab','data-tab="upg"')}</div></div>`:`<div class="inspector-bottom"><button class="primary wide" data-action="market">${icon('bag')} مشاهدهٔ بازار و پیشنهادها</button></div>`}</section>`;
}

// ---------- OTHER VIEWS ----------
function marketView(){
  let validDest=ownAssets('retail').filter(a=>a.type!=='hub');
  let offers=state.offers.filter(o=>o.active).map(o=>{let aa=E.asset(state,o.assetId);return `<article class="stock-card" style="flex-direction:column;align-items:flex-start"><div style="flex:1"><div class="sc-name">${esc(aa.name)}</div><div class="sc-sub">${locationName(aa)}</div><div class="sc-sub" style="margin-top:4px">${productName(o.productId)} · ${num(Math.min(E.stock(state,aa.id,o.productId),o.remaining))} واحد سالم</div></div><div class="sc-qty">${credit(o.price)}<small style="font-size:.65rem;opacity:.7">واحد</small></div></article>`;}).join('')||'<div class="asset-empty">پیشنهاد فعالی نیست.</div>';
  let rfqs=state.rfqs.map(r=>`<div class="stock-card" style="flex-direction:column"><div class="sc-name">${productName(r.productId)} · ${num(r.quantity)} واحد</div><div class="sc-sub">${esc(E.asset(state,r.to)?.name)}</div><div class="sc-sub">${r.status==='settled'?'تسویه شده':'بدون تسویه'} · دور ${num(r.round)}</div></div>`).join('')||'<p class="small">درخواستی ثبت نشده است.</p>';
  let firstId=validDest.find(a=>a.id===selected)?.id||validDest[0]?.id;
  return `<section class="map-panel"><div class="panel-head">${icon('bag')} <h2>بازار کالا</h2><span class="chip">${state.offers.filter(o=>o.active).length} پیشنهاد فعال</span></div><div class="map-scroll"><div class="anno-notice blue">${icon('map')} <span>مقصد از دارایی انتخاب‌شده پر می‌شود.</span></div><div class="anno-actions" style="grid-template-columns:1fr"><button class="action-btn primary" data-action="buy" data-id="${firstId}">${icon('buy')} <span class="ab-label">درخواست خرید کالا</span></button></div><div class="anno-section"><div class="sec-head">${icon('chart')} <h3>پیشنهادهای فعال</h3></div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px">${offers}</div></div><div class="anno-section"><div class="sec-head">${icon('bag')} <h3>درخواستهای خرید (RFQ)</h3></div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px">${rfqs}</div></div></div></section>`;
}
function shipmentsView(){
  let ts=state.shipments.filter(t=>role==='retail'?t.owner==='retail':role==='supplier'?E.asset(state,t.from).owner==='supplier':state.vehicles.find(v=>v.id===t.vehicleId)?.owner==='delivery');
  let list=ts.length?ts.slice().reverse().map(t=>`<article class="stock-card" style="flex-direction:column;align-items:flex-start"><div style="flex:1"><div class="sc-name">${productName(t.productId)} · ${num(t.quantity)} واحد</div><div class="sc-sub">${esc(E.asset(state,t.from).name)} → ${esc(E.asset(state,t.to).name)}</div><div class="sc-sub">${state.config.vehicles[state.vehicles.find(v=>v.id===t.vehicleId).type].name} · کرایه ${credit(t.fare)}</div></div><div class="sc-qty">${t.status==='transit'?'در راه':'رسیده'}</div></article>`).join(''):'<div class="asset-empty">هنوز محموله‌ای نیست.</div>';
  return `<section class="map-panel"><div class="panel-head">${icon('transfer')} <h2>کالا در حرکت</h2><span class="chip">${num(ts.filter(t=>t.status==='transit').length)} در راه</span></div><div class="map-scroll">${list}</div></section>`;
}
function researchView(){return retailUI.research();}
function assetReportCard(a,rr){
  if(!rr)return `<div class="anno-notice">${esc(a.name)} · اولین گزارش پس از اجرای روز کاری آماده می‌شود.</div>`;
  let goodBad=rr.profit>=0?'good':'bad';
  return `<div class="anno-section"><div class="sec-head">${icon('report')} <h3>${esc(a.name)}</h3><span class="sec-note">${locationName(a)}</span></div><div class="anno-kpis"><div class="anno-kpi"><span class="kp-label">فروش</span><b class="kp-val">${num(rr.sold)}</b></div><div class="anno-kpi"><span class="kp-label">درآمد</span><b class="kp-val">${credit(rr.revenue)}</b></div><div class="anno-kpi"><span class="kp-label">سود</span><b class="kp-val ${goodBad}">${credit(rr.profit)}</b></div></div><p class="small">حضوری ${num(rr.byChannel.offline)} · آنلاین ${num(rr.byChannel.online)}</p></div>`;
}
function reportsView(){
  let r=latest();
  let ar=r?Object.values(r.assets).filter(x=>E.asset(state,x.assetId).owner===role):[];
  let kpisHtml=r?[[ar.reduce((n,x)=>n+x.sold,0),'فروش کامل'],[E.money(ar.reduce((n,x)=>n+x.revenue,0)),'درآمد فروش'],[E.money(ar.reduce((n,x)=>n+x.profit,0)),'سود محل‌ها'],[state.businesses[role].cash,'نقد فعلی']].map(([v,t])=>`<div class="anno-kpi"><span class="kp-label">${t}</span><b class="kp-val">${num(v)}</b></div>`).join(''):'';
  let assetReports=r?state.assets.filter(a=>a.owner===role).map(a=>assetReportCard(a,r.assets[a.id])).join(''):'';
  return `<section class="map-panel"><div class="panel-head">${icon('report')} <h2>گزارش دور</h2><span class="chip blue">دور ${num(state.round)}</span></div><div class="map-scroll">${r?`<div class="anno-kpis">${kpisHtml}</div>${assetReports}`:'<div class="asset-empty">نتیجه‌ای نیست. دور را اجرا کنید.</div>'}</div></section>`;
}
function guideView(){return `<section class="map-panel"><div class="panel-head">${icon('book')} <h2>راهنمای بازی</h2><span class="chip">راهنمای بازرگان</span></div><div class="map-scroll"><div class="asset-empty" style="text-align:start"><p>روی ساختمان‌ها کلیک کنید تا موجودی، برنامهٔ فروش و توسعه را مدیریت کنید. روی زمین آزاد کلیک کنید تا شعبهٔ تازه‌ای بسازید. در بازار، پیشنهاد تأمین‌کننده‌ها را با کرایه مقایسه کنید. با «روز بعد»، فروش و تحویل کالا اجرا می‌شود. با کشیدن نقشه جابه‌جا شوید؛ با اسکرول یا کلیدهای + و − بزرگ‌نمایی کنید. کلیدهای B، M، L، R و T به‌ترتیب ساخت، بازار، لجستیک، تحقیق و آمار را باز می‌کنند.</p></div><div class="guide-actions">${btn(icon('store')+' ساخت‌وساز','build')}${btn(icon('save')+' ذخیره و بازیابی','save')}${btn(icon('settings')+' سناریوی روز','experiments')}${btn(icon('sound')+' صدای محیط','sound')}</div></div></section>`;}

function scenarioNotice(){let c=E.scenario(state);const notes={rain:`کرایه × ${num(c.fare)}؛ ظرفیت آخر مسیر × ${num(c.lastmile)}`,summer:'ماست ۲۰٪ بیشتر، برنج ۵٪ کمتر.',nowruz:'فرصت شوینده ۳۰٪ بیشتر.',closure:'مسیر بین‌شهری بسته است.',internet:'فرصت آنلاین ۳۰٪ معمول.'};return `<div class="anno-notice amber">${icon('magnify')} <b>${esc(c.name)}</b> · ${notes[state.event.key]}</div>`;}

// ---------- RENDER ----------
function render(){
 let a=E.asset(state,selected);if(!a){selected=ownAssets()[0]?.id||state.assets[0].id;a=E.asset(state,selected);}
 let cash=state.businesses[role].cash,stocks=E.pids(state).map(p=>[p,ownAssets('retail').reduce((n,a)=>n+E.stock(state,a.id,p),0)]);
 let body=view==='world'?dashboard(a):view==='market'?marketView():view==='shipments'?shipmentsView():view==='research'?researchView():view==='reports'?reportsView():guideView();
 let report=latest(),profit=report?Object.values(report.assets).filter(r=>E.asset(state,r.assetId)?.owner==='retail').reduce((s,r)=>s+r.profit,0):null;
 $('#app').innerHTML=`<div class="game-shell ${nightMode?'night-mode':''}">${mapView()}<header class="game-header"><a class="game-brand" href="./" aria-label="بازارک"><span class="brand-emblem">${icon('crown')}</span><span><b>بازارک</b><small>امپراتوری تجارت</small></span><span class="brand-divider"></span><span class="edition">G A M E I N<br><small>RETAIL CHRONICLES</small></span></a><div class="resource-bar" dir="rtl"><div class="resource treasury"><span class="resource-icon">${icon('coin')}</span><span><small>${role==='delivery'?'خزانهٔ ناوگان':'خزانهٔ فروشگاه'}</small><b>${num(cash)}</b></span><span class="resource-trend">${profit===null||role==='delivery'?'سرمایهٔ تجارت':`${profit>=0?'+':''}${num(E.money(profit))} روز گذشته`}</span></div><div class="resource"><span class="resource-icon">${icon('store')}</span><span><small>دارایی‌ها</small><b>${num(playerAssets().length)}</b></span></div>${stocks.map(([p,q])=>`<div class="resource product-resource" title="${productName(p)}؛ موجودی سالم دارایی‌های شما"><span class="resource-icon">${icon(p==='yogurt'?'cold':p==='rice'?'grain':'bottle')}</span><span><small>${productName(p)}</small><b>${num(q)}</b></span></div>`).join('')}</div><div class="header-utilities"><button class="utility-round" data-action="save" aria-label="ذخیره بازی" title="ذخیره بازی">${icon('save')}</button><button class="utility-round" data-action="experiments" aria-label="تنظیم سناریو" title="تنظیم سناریو">${icon('settings')}</button><span class="player-avatar">م</span></div></header>
 <div class="world-toolbar"><div class="world-location" dir="rtl"><span class="location-emblem">${icon('anchor')}</span><div><b>مجمع‌الجزایر بازرگانان</b><small>جهان آزاد <i></i> فصل اول</small></div>${icon('down')}</div><div class="map-filters" role="group" aria-label="فیلتر نقشه">${[['all','map','همهٔ دارایی‌ها'],['own','flag','قلمرو من'],['logistics','truck','شبکهٔ تأمین']].map(([k,ic,t])=>`<button class="${k===mapFilter?'active':''}" data-action="map-filter" data-filter="${k}">${icon(ic)}${t}</button>`).join('')}</div><div class="world-weather">${icon(nightMode?'moon':'sun')}<span>${nightMode?'شبی آرام در بندر':'آفتابی، نسیمی از دریا'}<small>${state.config.scenarios[state.event.key].name==='عادی'?'شرایط تجارت مساعد است':state.config.scenarios[state.event.key].name}</small></span><button data-action="toggle-night" aria-label="تغییر روز و شب" title="تغییر روز و شب">${icon(nightMode?'sun':'moon')}</button></div></div>
 <nav class="side-rail" aria-label="بخش‌های بازی">${navItems.map(([k,ic,t])=>`<button data-action="nav" data-view="${k}" class="rail-item ${view===k&&inspectorOpen?'active':''}" title="${t}" aria-label="${t}">${icon(ic)}<span>${t}</span>${k==='shipments'&&state.shipments.some(t=>t.status==='transit')?'<i class="rail-alert"></i>':''}</button>`).join('')}<div class="rail-spacer"></div><button class="rail-item" data-action="guide" title="راهنمای بازی" aria-label="راهنمای بازی">${icon('help')}</button><button class="rail-item ${soundOn?'active':''}" data-action="sound" title="صدای محیط" aria-label="${soundOn?'قطع':'پخش'} صدای محیط" aria-pressed="${soundOn}">${icon('sound')}</button></nav>
 <main id="workspace" tabindex="-1"><aside class="world-left" ${leftOpen?'':'hidden'}><div class="world-left-close"><span>قلمرو و فروشگاه‌های من</span><button data-action="close-left" aria-label="بستن کارت قلمرو">${icon('close')}</button></div>${objectives()}${portfolio()}</aside>${inspectorOpen?`<aside class="game-inspector ${view!=='world'?'secondary-inspector':''}">${view!=='world'?`<div class="inspector-heading"><span>${icon(navItems.find(n=>n[0]===view)?.[1]||'book')} دفتر بازرگان</span><button class="close-btn" data-action="close-inspector" aria-label="بستن پنل">${icon('close')}</button></div>`:''}${body}</aside>`:''}<div class="map-controls ${inspectorOpen?'with-inspector':''}"><button data-action="zoom-in" aria-label="بزرگ‌نمایی" title="بزرگ‌نمایی">${icon('plus')}</button><span id="zoom-label">${num(Math.round(mapZoom*100))}٪</span><button data-action="zoom-out" aria-label="کوچک‌نمایی" title="کوچک‌نمایی">${icon('minus')}</button><span class="control-divider"></span><button data-action="reset-map" aria-label="نمایش کامل نقشه" title="نمایش کامل نقشه">${icon('expand')}</button></div>${miniOpen?`<div class="world-minimap">${minimap()}</div>`:''}<div class="compass-rose" aria-hidden="true"><span>N</span>✧</div>${state.event.key!=='normal'?`<div class="scenario-banner">${scenarioNotice()}</div>`:''}</main>
 <footer class="game-footer"><div class="map-help">${icon('map')}<span>جهان شما، داستان شما<small>بکشید تا جابه‌جا شوید · اسکرول برای بزرگ‌نمایی</small></span><span class="autosave"><i></i> ذخیرهٔ خودکار</span></div><div class="action-dock" aria-label="عملیات سریع">${[['build','store','ساخت‌وساز','B'],['market','bag','بازار','M'],['shipments','truck','لجستیک','L'],['research','research','تحقیقات','R'],['reports','chart','آمار','T']].map(([act,ic,t,key])=>`<button class="dock-action ${act==='build'?'dock-build':''}" data-action="${act}" title="${t} (${key})"><span class="dock-icon">${icon(ic)}</span><span>${t}</span><kbd>${key}</kbd></button>`).join('')}</div><div class="time-control" dir="rtl"><span class="day-icon">${icon('sun')}</span><div><small>در حال برنامه‌ریزی</small><b>روز ${num(state.round)} <span>· بهار ۱۴۰۵</span></b></div><button class="next-day" data-action="run" ${resolving?'disabled':''}><span>${resolving?'در حال محاسبه…':'روز بعد'}</span>${icon('play')}</button></div></footer><div class="world-caption">یک فروشگاه. هزار فرصت.</div></div>`;
 if(view==='world'&&inspectorOpen)bindSettings();
 decorateActions($('#app'));
 updateMapTransform();
}
function decorateActions(root){root.querySelectorAll('button:not(:has(svg))').forEach(b=>{if(b.closest('.quest-list')||b.matches('.minimap'))return;let action=b.dataset.action||'',key=({confirm:'check',accept:'buy','build-preview':'store','vehicle-preview':'truck','save-now':'save','export-save':'save',reset:'settings',close:'close',buy:'buy'})[action]||(b.type==='submit'?'check':null);if(key)b.insertAdjacentHTML('afterbegin',icon(key));});}
function openModal(title,body,actions=''){let d=$('#modal');d.classList.remove('retail-modal');d.querySelector('#modal-title').textContent=title;d.querySelector('#modal-body').innerHTML=body;d.querySelector('#modal-body').scrollTop=0;d.querySelector('#modal-actions').innerHTML=actions;decorateActions(d);if(!d.open)d.showModal();d.querySelector('.modal-close').focus({preventScroll:true});}
function closeModal(){if($('#modal').open)$('#modal').close();}
function purchaseModal(id){let a=E.asset(state,id);if(!a||a.owner!=='retail'){toast('یک محل خود را انتخاب کنید.',true);return;}modalData={to:a.id,product:'yogurt',quantity:20};openModal('درخواست خرید کالا',`<form id="buy-form"><p class="small">مقصد: ${esc(a.name)}</p><div class="field-grid"><label>کالا<select name="product">${productOptions('yogurt')}</select></label><label>تعداد<input name="quantity" type="number" min="1" max="200" value="20" required></label><label class="full">مقصد<select name="to">${opts(ownAssets('retail').filter(a=>a.type!=='hub').map(a=>[a.id,`${a.name} · ${locationName(a)}`]),id)}</select></label></div><div class="modal-actions"><button class="primary wide">ثبت و مقایسه پیشنهادها</button></div></form>`);}
function showQuotes(){let p=modalData,qs=E.matchGoods(state,p.to,p.product,p.quantity);openModal('مقایسهٔ هزینهٔ فرودآمده',`<div class="anno-notice blue">${num(p.quantity)} واحد ${productName(p.product)} برای ${esc(E.asset(state,p.to).name)}.</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px">${qs.map((q,i)=>{let aa=E.asset(state,q.offer.assetId);return `<article class="stock-card ${q.ok&&i===0?'best':''}"><div class="sc-name">${esc(aa.name)}</div><div class="sc-sub">${locationName(aa)}</div><div class="sc-qty">${q.ok?credit(q.total):'—'}<small>مجموع سفارش</small></div>${q.ok?`<div class="sc-sub">کالا ${credit(q.goods)} · حمل ${credit(q.fare)} · تحویل روز ${num(q.arrivalRound)}</div><button class="primary wide" data-action="accept" data-offer="${q.offer.id}">خرید و ارسال</button>`:`<div class="anno-notice error">${esc(q.reason)}</div>`}</article>`;}).join('')||'<div class="asset-empty">هیچ پیشنهاد نیست.</div>'}</div><div class="modal-actions"><button data-action="buy" data-id="${p.to}">اصلاح</button></div>`);}
function transferModal(id){let from=E.asset(state,id);if(from?.retail){toast('خروج کالا از Retail بسته است؛ فقط فروش به مصرف‌کننده یا ضایعات.',true);return;}let dest=ownAssets('retail').filter(a=>a.id!==id&&a.type!=='hub');if(!dest.length){toast('ابتدا یک محل دیگر بخرید.',true);return;}openModal('انتقال موجودی',`<form id="transfer-form" data-from="${id}"><div class="field-grid"><label>کالا<select name="product">${productOptions('rice')}</select></label><label>تعداد<input type="number" name="quantity" value="5" min="1" step="1" required></label><label class="full">مقصد<select name="to">${opts(dest.map(a=>[a.id,`${a.name} · ${locationName(a)}`]),dest[0].id)}</select></label></div><div class="modal-actions"><button class="primary wide">محاسبهٔ حمل</button></div></form>`);}
function buildModal(siteId=null){let free=state.sites.filter(t=>!t.assetId);if(!free.length){toast('زمین خالی باقی نمانده است.',true);return;}let site=free.find(t=>t.id===siteId)||free[0];modalData={siteId:site.id};openModal(role==='delivery'?'خرید پایگاه Delivery':'خرید دارایی',`<label>زمین ساخت<select id="build-site">${opts(free.map(t=>[t.id,`${E.CITY_NAMES[t.city]} · ${E.NEIGHBORHOODS[t.neighborhood]}`]),site.id)}</select></label><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px">${(role==='delivery'?['hub']:['store']).map(k=>{let c=state.config.facilities[k];return `<div class="stock-card"><div class="sc-name">${c.name}</div><div class="sc-qty">${credit(c.cost)}</div><div class="sc-sub">هز ${num(c.operating)}/دور · فضا ${num(c.storage)}</div><button class="primary wide" data-action="build-preview" data-type="${k}" ${state.businesses[role==='delivery'?'delivery':'retail'].cash<c.cost?'disabled':''}>ساخت</button></div>`;}).join('')}</div>`);}
function sourceModal(id){openModal('تأمین کالا',`<form id="source-form" data-id="${id}"><div class="field-grid"><label>کالا<select name="product">${productOptions('yogurt')}</select></label><label>تعداد<input name="quantity" type="number" value="10" min="1" max="20" required></label></div><button class="primary wide">خرید از منبع</button></form>`);}
function listingModal(id){openModal('انتشار پیشنهاد',`<form id="listing-form" data-id="${id}"><div class="field-grid"><label>کالا<select name="product">${productOptions('yogurt')}</select></label><label>تعداد<input name="quantity" type="number" value="20" min="1" max="200" required></label><label>قیمت<input name="price" type="number" value="8" min="0.01" max="1000" step="0.01" required></label></div><button class="primary wide">انتشار</button></form>`);}
function vehicleModal(id){openModal('افزودن خودرو',`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px">${Object.entries(state.config.vehicles).map(([k,v])=>`<div class="stock-card"><div class="sc-name">${v.name}</div><div class="sc-qty">${credit(v.cost)}</div><div class="sc-sub">حجم ${num(v.bulk)} · خدمت ${num(v.lastmile)}</div><button class="primary wide" data-action="vehicle-preview" data-id="${id}" data-type="${k}" ${state.businesses.delivery.cash<v.cost?'disabled':''}>ساخت</button></div>`).join('')}</div>`);}
function confirmAction(title,text,type,p){modalData={...modalData,confirmType:type,confirmPayload:p};openModal(title,`<div class="anno-notice amber">${text}</div>`,`<button class="primary wide" data-action="confirm">تأیید</button> <button data-action="close">انصراف</button>`);}
function experiments(){openModal('آزمایش سناریو',`<form id="scenario-form"><label>سناریو<select name="scenario">${opts(Object.entries(state.config.scenarios).map(([k,v])=>[k,v.name]),state.event.key)}</select></label><button class="primary wide">اعمال</button></form>`);}
function saveModal(){openModal('دفتر ذخیرهٔ بازی',`<div class="anno-notice">${icon('save')} تجارت شما بعد از هر تصمیم به‌صورت خودکار در این مرورگر ذخیره می‌شود.</div><input type="file" id="save-file" accept="application/json,.json" hidden><div class="save-file-actions"><button data-action="export-save">${icon('save')} خروجی فایل بازی</button><button data-action="import-save">${icon('book')} ورود فایل بازی</button></div>`,`<button class="primary wide" data-action="save-now">ذخیرهٔ اکنون</button> <button data-action="reset" class="danger wide">بازنشانی</button>`);}
function download(name,text){let u=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'})),aa=document.createElement('a');aa.href=u;aa.download=name;aa.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function start(){role='retail';selected=ownAssets('retail')[0].id;view='world';render();}

document.addEventListener('click', async e => {
  let b = e.target.closest('[data-action]');
  if (!b || b.getAttribute('aria-disabled')==='true') return;
  if(suppressMapClick&&b.closest('.world-map')){suppressMapClick=false;return;}
  let d=b.dataset;
  if(resolving&&['run','site','build','upgrade','confirm','accept','buy','reset','save-now','import-save'].includes(d.action))return;
  switch (d.action) {
    case 'close-minimap':miniOpen=false;render();break;
    case 'close-left':leftOpen=false;render();break;
    case 'retail-studio':retailUI.open(d.id);break;
    case 'retail-inventory':retailUI.open(d.id,'inventory');break;
    case 'retail-plans':retailUI.open(d.id,'plans');break;
    case 'retail-safety':retailUI.open(d.id,'safety');break;
    case 'view': view=d.view;inspectorOpen=true;render();break;
    case 'nav':
      if(d.view==='assets'){leftOpen=true;role='retail';view='world';selected=ownAssets('retail')[0].id;inspectorOpen=true;focusAsset(selected);}
      else{inspectorOpen=view===d.view?!inspectorOpen:true;view=d.view;}
      render();break;
    case 'dashboard-tab': dashboardTab=d.tab;view='world';inspectorOpen=true;render();break;
    case 'close-inspector': inspectorOpen=false;render();break;
    case 'market':case 'shipments':case 'research':case 'reports': view=d.action;inspectorOpen=true;render();break;
    case 'map-filter': mapFilter=d.filter;render();break;
    case 'zoom-in': changeZoom(.15);break;
    case 'zoom-out': changeZoom(-.15);break;
    case 'reset-map': miniOpen=true;mapPan={x:0,y:0};mapZoom=1;render();break;
    case 'toggle-night': nightMode=!nightMode;render();break;
    case 'sound': toggleAmbient();render();break;
    case 'focus-asset':selected=d.id;role=E.asset(state,d.id)?.owner==='delivery'?'delivery':'retail';view='world';inspectorOpen=true;dashboardTab='inv';focusAsset(d.id);render();break;
    case 'run': {
      if(resolving)break;
      resolving=true;render();
      await new Promise(resolve=>setTimeout(resolve,450));
      resolving=false;
      if(commit('round',{},'')){view='reports';inspectorOpen=true;render();toast(`روز ${num(state.round-1)} به پایان رسید. گزارش تجارت آماده است.`);}
      break;
    }
    case 'vehicle': vehicleModal(d.id);break;
    case 'vehicle-preview':confirmAction('گسترش ناوگان',`${state.config.vehicles[d.type].name} · ${credit(state.config.vehicles[d.type].cost)}`,'vehicle',{hubId:d.id,type:d.type});break;
    case 'close': closeModal(); break;
    case 'site': {
      let t = state.sites.find(t => t.id === d.id);
      if (t.assetId) { selected=t.assetId;role=E.asset(state,t.assetId)?.owner==='delivery'?'delivery':'retail';view='world';inspectorOpen=true;dashboardTab='inv';render(); }
      else if (role !== 'supplier') buildModal(t.id);
      else toast('تأمین‌کنندهٔ نمایشی استفاده از انبار دارد.', true);
      break;
    }
    case 'guide':view='guide';inspectorOpen=true;render();break;
    case 'save':saveModal();break;
    case 'experiments':experiments();break;
    case 'import-save':$('#save-file').click();break;
    case 'buy': purchaseModal(d.id); break;
    case 'accept':
      if (commit('purchase', { offerId: d.offer, to: modalData.to, product: modalData.product, quantity: modalData.quantity, rfqId: modalData.rfqId }, 'خرید تسویه و ارسال شد.')) { closeModal(); view = 'shipments'; render(); }
      break;
    case 'transfer': transferModal(d.id); break;
    case 'build': buildModal(); break;
    case 'build-preview': {
      let siteId = $('#build-site').value, c = state.config.facilities[d.type], site = state.sites.find(t => t.id === siteId);
      confirmAction('تأیید خرید دارایی', `${esc(c.name)} در ${E.CITY_NAMES[site.city]}: ${credit(c.cost)}؛ هزینهٔ محل ${credit(c.operating)} در هر روز؛ زمین ثابت با تجهیزات افتتاحیه.`, 'build', { siteId, type: d.type, owner: role === 'delivery' ? 'delivery' : 'retail' });
      break;
    }
    case 'upgrade': {
      let aa = E.asset(state, d.id), m = state.config.modules[d.module];
      confirmAction('تأیید ارتقاء', `${esc(m.name)}: ${credit(m.cost)} اعتبار`, 'upgrade', { assetId: aa.id, module: d.module });
      break;
    }
    case 'confirm': {
      let type = modalData.confirmType, p = modalData.confirmPayload;
      if (type === 'build') {if(commit('build',p,'دارایی تازه به قلمرو شما اضافه شد.')){selected=state.sites.find(s=>s.id===p.siteId).assetId;view='world';inspectorOpen=true;dashboardTab='inv';render();closeModal();}}
      else if (type === 'upgrade') { if(commit('upgrade',p,'دارایی ارتقا پیدا کرد.'))closeModal(); }
      else if(type==='vehicle'){if(commit('vehicle',p,'خودرو به ناوگان اضافه شد.'))closeModal();}
      else if (type === 'restart') {
        try { state = E.createState(p); persist(); closeModal(); role = 'retail'; selected = ownAssets()[0].id; view = 'world'; render(); toast('دنیا بازسازی شد.'); }
        catch (err) { toast(err.message, true); }
      }
      else if (type === 'transfer') {
        let pp = modalData.confirmPayload;
        let q = E.quoteTransfer(state, pp.from, pp.to, pp.product, pp.quantity);
        if (!q.ok) toast(q.reason, true);
        else { commit('transfer', pp, 'انتقال ثبت شد.'); closeModal(); }
      }
      break;
    }
    case 'save-now':if(persist()){closeModal();toast('قلمرو شما ذخیره شد.');}break;
    case 'export-save': download('save.json', E.exportSave(state)); break;
    case 'reset': confirmAction('بازنشانی', 'وضعیت اولیه بازسازی می‌شود.', 'restart', {}); break;
    default: break;
  }
});
document.addEventListener('submit',e=>{let f=e.target;if(f.id==='sales-form')return;if(!['buy-form','transfer-form','research-form','scenario-form','source-form','listing-form'].includes(f.id))return;e.preventDefault();let fd=new FormData(f),v=k=>fd.get(k),n=k=>Number(v(k));if(f.id==='buy-form'){let p={to:v('to'),product:v('product'),quantity:n('quantity')};if(commit('rfq',p,'')){modalData={...p,rfqId:state.rfqs.at(-1).id};showQuotes();}}if(f.id==='transfer-form'){let p={from:f.dataset.from,to:v('to'),product:v('product'),quantity:n('quantity')},q=E.quoteTransfer(state,p.from,p.to,p.product,p.quantity);if(!q.ok)toast(q.reason,true);else confirmAction('تأیید انتقال',`${num(p.quantity)} واحد ${productName(p.product)} · کرایه ${credit(q.fare)}`,'transfer',p);}if(f.id==='research-form')commit('research',{neighborhood:n('neighborhood'),product:v('product')},'تحقیق خریداری شد؛ گزارش روز بعد آماده می‌شود.');if(f.id==='scenario-form')if(commit('scenario',{key:v('scenario')},'سناریو اعمال شد.'))closeModal();if(f.id==='source-form')if(commit('source',{assetId:f.dataset.id,product:v('product'),quantity:n('quantity')},'تأمین شد.'))closeModal();if(f.id==='listing-form')if(commit('listing',{assetId:f.dataset.id,product:v('product'),price:n('price'),quantity:n('quantity')},'انتشار شد.'))closeModal();});
document.addEventListener('change',async e=>{if(e.target.id!=='save-file'||!e.target.files?.[0])return;try{let imported=E.importSave(await e.target.files[0].text());state=imported;role='retail';selected=ownAssets('retail')[0].id;view='world';dashboardTab='inv';inspectorOpen=true;mapZoom=1;mapPan={x:0,y:0};persist();closeModal();render();toast('قلمرو ذخیره‌شده بارگذاری شد.');}catch(err){toast(err.message||'فایل بازی معتبر نیست.',true);}});
document.addEventListener('change',e=>{if(e.target.id==='role-select'){role=e.target.value;selected=ownAssets()[0]?.id||selected;view='world';render();}});
function updateMapTransform(){let el=$('#map-transform');if(el)el.style.transform=`translate(${mapPan.x}px,${mapPan.y}px) scale(${mapZoom})`;let label=$('#zoom-label');if(label)label.textContent=num(Math.round(mapZoom*100))+'٪';let rect=$('#minimap-viewport');if(rect){rect.setAttribute('width',124/mapZoom);rect.setAttribute('height',73/mapZoom);rect.setAttribute('x',120-62/mapZoom-mapPan.x/12);rect.setAttribute('y',62-36.5/mapZoom-mapPan.y/12);}}
function changeZoom(delta){mapZoom=Math.max(.7,Math.min(2.3,mapZoom+delta));updateMapTransform();}
function focusAsset(id){let index=state.sites.findIndex(t=>t.assetId===id);if(index<0)return;let [x,y]=plotPositions[index];mapZoom=1.35;let rect=$('#world-map')?.getBoundingClientRect();let scale=Math.max((rect?.width||innerWidth)/1600,(rect?.height||innerHeight)/1000);mapPan={x:(800-x)*scale*mapZoom,y:(500-y)*scale*mapZoom};}
let audioContext,ambientGain,ambientNodes=[];
function toggleAmbient(){
 if(soundOn){ambientGain?.gain.setTargetAtTime(0,audioContext.currentTime,.3);soundOn=false;return;}
 try{if(!audioContext){audioContext=new (window.AudioContext||window.webkitAudioContext)();ambientGain=audioContext.createGain();ambientGain.gain.value=0;ambientGain.connect(audioContext.destination);[130.81,196,261.63].forEach((frequency,i)=>{let oscillator=audioContext.createOscillator(),gain=audioContext.createGain();oscillator.type='sine';oscillator.frequency.value=frequency;gain.gain.value=.15/(i+1);oscillator.connect(gain);gain.connect(ambientGain);oscillator.start();ambientNodes.push(oscillator);});}audioContext.resume().then(()=>ambientGain.gain.setTargetAtTime(.09,audioContext.currentTime,1));soundOn=true;}catch{toast('پخش صدای محیط در این مرورگر ممکن نیست.',true);}
}
document.addEventListener('wheel',e=>{if(e.target.closest('.world-map')){e.preventDefault();changeZoom(e.deltaY<0?.08:-.08);}},{passive:false});
document.addEventListener('pointerdown',e=>{if(e.button!==0||!e.target.closest('.world-map'))return;dragState={id:e.pointerId,x:e.clientX,y:e.clientY,px:mapPan.x,py:mapPan.y,moved:false};});
document.addEventListener('pointermove',e=>{if(!dragState||dragState.id!==e.pointerId)return;let dx=e.clientX-dragState.x,dy=e.clientY-dragState.y;if(Math.abs(dx)+Math.abs(dy)>6)dragState.moved=true;if(dragState.moved){mapPan={x:Math.max(-900,Math.min(900,dragState.px+dx)),y:Math.max(-600,Math.min(600,dragState.py+dy))};$('#world-map')?.classList.add('dragging');updateMapTransform();}});
function endDrag(){if(dragState?.moved){suppressMapClick=true;setTimeout(()=>suppressMapClick=false,100);}dragState=null;$('#world-map')?.classList.remove('dragging');}
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
document.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;if((e.key==='Enter'||e.key===' ')&&e.target.matches('.map-site')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;}if($('#modal').open)return;let act=({b:'build',m:'market',l:'shipments',r:'research',t:'reports'})[e.key.toLowerCase()];if(act){e.preventDefault();document.querySelector(`.action-dock [data-action="${act}"]`)?.click();}if(e.key==='Escape'){inspectorOpen=false;render();}if(e.key==='+'||e.key==='=')changeZoom(.15);if(e.key==='-')changeZoom(-.15);});
const retailUI=initRetailUI({getState:()=>state,stock:(id,p)=>E.stock(state,id,p),incoming:(id,p)=>E.incomingStock(state,id,p),commit,toast,openModal,buy:purchaseModal,refreshResearch:()=>render(),focusRegion:n=>{selected=state.assets.find(a=>E.siteOf(state,a).neighborhood===n)?.id||selected;inspectorOpen=false;mapFilter='all';focusAsset(selected);render();toast('محلهٔ '+E.NEIGHBORHOODS[n]+' روی نقشه؛ زمین آزاد را انتخاب کن.');}});
render();
if(typeof location!=='undefined'&&new URLSearchParams(location.search).has('qa'))document.title='آزمون مستقل رابط | بازارک';
if(loadMessage)toast(loadMessage,true);
