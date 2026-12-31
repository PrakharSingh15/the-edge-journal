import {useEffect,useRef,useState} from 'react'
import {Activity, ArrowUpRight, Bell, CalendarDays, ChevronRight, Clock3, Globe2, Info, Newspaper, RefreshCw, SlidersHorizontal, Sparkles, Target} from 'lucide-react'
import {assets,modes,baseline,day,hour,wall,windowFor,move,compare,outlook,sentiment,group,validPrefs} from './macro-core.mjs'
import {pnl} from './model.mjs'
import './macro.css'

const signed=n=>(n>0?'+':'')+n.toFixed(2)+'%'
const fmt=(v,k)=>v==null?'—':v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:k==='EUR'?5:k==='US10Y'?3:2})+(k==='US10Y'?'%':'')
const change=(v,k)=>!v?'—':k==='US10Y'?((v.value-v.base)*100).toFixed(1)+' bp':signed(v.pct)
const color=n=>n>0?'mxUp':n<0?'mxDown':''
const stamp=(t,z)=>t?new Date(t).toLocaleString('en-GB',{timeZone:z,month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—'
function countdown(t){
 const m=Math.max(0,Math.ceil(t/60000))
 return m>=1440?Math.floor(m/1440)+'d '+Math.floor(m%1440/60)+'h':m>=60?Math.floor(m/60)+'h '+m%60+'m':m+'m'
}
function Spark({values,big=false}){
 if(!values?.length)return null
 const min=Math.min(...values),span=Math.max(...values)-min||1
 const points=values.map((v,i)=>[i*200/Math.max(1,values.length-1),45-(v-min)*40/span].join(',')).join(' ')
 return <svg aria-hidden="true" className={'mxSpark '+(big?'mxBig ':'')+color(values.at(-1)-values[0])} viewBox="0 0 200 50" preserveAspectRatio="none"><polygon points={'0,50 '+points+' 200,50'} fill="currentColor" opacity=".075"/><polyline points={points} stroke="currentColor" vectorEffect="non-scaling-stroke" fill="none" strokeWidth="1.7" strokeLinejoin="round"/></svg>
}
function Link({url,children}){return <a href={url} target="_blank" rel="noopener noreferrer">{children} <ArrowUpRight size={13}/></a>}
function Customize({prefs,save,working}){
 const [p,set]=useState(prefs)
 const edit=o=>set({...p,...o})
 return <div className="mx stack">
 <strong>Market presets</strong>
 <div className="row wrap">{Object.entries(modes).map(([mode,keys])=><button key={mode} aria-pressed={keys.join()===p.keys.join()} onClick={()=>edit({keys})}>{mode}</button>)}</div>
 <strong>Watchlist</strong><small>Choose instruments in the order you want them to appear.</small>
 <div className="mxChecks">{Object.entries(assets).map(([k,[name]])=><label key={k}><input type="checkbox" checked={p.keys.includes(k)} onChange={e=>edit({keys:e.target.checked?[...p.keys,k]:p.keys.filter(x=>x!==k)})}/>{name}</label>)}</div>
 <div className="mxChecks">{['start','end'].map(key=><label key={key}>Overnight {key}<select value={p[key]} onChange={e=>edit({[key]:+e.target.value})}>{Array.from({length:24},(_,i)=><option key={i} value={i}>{String(i).padStart(2,'0')}:00</option>)}</select></label>)}</div>
 <label>High-impact reminders while viewing Macro Dashboard<select value={p.remind} onChange={e=>edit({remind:+e.target.value})}>{[0,15,30,60].map(i=><option key={i} value={i}>{i?i+' minutes before':'Off'}</option>)}</select></label>
 {!validPrefs(p)&&<small>Choose at least one instrument and different start and end times.</small>}
 <button className="primary" disabled={working||!validPrefs(p)} onClick={()=>save(p)}>Save dashboard</button></div>
}
function Instrument({k,q,range,period,now,z}){
 const a=move(q,range,period==='YTD'||period==='1M'),b=outlook(q,now,k)
 return <div className="mx stack">
 {a?<><div className="row apart"><h2>{fmt(a.value,k)}</h2><b className={color(a.pct)}>{change(a,k)} · {period}</b></div>
 <Spark values={a.line} big/><div className="row apart wrap"><small>{stamp(a.baseAt,z)} · {fmt(a.base,k)}</small><small>{stamp(a.at,z)} · {fmt(a.value,k)}</small></div>
 <div className="row apart wrap"><span>Low <b>{fmt(a.low,k)}</b></span><span>High <b>{fmt(a.high,k)}</b></span></div></>:<p>No movement data for this window. Try 7D or 1M.</p>}
 <hr/>
 <h3>24-hour outlook · {b?.bias||'Insufficient data'}</h3>
 {b&&<><p>The latest reading is {signed(b.pct)} from the 24-hour reference and sits {Math.round(b.position*100)}% up the observed range.</p>
 <p>Above <strong>{fmt(b.high,k)}</strong>, watch for an upside breakout. Below <strong>{fmt(b.low,k)}</strong>, watch for downside continuation. Between these levels the market remains inside its recent range.</p>
 <small>Directional bias requires a move beyond ±{b.threshold}% and a price in the corresponding outer 40% of the range. This describes momentum, not a probability.</small></>}
 <small>Latest quote · {fmt(q?.bars?.at(-1)?.[1],k)} · {stamp(q?.at,z)} · {z} · May be delayed</small>
 <Link url={'https://finance.yahoo.com/quote/'+encodeURIComponent(assets[k][1])+'/'}>Yahoo Finance · {assets[k][1]}</Link></div>
}
function Score({s,quotes,at,z}){
 const history=Array.from({length:14},(_,i)=>({time:at-(13-i)*day,...sentiment(quotes,at-(13-i)*day)}))
 return <div className="mx stack"><h3>{s.label} · {s.score??'—'} / 100</h3>
 <p>Changes over 24 hours contribute to the score. A stronger dollar or higher VIX lowers it. Each input stops contributing beyond its full scale.</p>
 <div className="mxList">{s.inputs.map(i=><div key={i.key}><b>{i.key} · {signed(i.pct)}</b><small>{i.weight*100}% weight · scale {i.scale}% · {stamp(i.at,z)}</small></div>)}</div>
 <small>50 plus 50 times the weighted mean of changes divided by their scales, capped at ±1 per input. Needs three inputs including a US equity future. Missing weights are redistributed. This is a market indicator, not odds of profit.</small>
 <strong>Past 14 days</strong><div className="mxBars">{history.map(x=><span key={x.time} className={color((x.score??50)-50)} title={stamp(x.time,z)+' · '+(x.score??'No score')} style={{height:(x.score??1)+'%'}}/>)}</div>
 <div className="row apart"><small>{stamp(history[0].time,z)}</small><small>Gaps indicate missing data</small></div>
 <small>0–20 extreme risk-off · 21–40 risk-off · 41–59 neutral · 60–79 risk-on · 80–100 strong risk-on</small></div>
}
function EventInfo({e,z,now,quotes}){
 const rate=/FOMC|Fed |Rate Decision|Federal Funds/i.test(e.title)
 const isPrice=/CPI|PCE|inflation|PPI|Price Index/i.test(e.title)
 const done=e.time<=now
 return <div className="mx stack">
 <strong>{stamp(e.time,z)} · {z} · {e.country}</strong>
 <div className="mxStats">{[['Previous',e.previous],['Forecast',e.forecast],['Actual',done&&e.actual]].map(([label,v])=><div key={label}><small>{label}</small><b>{v||'—'}</b></div>)}</div>
 {rate?<><p>Compare the policy decision and forward guidance with expectations. A hawkish surprise can pressure gold and technology shares if yields climb. A dovish surprise may support them if yields fall.</p>
 <Link url="https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html">Check market-implied rate probabilities on CME FedWatch</Link></>:<p>{isPrice?'Compare inflation with consensus. A hotter release can lift yields and the dollar. Check how gold and index futures respond.':e.impact==='Holiday'?'Trading hours and liquidity may differ. Check your exchange calendar.':'Compare the release with expectations and any revisions. Watch the dollar, yields and equities for confirmation.'}</p>}
 {done&&<><strong>First hour after release</strong>{['NQ','GC','BTC','DXY'].map(k=>{const v=move(quotes[k],[e.time,e.time+hour]);return <div className="row apart" key={k}><span>{assets[k][0]}</span><b>{v&&now>=e.time+hour&&v.at>=e.time+hour-60000&&e.time-v.baseAt<=60000?change(v,k):'—'}</b></div>})}<small>Observed moves can have multiple causes. Dashes indicate incomplete coverage.</small></>}
 <Link url={e.link}>Verify on {e.source}</Link>
 <small>{e.estimateTitle&&"Forex Factory estimate for "+e.estimateTitle+". "}Forecasts are provider estimates where supplied. Confirm actuals at the source.</small></div>
}
export function TradeContext({data:d}){
 return <details className="mx"><summary>At entry · {d.regime} · {d.score}/100</summary><p>{Object.entries(d.moves).map(([k,p])=>k+' '+signed(p)).join(' · ')}</p><small>{d.event?d.event+' within 30 minutes · ':''}Reconstructed from bars available through {stamp(d.at,d.zone)} · {d.zone}</small></details>
}
function Personal({rows,score,m,open,book,api,db}){
 const [filter,set]=useState('Similar')
 const {s,closed,matched,sessions,setups,mistakes,r,rCount}=compare(rows,score,filter)
 const [reply,setReply]=useState(null),[pending,setPending]=useState(false)
 async function reflect(){
  setPending(true)
  try{
   const input="Review my discipline for "+selected+" conditions.\n[0] "+s.n+" trades, "+s.win+" wins, "+s.loss+" losses.\n[1] Most frequent mistake: "+(mistakes[0]?.label||'none tagged')+"\n[2] Session with the most trades: "+(sessions[0]?.label||'unknown')
   const out=await api("coach",{book:book.id,actor:db.user.id,input})
   const q=out.reply.split("\n").slice(1).join(" ").trim()
   setReply({filter,text:/^(What|Which|How) [^.!?\d]{8,240}\?$/i.test(q)?q:"Which part of your process changed under these conditions?"})
  }catch{setReply({filter,text:'Coach unavailable. Your calculated breakdown is still available.'})}
  finally{setPending(false)}
 }
 const selected=filter==='Similar'?group(score):filter
 const best=source=>source.filter(x=>x.n>=5).sort((a,b)=>b.avg-a.avg)[0]
 const session=best(sessions),setup=best(setups)
 return <section className="mxBox"><div className="row apart wrap"><h3><Target/>Your Macro Edge</h3><select aria-label="Trade conditions" value={filter} onChange={e=>set(e.target.value)}>{['Similar','Risk-on','Neutral','Risk-off','Event ±30m','All tagged'].map(x=><option key={x}>{x}</option>)}</select></div>
 <small>{book.name} · {selected} · {s.n} of {closed.length} eligible trades</small>
 {s.n>=10?<><div className="mxStats">{[['Win rate',s.rate.toFixed(1)+'%'],['Profit factor',s.pf===Infinity?'No losses':s.pf?.toFixed(2)],['Average R',rCount>=5?r.toFixed(2)+'R':'—'],['Net',m(s.net)]].map(([l,v])=><div key={l}><small>{l}</small><b>{v??'—'}</b></div>)}</div>
 <p>{session&&'Highest average by session: '+session.label+' ('+session.n+' trades, '+m(session.avg)+' per trade). '}{setup&&'Leading setup: '+setup.label+' ('+setup.n+' trades). '}{mistakes[0]&&'Most recorded mistake: '+mistakes[0].label+' ('+mistakes[0].n+'). '}</p>
 <p><b>Review prompt</b> {mistakes[0]?'Which rule could have helped you avoid “'+mistakes[0].label+'” in these conditions?':s.loss>s.win?'What do your losses in this environment have in common?':'Which of your entry rules held up across these trades?'}</p>{db.ready&&<button disabled={pending} onClick={reflect}><Sparkles/>{pending?'Reviewing…':'Ask AI Coach about these trades'}</button>}{reply?.filter===filter&&<p>{reply.text}</p>}</>:<p>{selected==='Unavailable'?'The current score is unavailable. Choose another group to review past entries.':'Record '+(10-s.n)+' more matching closes with known fees for a performance breakdown.'}</p>}
 <progress value={Math.min(10,s.n)} max="10"/>
 <details><summary>Review matching trades ({matched.length})</summary>{matched.map(t=><button className="mxLine" key={t.id} onClick={()=>open(t)}><span>{t.symbol}<small>{t.opened.replace('T',' ')} · {t.macro.regime}</small></span><b className={color(pnl(t))}>{m(pnl(t))}</b></button>)}</details>
 <small>Entries use historical bars from the last month when available. Saved snapshots stay with this journal. Event matches require a recorded high-impact release within 30 minutes. Group comparisons require five trades per group.</small></section>
}
function Story({item,z}){
 const why={Rates:'Watch yields and the dollar for a change in rate expectations.',Equities:'Compare the move in the Nasdaq 100 with the broader S&P 500.',Crypto:'Check whether Bitcoin and Ethereum are moving together.',Commodities:'Compare crude and gold with the dollar to see whether the move is broad.',FX:'Look for confirmation in the dollar index and US yields.',Global:'Compare equity futures and gold for a change in risk appetite.'}
 return <article className="mxStory"><small>{item.source} · {stamp(item.time,z)} · {item.tags.join(' / ')}</small>
 <a className="mxArticle" href={item.link} target="_blank" rel="noopener noreferrer">{item.title} <ArrowUpRight size={13}/></a>
 {why[item.tags[0]]&&<details><summary>What to watch</summary><p>{why[item.tags[0]]}</p></details>}</article>
}
function Sessions({feed,now,z}){
 const markets=[['Sydney','Sydney','Australia/Sydney'],['Tokyo','Tokyo','Asia/Tokyo'],['India','NIFTY','Asia/Kolkata'],['London','London','Europe/London'],['New York','SPX','America/New_York'],['Crypto']]
 return <section className="mxBox"><h3><Clock3/>Trading sessions</h3><div className="mxSessions">{markets.map(([name,key,zone])=>{
 const s=feed.quotes[key]?.session,a=s?.start*1000,b=s?.end*1000
 const date=wall(now,zone||z).slice(0,10)
 const holiday=key==='NIFTY'&&feed.holidays.includes(date)
 const pause=key==='Tokyo'&&['11:30','12:00'].includes(wall(now,zone).slice(-5,-3)+':'+(+wall(now,zone).slice(-2)>=30?'30':'00'))
 const active=!key||(!holiday&&!pause&&a<=now&&now<b)
 const state=!key?'24 hours':holiday?'Holiday':!s?'Unavailable':pause&&a<=now&&now<b?'Break':active?'Closes in '+countdown(b-now):a>now?'Opens in '+countdown(a-now):'Closed'
 return <div key={name}><b><i className={active?'mxActive':''}/>{name}</b><small>{state}</small><progress max="100" value={active?(key?100*(now-a)/(b-a):100):0}/></div>
 })}</div><small>Indicative regular hours from exchange quotes. Verify special sessions and holidays before trading.</small></section>
}
export function Macro({book,db,api,Modal,all,m,open}){
 const [feed,show]=useState(),[error,fail]=useState(''),[working,busy]=useState(false),[now,tick]=useState(Date.now),[period,choose]=useState('Overnight'),[modal,pop]=useState(null),[ai,write]=useState(null),[tab,view]=useState('Upcoming'),[more,expand]=useState(false)
 const serial=useRef(0),z=book.zone||Intl.DateTimeFormat().resolvedOptions().timeZone
 const request=(op,data)=>api(op,{actor:db.user.id,book:book.id,...data})
 async function load(force=false,prefs){
  const token=++serial.current
  busy(true);fail('')
  try{
   const f=await request('macro',{force,prefs})
   if(serial.current!==token)return
   show(f);tick(Date.now());if(prefs)pop(null)
   if(f.ai&&f.at)request('macro-brief').then(r=>{if(serial.current===token&&r.brief?.time===f.at)write(r.brief)}).catch(()=>{})
  }catch(e){if(serial.current===token)fail(e.message)}
  finally{if(serial.current===token)busy(false)}
 }
 useEffect(()=>{
  load()
  const timer=setInterval(()=>tick(Date.now()),15000)
  const refresh=setInterval(()=>{if(!document.hidden)load()},305000)
  function wake(){if(!document.hidden){tick(Date.now());load()}}
  document.addEventListener('visibilitychange',wake)
  return ()=>{serial.current++;clearInterval(timer);clearInterval(refresh);document.removeEventListener('visibilitychange',wake)}
 },[book.id])
 if(!feed)return <section className="mx mxBox"><h3><Globe2/>Market overview</h3><p role="status">{error||'Checking prices, headlines and economic releases…'}</p>{error&&<button onClick={()=>load(true)}>Retry</button>}</section>
 const {prefs:p,quotes,events,news}=feed,at=feed.at||now,stale=!feed.at||now-at>hour/2
 const range=windowFor(at,z,period,p),score=sentiment(quotes,at)
 const watch=p.keys.map(k=>({k,q:quotes[k],a:move(quotes[k],range,period==='1M'||period==='YTD'),bias:stale?null:outlook(quotes[k],at,k)?.bias}))
 const current=events.filter(e=>e.time>=now)
 const next=current.find(e=>e.impact==='High')
 const reminder=next&&next.time-now<=p.remind*60000
 const schedule=tab==='Recent'?events.filter(e=>e.time<now&&e.impact!=='Holiday').reverse():tab==='High impact'?current.filter(e=>e.impact==='High'):current.filter(e=>e.impact!=='Holiday'||e.country==='USD'||e.country==='INR')
 const local=+wall(now,z).slice(11,13)
 const moves=watch.filter(x=>x.a).slice(0,4)
 const tagged=all.map(t=>({...t,macro:feed.entries[t.id]||t.macro}))
 const summary=ai?.time===at&&!stale?ai.text:null
 const close=()=>pop(null)
 return <div className="mx mxLayout">
 <div className="row apart wrap"><small>{feed.at?(stale?'Cached · ':'Checked ')+stamp(at,z):'Market quotes unavailable'} · Prices may be delayed</small><div className="row"><button onClick={()=>pop({settings:true})}><SlidersHorizontal/>Customize</button><button disabled={working} onClick={()=>load(true)}><RefreshCw className={working?'mxSpin':''}/>{working?'Updating':'Refresh'}</button></div></div>
 {error&&<p role="alert">{error}</p>}
 {feed.failed.some(k=>['Fed','BLS','Calendar'].includes(k))&&<small role="status">Some releases may be missing. Check the {feed.failed.filter(k=>['Fed','BLS','Calendar'].includes(k)).map(k=>k==='Calendar'?'Forex Factory':k).join(', ')} calendar.</small>}
 {reminder&&<div className="mxNote"><Bell/>{next.title} in {countdown(next.time-now)} · {stamp(next.time,z)}</div>}
 {stale&&<div className="mxNote">No fresh market update. Cached prices retain their original timestamps. Current bias and matching are paused.</div>}
 <div className="mxTop"><section className="mxBox mxBrief">
 <h3><Sparkles/>{local<12?'Morning':local<17?'Afternoon':'Evening'} briefing <small>{summary?'AI · 24h':'Calculated'}</small></h3>
 <h2>{stale?'Last available snapshot':score.score==null?'Limited market coverage':score.label+' conditions'}</h2>
 {summary&&<p>{summary}</p>}
 <p><b>{period}</b> · {moves.map(({k,a})=>assets[k][0]+' '+change(a,k)).join(' · ')||'No comparable bars. Try another time range.'}</p>
 <div className="row wrap">{['NDX','SPX'].map(k=>{
 const q=quotes[k],d=q?.daily?.slice(-2)
 if(!d?.length)return null
 const latest=q.bars?.at(-1),diff=q.previous&&latest?(latest[1]/q.previous-1)*100:null
 return <small key={k} title={stamp(q.at,z)}>{assets[k][0]} cash {q.session?.end*1000>now&&q.session.start*1000<now?'session':'close'} <b className={color(diff)}>{diff!=null?signed(diff):'—'}</b></small>})}</div>
 {next&&<button className="mxText" onClick={()=>pop({event:next})}><CalendarDays/>High impact · {next.title} · {stamp(next.time,z)}</button>}
 </section>
 <button className="mxBox mxMeter" onClick={()=>pop({score:true})}><span>Market sentiment <Info size={14}/></span>
 <svg viewBox="0 0 200 110" aria-hidden="true">{['#ce435b','#dd8a88','#aaa3a9','#71b7a7','#189774'].map((c,i)=><path key={i} d="M18 100 A82 82 0 0 1 182 100" pathLength="100" stroke={c} fill="none" strokeWidth="12" strokeDasharray="18.5 101" strokeDashoffset={-20*i}/>)}{score.score!=null&&<circle cx="18" cy="100" r="8" stroke="var(--surface)" strokeWidth="3" fill="var(--ink)" transform={'rotate('+score.score*1.8+' 100 100)'}/>}<text x="100" y="97" textAnchor="middle" fill="var(--ink)" fontSize="42" fontWeight="650">{score.score??'—'}</text></svg>
 <strong>{score.label}</strong><small>24h · {score.inputs.length}/5 inputs · Why this score?</small></button></div>
 <div className="row apart wrap"><h3><Activity/>Market snapshot</h3><div className="mxTabs">{['Overnight','Today','24H','7D','1M','YTD'].map(x=><button key={x} aria-pressed={x===period} onClick={()=>choose(x)}>{x}</button>)}</div></div>
 <small>{stamp(range[0],z)} – {stamp(range[1],z)} · {z} · 24h bias · Select a card for levels</small>
 <div className="mxGrid">{watch.map(({k,q,a,bias})=><button key={k} className="mxBox mxQuote" onClick={()=>pop({instrument:k})}><span>{assets[k][0]}<ChevronRight size={14}/></span><span><strong>{fmt(a?.value??q?.bars?.findLast(b=>b[0]<=range[1])?.[1],k)}</strong><b className={color(a?.pct)}>{change(a,k)}</b></span>
 {a?<Spark values={a.line}/>:<small className="mxNo">Closed or unavailable</small>}
 <span><small>{stamp(a?.at||q?.bars?.findLast(b=>b[0]<=range[1])?.[0],z)}</small><small className={bias==='Bullish'?'mxUp':bias==='Bearish'?'mxDown':''}>{bias||'—'}</small></span></button>)}</div>
 <div className="mxPair"><section className="mxBox"><h3><CalendarDays/>Economic calendar</h3>
 <div className="mxTabs">{['Upcoming','High impact','Recent'].map(x=><button key={x} aria-pressed={x===tab} onClick={()=>{view(x);expand(false)}}>{x}</button>)}</div>
 {schedule.slice(0,more?30:4).map((e,i)=><button className="mxLine" key={i} onClick={()=>pop({event:e})}><span><small>{stamp(e.time,z)} · {e.country} · <b className={e.impact==='High'?'mxDown':''}>{e.impact}</b></small>{e.title}</span><small>{e.time>now?countdown(e.time-now):'Review'} ›</small></button>)}
 {!schedule.length&&<p>No matching events in the available calendar.</p>}
 {schedule.length>4&&<button className="mxText" onClick={()=>expand(!more)}>{more?'Show less':'Show more'}</button>}
 <small>Weekly releases, US labor data and Fed meetings. Coverage varies. Check event times with the source.</small></section>
 <section className="mxBox"><h3><Newspaper/>Market headlines</h3>{news.length===0&&<p>No recent headlines available.</p>}
 {news.slice(0,4).map(item=><Story key={item.link} item={item} z={z}/>)}</section></div>
 <Personal {...{rows:tagged,score:stale?null:score.score,book,m,open,api,db}}/>
 <Sessions {...{feed,now,z}}/>
 <details><summary>Sources and update status {feed.failed.length?'· '+feed.failed.length+' feeds unavailable':''}</summary>
 <p>Yahoo Finance · 30-minute prices and daily history. Changes use the last observation at or before each boundary. Direction labels use recent 24-hour momentum. Futures can roll between contracts.</p>
 <p>Forex Factory · {stamp(feed.stamps.Calendar,z)} · Federal Reserve · {stamp(feed.stamps.Fed,z)} · BLS · {stamp(feed.stamps.BLS,z)} · CNBC and MarketWatch RSS. Refresh checks every five minutes while open. Manual updates have a one-minute cooldown.</p>
 {feed.failed.length>0&&<p>Unavailable or previously cached · {feed.failed.join(', ')}</p>}
 <p>{feed.ai?'AI uses public market inputs. Verify the generated summary against prices and sources.':'AI briefing unavailable or disabled. The summary uses calculated changes.'} Market context is for review and does not predict returns.</p></details>
 {modal&&<Modal title={modal.settings?'Customize dashboard':modal.score?'Market sentiment':modal.event?.title||assets[modal.instrument][0]} close={close} wide={!!modal.settings}>
 {modal.settings&&<><Customize prefs={p} save={prefs=>load(false,prefs)} working={working}/>{error&&<p>{error}</p>}</>}
 {modal.score&&<Score s={score} {...{quotes,at,z}}/>}
 {modal.instrument&&<Instrument k={modal.instrument} q={quotes[modal.instrument]} {...{range,period,now,z}}/>}
 {modal.event&&<EventInfo e={modal.event} {...{z,now,quotes}}/>}</Modal>}
 </div>
}
