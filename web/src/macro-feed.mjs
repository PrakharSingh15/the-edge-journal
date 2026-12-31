import {assets,baseline,day,hour,epoch,snapshot,sentiment,validPrefs,wall} from './macro-core.mjs'
import {gzipSync,gunzipSync} from 'node:zlib'

const fed='https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'
const bls='https://www.bls.gov/schedule/news_release/bls.ics'
const ff='https://nfs.faireconomy.media/ff_calendar_thisweek.json'
const sources=[
 ['CNBC','https://www.cnbc.com/id/100003114/device/rss/rss.html','www.cnbc.com'],
 ['MarketWatch','https://feeds.content.dowjones.io/public/rss/mw_topstories','www.marketwatch.com'],
 ['Federal Reserve','https://www.federalreserve.gov/feeds/press_monetary.xml','www.federalreserve.gov']
]
async function read(url){
 const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(6000),redirect:'error'})
 if(!r.ok)throw Error(String(r.status))
 const chunks=[]
 let size=0
 for await (const x of r.body){if((size+=x.length)>1800000)throw Error('Large response');chunks.push(x)}
 return Buffer.concat(chunks).toString()
}
export function parseQuote(data,symbol,daily=false){
 const {meta,timestamp,indicators}=data.chart.result[0]
 if(meta.symbol!==symbol||!timestamp?.length)throw Error('Missing bars')
 const q=indicators.quote[0],time=meta.regularMarketTime*1000
 const bars=[]
 for(let i=0;i<timestamp.length;i++){
  const value=q.close[i],start=timestamp[i]*1000
  if(!Number.isFinite(value)||value<=0||start>time)continue
  const at=Math.min(time,start+(daily?day:hour/2))
  if(at<=bars.at(-1)?.[0])continue
  bars.push([at,...[value,q.high?.[i]??value,q.low?.[i]??value].map(v=>+v.toFixed(5))])
 }
 if(bars.length<2||!Number.isFinite(time)||time>Date.now()+60000)throw Error('Invalid history')
 const last=bars.at(-1)
 if(meta.regularMarketPrice>0&&last[0]===time)last[1]=meta.regularMarketPrice
 return {bars,session:meta.currentTradingPeriod?.regular,previous:meta.previousClose,at:time}
}
async function quote(s,daily=false,fetchText=read){
 const url='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(s)+'?'+(daily?'interval=1d&range=2y':'interval=30m&range=1mo')
 return parseQuote(JSON.parse(await fetchText(url)),s,daily)
}
const clean=s=>String(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n)).replace(/\s+/g,' ').trim().slice(0,220)
export function stories(xml,source,host){
 const items=[]
 for(const block of xml.split('<item>').slice(1,50)){
  const field=k=>clean(block.split('<'+k+'>')[1]?.split('</'+k+'>')[0])
  const title=field('title'),link=field('link'),time=Date.parse(field('pubDate'))
  if(!link.startsWith('https://'+host+'/')||!title||!Number.isFinite(time)||time>Date.now()+60000)continue
  const tags=[[/fed\b|rates?\b|yields?|inflation|jobs|cpi|treasur/i,'Rates'],[/nasdaq|futures|stocks?|dow\b|shares|s&p|markets?|earnings|equities/i,'Equities'],[/crypto|bitcoin|ether|stablecoin/i,'Crypto'],[/oil|gold|crude|silver|opec/i,'Commodities'],[/dollar|rupee|yen|euro|currency/i,'FX'],[/china|tariff|trade war|sanction|iran/i,'Global']].filter(([re])=>re.test(title)).map(x=>x[1])
  if(tags.length||source==='Federal Reserve')items.push({title,time,link,source,tags})
 }
 return items
}
export function meetings(html){
 const events=[]
 for(const [,y,body] of html.matchAll(/>(20\d\d) FOMC Meetings<([\s\S]*?)(?=>20\d\d FOMC Meetings<|$)/g)){
  for(const [,month,end] of body.matchAll(/fomc-meeting__month[^>]*>\s*<strong>([A-Za-z/]+)<\/strong>[\s\S]{1,180}?fomc-meeting__date[^>]*>\s*\d+-(\d+)/g)){
   const date=new Date(end+' '+month.split('/').at(-1)+' '+y+' 00:00 UTC')
   if(!Number.isFinite(+date))continue
   const iso=date.toISOString().slice(0,10)
   // The Fed's revised 2027 calendar explicitly excludes a decision in October.
   if(iso==='2027-10-27')continue
   for(const [clock,title] of [['14:00','FOMC rate decision'],['14:30','Fed press conference']]){
    events.push({time:epoch(iso+'T'+clock,'America/New_York'),title,country:'USD',impact:'High',link:fed,source:'Federal Reserve'})
   }
  }
 }
 if(!events.length)throw Error('Schedule unavailable')
 return events
}
export function laborCalendar(ics){
 const items=[]
 for(const block of ics.split('BEGIN:VEVENT').slice(1)){
  const title=block.match(/^SUMMARY:(.+)/m)?.[1]?.trim()
  const t=block.match(/DTSTART;TZID=(?:US-Eastern|America\/New_York):(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/)
  if(!t||!['Employment Situation','Consumer Price Index','Producer Price Index','Job Openings and Labor Turnover Survey'].includes(title))continue
  const time=epoch(t[1]+'-'+t[2]+'-'+t[3]+'T'+t[4]+':'+t[5],'America/New_York')
  if(Number.isFinite(time))items.push({time,title,country:'USD',impact:title.startsWith('Job Openings')?'Medium':'High',source:'US Bureau of Labor Statistics',link:'https://www.bls.gov/schedule/news_release/'})
 }
 if(!items.length)throw Error('Labor calendar unavailable')
 return items
}
export function calendar(data){
 const events=data.filter(e=>['USD','INR','EUR','JPY','GBP','AUD','CNY','CAD'].includes(e.country)&&['High','Medium','Holiday','Low'].includes(e.impact)&&Number.isFinite(Date.parse(e.date))).map(e=>({time:Date.parse(e.date),title:clean(e.title),country:e.country,impact:e.impact,forecast:clean(e.forecast),previous:clean(e.previous),actual:clean(e.actual),source:'Forex Factory',link:'https://www.forexfactory.com/calendar'}))
 if(!events.length)throw Error('Calendar unavailable')
 return events
}
export async function pull(old={},readText=read){
 const now=Date.now(),quotes={...old.quotes},failed=[],jobs=[],news=[],stamps={...old.stamps}
 let dates=old.dates||[],labor=old.labor||[],week=old.week||[],holidays=old.holidays||[]
 function add(key,fn){jobs.push(async()=>{if(Date.now()-now>10000){failed.push(key);return}try{await fn();stamps[key]=now}catch(e){if(process.env.MACRO_DEBUG)console.warn(key,e.message);failed.push(key)}})}
 for(const [k,[,s]] of Object.entries(assets)){
  add(k,async()=>{const q=await quote(s,false,readText);quotes[k]={...quotes[k],...q}})
 }
 for(const [city,s] of [['Sydney','^AXJO'],['Tokyo','^N225'],['London','^FTSE']]){
  add(city,async()=>{const q=await quote(s,true,readText);quotes[city]={session:q.session,at:q.at}})
 }
 for(const [label,url,host] of sources)add(label,async()=>{
  const items=stories(await readText(url),label,host)
  if(!items.length)throw Error()
  news.push(...items)
 })
 if(!old.stamps?.BLS||now-old.stamps.BLS>12*hour)add("BLS",async()=>{labor=laborCalendar(await readText(bls))})
 if(!old.stamps?.Fed||now-old.stamps.Fed>12*hour)add('Fed',async()=>{dates=meetings(await readText(fed))})
 if(!old.stamps?.CalendarAttempt||now-old.stamps.CalendarAttempt>hour/2){
  stamps.CalendarAttempt=now
  add('Calendar',async()=>{week=calendar(JSON.parse(await readText(ff)))})
 }else if(old.failed?.includes('Calendar'))failed.push('Calendar')
 if(!old.stamps?.NSE||now-old.stamps.NSE>day)add('NSE',async()=>{holidays=JSON.parse(await readText('https://www.nseindia.in/api/holiday-master?type=trading')).CM.map(e=>new Date(e.tradingDate+' 00:00 UTC').toISOString().slice(0,10))})
 for(const [k,[,s]] of Object.entries(assets)){
  if(!old.stamps?.[k+' daily']||now-old.stamps[k+' daily']>6*hour)add(k+' daily',async()=>{
   const q=await quote(s,true,readText)
   if(quotes[k])quotes[k].daily=q.bars
   else quotes[k]={daily:q.bars}
  })
 }
 // Limit fan-out. Individual provider failures never invalidate other sources.
 await Promise.all(Array.from({length:7},async()=>{while(jobs.length)await jobs.shift()()}))
 for(const key of failed.slice()){
  if(Date.now()-now>10000||failed.length>6)break
  if(key.endsWith(' daily')){
   const k=key.split(' ')[0]
   try{quotes[k]={...quotes[k],daily:(await quote(assets[k][1],true,readText)).bars};stamps[key]=now;failed.splice(failed.indexOf(key),1)}catch{}
  }else if(Object.hasOwn(assets,key)&&!quotes[key]?.bars){
   try{quotes[key]={...quotes[key],...await quote(assets[key][1],false,readText)};stamps[key]=now;failed.splice(failed.indexOf(key),1)}catch{}
  }
 }
 const unique=new Map()
 for(const item of [...news,...old.news||[]].sort((a,b)=>b.time-a.time)){
  if(now-item.time<3*day)unique.set(item.title.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,58),item)
 }
 const events=new Map()
 for(const e of [...old.events||[],...week,...dates,...labor]){
  if(e.time<now-35*day||e.time>now+200*day)continue
  if(e.time>now&&e.source==='Federal Reserve'&&!dates.includes(e))continue
  if(e.time>now&&e.source==='US Bureau of Labor Statistics'&&!labor.includes(e))continue
  if(e.time>now&&e.source==='Forex Factory'&&!week.includes(e))continue
  const name=/federal funds rate|fomc rate decision/i.test(e.title)?'decision':/press conference/i.test(e.title)?'press':/^(CPI m|Consumer Price Index)/i.test(e.title)?'CPI':/^(PPI m|Producer Price Index)/i.test(e.title)?'PPI':/^(Non-Farm Employment Change|Employment Situation)/i.test(e.title)?'Payrolls':/^(JOLTS|Job Openings)/i.test(e.title)?'JOLTS':e.title
  const key=e.time+e.country+name
  const prior=events.get(key)
  events.set(key,{...prior,...e,...(prior?.forecast&&e.source!=='Forex Factory'?{estimateTitle:prior.title}:{})})
 }
 const ok=Object.keys(assets).some(k=>stamps[k]===now)
 return {quotes,events:[...events.values()].sort((a,b)=>a.time-b.time),week,dates,labor,news:[...unique.values()].slice(0,15),at:ok?now:old.at||0,checked:now,failed,stamps,holidays}
}

export function service(db,hosted){
 db.exec(`CREATE TABLE IF NOT EXISTS macro_feed(k INTEGER PRIMARY KEY,body BLOB);
 CREATE TABLE IF NOT EXISTS macro_prefs(book TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,body TEXT);
 CREATE TABLE IF NOT EXISTS macro_entries(trade TEXT PRIMARY KEY REFERENCES trades(id) ON DELETE CASCADE,body TEXT)`)
 const get=db.prepare('SELECT body FROM macro_prefs WHERE book=?')
 const save=db.prepare('INSERT OR REPLACE INTO macro_prefs VALUES(?,?)')
 const put=db.prepare('INSERT OR REPLACE INTO macro_entries VALUES(?,?)')
 const erase=db.prepare('DELETE FROM macro_entries WHERE trade=?')
 let feed,pending,brief,writing
 try{const row=db.prepare('SELECT body FROM macro_feed WHERE k=1').get();if(row)feed=JSON.parse(gunzipSync(row.body))}catch{}
 function capture(book){
  if(!feed?.at||!get.get(book))return
  const zone=JSON.parse(db.prepare('SELECT settings FROM books WHERE id=?').get(book).settings).zone||Intl.DateTimeFormat().resolvedOptions().timeZone
  const rows=db.prepare("SELECT t.id,json_extract(t.body,'$.opened') AS opened,m.body FROM trades t LEFT JOIN macro_entries m ON m.trade=t.id WHERE t.book=?").all(book)
  for(const t of rows){
   const saved=t.body&&JSON.parse(t.body)
   if(saved&&saved.opened===t.opened&&saved.zone===zone){
    if(!saved.event){
     const event=feed.events.find(e=>e.impact==='High'&&Math.abs(e.time-saved.at)<=hour/2)
     if(event)put.run(t.id,JSON.stringify({...saved,event:event.title,eventCoverage:true}))
    }
    continue
   }
   const result=snapshot(feed,t.opened,zone)
   if(result)put.run(t.id,JSON.stringify(result))
   else if(saved)erase.run(t.id)
  }
 }
 async function refresh(force){
  if(hosted&&process.env.EDGE_PRIVATE_MARKET_FEEDS!=='1')throw Error('Private feeds are disabled on hosted servers. Connect licensed market data first.')
  if(!feed||Date.now()-feed.checked>(force?60000:300000)){
   pending??=pull(feed).then(f=>{
    feed=f
    db.prepare('INSERT OR REPLACE INTO macro_feed VALUES(1,?)').run(gzipSync(JSON.stringify(f)))
   }).finally(()=>{pending=null})
   await pending
  }
 }
 async function summarize(ai){
  if(!feed?.at||!ai||Date.now()-feed.at>hour)return null
  if(brief&&brief.time===feed.at)return brief
  const {inputs,label}=sentiment(feed.quotes,feed.at)
  if(inputs.length<3)return null
  const data=JSON.stringify({sentiment:label,direction24h:inputs.map(i=>[assets[i.key][0],i.pct>0?'rose':i.pct<0?'fell':'flat']),newsTopics:[...new Set(feed.news.slice(0,5).flatMap(x=>x.tags))],nextEvents:feed.events.filter(e=>e.time>feed.at&&e.time-feed.at<day&&e.impact==='High').map(x=>x.title)})
  const time=feed.at
  writing??=ai(data).then(text=>{
   if(typeof text!=='string'||text.length<18||text.length>600||/\d/.test(text.replace(/Nasdaq[ -]?100|S&P[ -]?500/gi,''))||/https?:|\b(buy|sell|guaranteed|short this|go long)\b/i.test(text))throw Error()
   return brief={time,text:text.trim()}
  }).catch(()=>null).finally(()=>{writing=null})
  return writing
 }
 function dashboard(book,prefs){
  if(prefs&&!validPrefs(prefs))throw Error('Choose a valid watchlist and two different hours.')
  if(prefs||!get.get(book))save.run(book,JSON.stringify(prefs||baseline))
  capture(book)
  const entries=db.prepare('SELECT m.trade,m.body FROM macro_entries m JOIN trades t ON t.id=m.trade WHERE t.book=?').all(book)
  const {dates,labor,week,...publicData}=feed||{}
  return {...publicData,prefs:JSON.parse(get.get(book).body),entries:Object.fromEntries(entries.map(e=>[e.trade,JSON.parse(e.body)]))}
 }
 function onTrade(book){
  if(!get.get(book))return
  capture(book)
  if(!feed||Date.now()-feed.at>300000)setImmediate(async()=>{
    try{
     await refresh(false)
     if(get.get(book))capture(book)
    }catch{ /* Recheck on the next dashboard visit. */ }
  })
 }
 return {onTrade,capture,refresh,dashboard,summarize}
}
