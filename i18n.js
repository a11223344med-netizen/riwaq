/* اللغة: العربية RTL / الإنجليزية LTR. الترجمة تُطبَّق على الواجهة فقط، ولا تُترجم أسماء المواد والمهام والملاحظات التي يكتبها المستخدم */
const ARX=/[\u0600-\u06FF]/,I18N={ORIG:new WeakMap(),ORIGA:new WeakMap()};
let EN={},EP=[];
const isEn=()=>st.set.lang==='en';
const dn=x=>x.replace(/[\u064B-\u0652\u0670\u0640]/g,''),ENN={};
function trs(s){const t=s.trim();if(!t||!ARX.test(t))return null;if(!I18N.ready){for(const k in EN)ENN[dn(k)]=EN[k];I18N.ready=1}let d=EN[t];if(d===undefined)d=ENN[dn(t)];if(d!==undefined)return s.replace(t,d);
for(const [re,f] of EP){const m=t.match(re);if(m)return s.replace(t,typeof f=='function'?f(...m):t.replace(re,f))}
if(t.includes(' · ')){let ch=0;const o=t.split(' · ').map(x=>{const q=trs(x);if(q!=null){ch++;return q}return x});if(ch)return s.replace(t,o.join(' · '))}
return null}
const I18A=['placeholder','title','aria-label'];
function trNode(n){if(n.nodeType==3){const v=n.nodeValue;const r=trs(v);if(r!=null&&r!==v){if(!I18N.ORIG.has(n))I18N.ORIG.set(n,v);n.nodeValue=r}}else if(n.nodeType==1){const tg=n.tagName;if(tg=='SCRIPT'||tg=='STYLE')return;I18A.forEach(a=>{const v=n.getAttribute(a);if(v&&ARX.test(v)){const r=trs(v);if(r!=null&&r!==v){const m=I18N.ORIGA.get(n)||{};if(m[a]===undefined)m[a]=v;I18N.ORIGA.set(n,m);n.setAttribute(a,r)}}});for(let c=n.firstChild;c;c=c.nextSibling)trNode(c)}}
function trAll(){if(typeof document==='undefined'||!document.body)return;trNode(document.body)}
function trRestore(n){if(n.nodeType==3){if(I18N.ORIG.has(n)){n.nodeValue=I18N.ORIG.get(n);I18N.ORIG.delete(n)}}else if(n.nodeType==1){const m=I18N.ORIGA.get(n);if(m){for(const a in m)n.setAttribute(a,m[a]);I18N.ORIGA.delete(n)}for(let c=n.firstChild;c;c=c.nextSibling)trRestore(c)}}
function applyDir(){if(typeof document==='undefined'||!document.documentElement)return;const e=isEn();document.documentElement.setAttribute('lang',e?'en':'ar');document.documentElement.setAttribute('dir',e?'ltr':'rtl');if(e)trAll();else if(document.body)trRestore(document.body)}
Object.assign(A,{setLang(l){st.set.lang=l=='en'?'en':'ar';save();applyDir();R();if(isEn())trAll();document.title=isEn()?'Riwaq':'رِواق';toast(isEn()?'Language: English':'اللغة: العربية')}});
const _vs4=V.set;V.set=()=>{if(sp!='lang')return _vs4();return`<div class='row'><button class='b g' onclick='A.spb()'>${isEn()?'← Settings':'→ الإعدادات'}</button></div><h2>${isEn()?'Language':'اللغة'}</h2><div class='bx lv'><div class='row'><button class='b ${isEn()?'g':''}' onclick='A.setLang("ar")'>العربية</button><button class='b ${isEn()?'':'g'}' onclick='A.setLang("en")'>English</button></div><div class='m'>${isEn()?'Names of subjects, tasks and notes you write are never translated. Language is saved to your account.':'أسماء المواد والمهام والملاحظات التي تكتبها لا تُترجم. اللغة تُحفظ لحسابك.'}</div></div>`};
(function(){if(typeof MutationObserver==='undefined'||typeof document==='undefined'||!document.body)return;new MutationObserver(ms=>{if(!isEn())return;for(const m of ms){if(m.type=='characterData')trNode(m.target);else m.addedNodes.forEach(trNode)}}).observe(document.body,{childList:true,subtree:true,characterData:true});applyDir()})();
R();
