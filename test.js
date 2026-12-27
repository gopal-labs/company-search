// Relevance test: run with "node test.js". Each line is [search, name expected in the top 3]
const {search,parseCSV,highlight,onlySuffix}=require('./search.js');
const all=parseCSV(require('fs').readFileSync('companies.csv','utf8'));
const cases=[
  ['quilon agro','Quillon Agro Private Limited'],
  ['Everline Foods','Quillon Agro India Private Limited'],
  ['bluepeakinfra','Bluepeak Infra Private Limited'],
  ['bluepeak infrastructure','Bluepeak Infra Private Limited'],
  ['Chandika Textile pvt ltd','Chandika Textiles Private Limited'],
  ['U26441RJ1988PLC100137','Bluepeak Infra India Limited'],
  ['zzzzqqq',null],
];
let failed=0;
for (const [q,want] of cases){
  const top=search(all,q).slice(0,3).map(r=>r.c.name);
  const ok = want ? top.includes(want) : !top.length;
  if (!ok) failed++;
  console.log(ok?'PASS':'FAIL', q, ok?'':'-> got '+top.join(' | '));
}
// A search of only company endings has no name in it, so the page asks for one
for (const [q,want] of [['pvt ltd',true],['Pvt. Ltd.',true],['private limited',true],['LLP',true],['Quillon pvt ltd',false],['',false]]){
  const ok = onlySuffix(q)===want;
  if (!ok) process.exitCode = 1;
  console.log(ok?'PASS':'FAIL', 'onlySuffix', JSON.stringify(q));
}
// [search, number of results expected]
const {smartSearch}=require('./search.js');
for (const [q,want] of [
  ['Girnar Textiles Delhi 2021 above 4 crore',1],
  ['2021 above 4 crore',5],
  ['aaaa',0],
  ['zzzz '.repeat(24),0],
]){
  const got = smartSearch(all,q).found.length, ok = got===want;
  if (!ok) process.exitCode = 1;
  console.log(ok?'PASS':'FAIL', JSON.stringify(q.slice(0,45)), ok?'':`-> got ${got}, wanted ${want}`);
}
// Typed words that must be read the right way: [search, number of results]
for (const [q,want] of [['above 2015',144],['below 2000',223],['between 2 crore and 4 crore',225],['more than 4 crore',105],['4 lakh or less',8],
  ['active companies in Delhi',42],['Girnar Textiles 20/06/2021',1],['CIN: U46570DL2021PTC171377',1],['M/s Girnar Textiles',3]]){
  const r = smartSearch(all,q), got = r.found.filter(({c})=>(!r.state||c.state===r.state)&&(!r.status||c.status===r.status)).length;
  if (got!==want) process.exitCode = 1;
  console.log(got===want?'PASS':'FAIL', q, got===want?'':`-> got ${got}, wanted ${want}`);
}
console.log(`${cases.length-failed}/${cases.length} passed`);
console.log(highlight('Bluepeak Infra Private Limited','bluepek infrastructure').filter(p=>p[1]).map(p=>p[0]));
if (failed) process.exitCode = 1;