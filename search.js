const SUFFIX = /\b(private|pvt|limited|ltd|llp)\b/g;
const clean = s => s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
// Fold common spelling variants, e.g. "Vasundhara" / "Wasundhraa"
const fold = s => s.replace(/ph/g,'f').replace(/w/g,'v').replace(/ee/g,'i').replace(/oo/g,'u').replace(/(.)\1+/g,'$1');
// Long forms people type, mapped to the short form used in names
const SHORT = {infrastructure:'infra', pkg:'packaging'};
// Don't fold a word down to 1 or 2 letters: "aaaa" would become "a" and match almost everything
// "infrastucture" and other near misses of the long word count too
const norm = w => { const long = w.length>11 && distance(w,'infrastructure')<=2 ? 'infra' : SHORT[w] || w, f = fold(long); return f.length<3 ? long : f; };
const words = s => { const c = clean(s); return (c.replace(SUFFIX,' ').trim() || c).split(/\s+/).filter(Boolean).map(norm); };

// True when the text is only company endings, such as "Pvt Ltd", with no name
const onlySuffix = s => !!clean(s) && !clean(s).replace(SUFFIX,' ').trim();

// Rare words identify a company better than common ones, so they weigh more
const cache = new WeakMap();
function weights(list){
  if (!cache.has(list)){
    const df = {};
    for (const c of list) for (const w of new Set([...words(c.name), ...words(c.old_name)])) df[w]=(df[w]||0)+1;
    cache.set(list, w => Math.log(1 + list.length / (df[w]||1)));
  }
  return cache.get(list);
}
// Splits a name into pieces and flags the ones the search matched
function highlight(text, query){
  const q = words(query), joined = q.join('');
  return text.split(/([^A-Za-z0-9]+)/).map(part => {
    const w = norm(part.toLowerCase());
    const hit = !!w && !w.match(SUFFIX) && q.some(t => wordScore(t,w,0) || (w.length>3 && joined.includes(w)));
    return [part, hit];
  });
}

// Edit distance where a swap of two neighbouring letters counts as one mistake
function distance(a,b){
  let prev2, prev = [...Array(b.length+1).keys()];
  for (let i=1;i<=a.length;i++){
    const cur=[i];
    for (let j=1;j<=b.length;j++){
      cur[j]=Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+(a[i-1]!==b[j-1]));
      if (i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) cur[j]=Math.min(cur[j], prev2[j-2]+1);
    }
    prev2=prev; prev=cur;
  }
  return prev[b.length];
}
function wordScore(q,w,extra){
  if (q===w) return 1;
  if (w.startsWith(q)) return .9;
  const allowed = (q.length<4 ? 0 : q.length<8 ? 1 : 2) + extra;
  if (!allowed) return 0;
  const d = Math.min(distance(q,w), distance(q,w.slice(0,q.length)));
  return d<=allowed ? .8 - d*.15 : 0;
}
function nameScore(q,name,extra,weigh){
  if (!name) return 0;
  const n = words(name);
  let total = 0, weight = 0;
  for (const t of q){
    let best = 0, word;
    for (const w of n){ const s = wordScore(t,w,extra); if (s>best){ best=s; word=w; } }
    if (!best) { total = 0; break; }
    total += best * weigh(word);
    weight += weigh(word);
  }
  let score = total ? total / weight : 0;
  if (n.join('').includes(q.join(''))) score = Math.max(score,.85); // missing or extra spaces
  return score && score + .05 * Math.min(1, q.length / n.length);
}
function search(list, query, extra=0){
  const q = words(query), id = query.replace(/[^a-z0-9]/gi,'').toUpperCase();
  if (!q.length) return query.trim() ? [] : list.map(c=>({c}));
  const weigh = weights(list);
  const isNumber = id.length>=5 && /\d{3}/.test(id);
  return list.map(c=>{
    if (isNumber){
      const n=c.company_number;
      const score = n.includes(id) ? 2 : id.length>=18 && distance(id,n)<=2 ? 1 : 0;
      return {c,score};
    }
    const now=nameScore(q,c.name,extra,weigh), old=nameScore(q,c.old_name,extra,weigh)*.97;
    return {c, score:Math.max(now,old), viaOld:old>now};
  }).filter(r=>r.score).sort((a,b)=>b.score-a.score || (b.c.status==='Active')-(a.c.status==='Active') || a.c.name.localeCompare(b.c.name));
}
// Words that mean a filter, e.g. "Girnar Textiles Kerala" or "kerela strike off"
const STATES = {'Delhi':['dl'],'Gujarat':['gj'],'Karnataka':['ka'],'Kerala':['kl'],'Maharashtra':['mh'],
  'Rajasthan':['rj'],'Tamil Nadu':['tn'],'Telangana':['tg','ts'],'Uttar Pradesh':['up'],'West Bengal':['wb','bengal']};
const STATUSES = {'Active':[],'Amalgamated':[],'Strike Off':['struck off'],'Under Liquidation':['liquidation']};
const squash = s => clean(s).replace(/ /g,'');

function lookup(text, table){
  for (const [value,aliases] of Object.entries(table))
    for (const form of [value,...aliases].map(squash)){
      const allowed = form.length>=9 ? 2 : form.length>=5 ? 1 : 0;
      if (text===form || (allowed && distance(text,form)<=allowed)) return value;
    }
}
function textSearch(list, query){
  // If the whole text matches a company, never treat part of its name as a filter
  const whole = search(list,query);
  if (whole.length) return {found:whole, name:query, state:'', status:''};
  const left = clean(query).split(' ').filter(w=>w && w!=='in');
  const picked = {state:'', status:''};
  for (const [key,table] of [['status',STATUSES],['state',STATES]])
    search: for (const size of [2,1])
      for (let i=0;i+size<=left.length;i++){
        const value = lookup(left.slice(i,i+size).join(''), table);
        if (value){ picked[key]=value; left.splice(i,size); break search; }
      }
  if (!picked.state && !picked.status) return {found:whole, name:query, ...picked};
  const name = left.join(' ');
  return {found:search(list,name), name, ...picked};
}
// "₹4,00,000", "rs 4 lakh", "above 400000", "below 2 crore"
const AMOUNT = /(?:\b(above|over|below|under|upto|up to)\s*)?(₹|\brs\.?|\binr\b)?\s*\b(\d[\d,]*(?:\.\d+)?)(?![\d,a-z]*\d)\s*(lakhs?\b|lacs?\b|crores?\b|cr\b)?(\s*(?:and above|or above|or more|\+))?/i;

function readAmount(query){
  // A year typed before the amount is also a number, so look for one marked as money first
  const all = [...query.matchAll(new RegExp(AMOUNT.source,'gi'))];
  const m = all.find(([,before,currency,digits,unit,after]) => before || currency || unit || after || digits.includes(',')) || all[0];
  if (!m) return;
  const [text, before, currency, digits, unit, after] = m;
  const marked = !!(before || currency || unit || after || digits.includes(','));
  if (!marked && digits.length<5) return; // short bare numbers are years or company numbers
  const times = !unit ? 1 : /^c/i.test(unit) ? 1e7 : 1e5;
  return {text, marked, value: Number(digits.replace(/,/g,''))*times, below: /below|under|up ?to/i.test(before||'')};
}
// Rewrite everyday wording into the few forms the rules below understand
const tidy = q => q
  .replace(/\bm\/s\b\.?|\bcin\b\s*:?|\b(formerly|company|companies|incorporated|registered)\b/gi,' ')
  .replace(/\(p\)/gi,' pvt ')
  .replace(/\b(more than|at ?least|minimum)\b/gi,'above')
  .replace(/\b(less than|at ?most|maximum)\b/gi,'below')
  .replace(/((?:₹|\brs\.? ?)?\d[\d,.]*(?: ?(?:lakhs?|lacs?|crores?|cr))?) (?:or|and) (?:less|below)\b/gi,'below $1')
  .replace(/\s+/g,' ').trim();

// A year or date condition. Returns the text used, a label for the page and a test
const Y = '((?:19|20)\\d\\d)', NOT_MONEY = '(?![\\d,.]| ?(?:lakh|lac|crore|cr\\b))';
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function readWhen(q){
  const yearOf = c => Number(c.incorporated.split('/')[2]);
  let m = q.match(new RegExp('\\bbetween '+Y+' and '+Y+NOT_MONEY,'i'));
  if (m) return {text:m[0], label:`from ${m[1]} to ${m[2]}`, test:c => yearOf(c)>=+m[1] && yearOf(c)<=+m[2]};
  m = q.match(new RegExp('\\b(after|above|over|since|from|before|below|under|up ?to) '+Y+NOT_MONEY,'i'));
  if (m){
    const word = m[1].toLowerCase(), year = +m[2];
    const test = /since|from/.test(word) ? y=>y>=year : /up/.test(word) ? y=>y<=year : /before|below|under/.test(word) ? y=>y<year : y=>y>year;
    const label = /since|from/.test(word) ? `in ${year} or later` : /up/.test(word) ? `in ${year} or earlier` : /before|below|under/.test(word) ? `before ${year}` : `after ${year}`;
    return {text:m[0], label, test:c => test(yearOf(c))};
  }
  // "20/06/2021" or "20 Jun 2021" (day first, as written in India)
  m = q.match(/\b(\d{1,2})(?:[\/-](\d{1,2})[\/-]| (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* )((?:19|20)\d\d)\b/i);
  if (m){
    const month = m[2] ? +m[2] : MONTHS.indexOf(m[3].toLowerCase())+1;
    const date = `${month}/${+m[1]}/${m[4]}`;
    return {text:m[0], label:`on ${m[1]}/${month}/${m[4]}`, test:c => c.incorporated===date};
  }
}
// "between 2 crore and 4 crore", or "between 2 and 4 crore"
function readRange(q){
  const m = q.match(/\bbetween ₹? ?([\d,.]+)( ?(?:lakhs?|lacs?|crores?|cr))? and ₹? ?([\d,.]+) ?(lakhs?|lacs?|crores?|cr)\b/i);
  if (!m) return;
  const rupees = (n,unit) => Number(n.replace(/,/g,''))*(/^ ?c/i.test(unit) ? 1e7 : 1e5);
  return {text:m[0], value:rupees(m[1], m[2]||m[4]), max:rupees(m[3], m[4])};
}
// A full company number, or its last 6 digits, typed along with other words
function readNumber(list, q){
  const m = q.match(/\b([UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}|\d{6})\b/i);
  if (!m || m[0]===q) return;
  const id = m[0].toUpperCase();
  if (list.some(c=>c.company_number.endsWith(id))) return {text:m[0], id};
}

// Every part of the input must match the same company
function smartSearch(list, typed){
  let rest = tidy(typed);
  const take = found => { if (found) rest = rest.replace(found.text,' ').replace(/\s+/g,' ').trim(); return found; };
  const number = take(readNumber(list, rest));
  let when = take(readWhen(rest));
  let amount = take(readRange(rest));
  if (!amount){
    const one = readAmount(rest);
    if (one?.marked || (one && !textSearch(list,rest).found.length)) amount = take(one);
  }
  // A lone year is only a filter if the text as a whole matches nothing
  if (!when && !textSearch(list,rest).found.length){
    const year = rest.match(/\b(19|20)\d\d\b/)?.[0];
    if (year) when = take({text:year, label:year, test:c => c.incorporated.endsWith(year)});
  }
  if (when || amount || number) rest = rest.replace(/\b(paid[- ]?up|capital|with|in|on|and)\b/gi,' ').replace(/[₹,]/g,' ').trim();

  const result = textSearch(list, rest);
  const capital = r => Number(r.c.paid_up_capital_inr);
  if (number) result.found = result.found.filter(r=>r.c.company_number.endsWith(number.id));
  if (when) result.found = result.found.filter(r=>when.test(r.c));
  if (amount) result.found = result.found
    .filter(r => amount.max!==undefined ? capital(r)>=amount.value && capital(r)<=amount.max : amount.below ? capital(r)<=amount.value : capital(r)>=amount.value)
    .sort((a,b)=>capital(a)-capital(b));
  return {...result, amount, year:when?.label || ''};
}
function parseCSV(text){
  const rows=[[]]; let v='', quoted=false;
  text=text.replace(/^\uFEFF/,'').replace(/\r/g,'');
  for (let i=0;i<text.length;i++){
    const ch=text[i];
    if (quoted){ if(ch!=='"') v+=ch; else if(text[i+1]==='"'){v+='"';i++;} else quoted=false; }
    else if (ch==='"') quoted=true;
    else if (ch===','||ch==='\n'){ rows.at(-1).push(v); v=''; if(ch==='\n') rows.push([]); }
    else v+=ch;
  }
  if (v||rows.at(-1).length) rows.at(-1).push(v);
  const [head,...body]=rows.filter(r=>r.length);
  return body.map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??''])));
}
if (typeof module!=='undefined') module.exports={smartSearch,search,parseCSV,highlight,onlySuffix};