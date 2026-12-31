import {wallClock,stats,rr} from './model.mjs'
import {feeMissing} from './review.mjs'

export const hour=3600000, day=24*hour
export const assets={
 NQ:['Nasdaq 100 futures','NQ=F'],ES:['S&P 500 futures','ES=F'],GC:['Gold futures','GC=F'],BTC:['Bitcoin','BTC-USD'],ETH:['Ethereum','ETH-USD'],
 NDX:['Nasdaq 100','^NDX'],SPX:['S&P 500','^GSPC'],DJI:['Dow Jones','^DJI'],DXY:['US dollar index','DX-Y.NYB'],VIX:['Cboe VIX','^VIX'],US10Y:['US 10Y yield','^TNX'],WTI:['WTI crude','CL=F'],
 NIFTY:['Nifty 50','^NSEI'],BANK:['Bank Nifty','^NSEBANK'],IVIX:['India VIX','^INDIAVIX'],EUR:['EUR/USD','EURUSD=X'],INR:['USD/INR','INR=X'],SILVER:['Silver futures','SI=F']
}
export const modes={'Global':['NQ','ES','GC','BTC','ETH','NIFTY','DXY','VIX'],Crypto:['BTC','ETH','NQ','ES','DXY','US10Y','VIX','GC'],'India':['NIFTY','BANK','IVIX','INR','NQ','ES','WTI','GC'],'US equities':['NDX','SPX','DJI','VIX','NQ','ES','US10Y','DXY'],Forex:['DXY','EUR','INR','US10Y','GC','WTI'],Commodities:['GC','SILVER','WTI','DXY','US10Y','INR']}
export const baseline={keys:modes.Global,start:21,end:9,remind:0}
export function validPrefs(p){
 return p && Array.isArray(p.keys) && p.keys.length>0 && p.keys.length<=Object.keys(assets).length && new Set(p.keys).size===p.keys.length && p.keys.every(k=>typeof k==='string'&&Object.hasOwn(assets,k)) && [p.start,p.end].every(n=>Number.isInteger(n)&&n>=0&&n<24)&&p.start!==p.end&&[0,15,30,60].includes(p.remind)
}
export const wall=(ms,zone)=>wallClock(zone,new Date(ms))
export function epoch(local,zone){
 const target=Date.parse(local.slice(0,16)+'Z')
 if(!Number.isFinite(target))return NaN
 let n=target
 for(let i=0;i<3;i++)n+=target-Date.parse(wall(n,zone)+'Z')
 return wall(n,zone)===local.slice(0,16)?n:NaN
}
const tag=h=>String(h).padStart(2,'0')+':00'
export function windowFor(now,zone,period,p=baseline){
 const local=wall(now,zone), date=local.slice(0,10), today=Date.parse(date+'T00:00Z')
 const at=(d,h)=>epoch(new Date(today+d*day).toISOString().slice(0,10)+'T'+tag(h),zone)
 if(period==='Overnight'){
  const offset=Number(local.slice(11,13))>=p.start?0:-1
  return [at(offset,p.start),Math.min(now,at(offset+(p.start>p.end?1:0),p.end))]
 }
 return [period==='Today'?at(0,0):period==='YTD'?epoch(date.slice(0,4)+'-01-01T00:00',zone):now-({'24H':1,'7D':7,'1M':30}[period]||1)*day,now]
}
export function prior(points,t){
 let l=0,r=points.length
 while(l<r){const mid=(l+r)>>1;if(points[mid][0]<=t)l=mid+1;else r=mid}
 return points[l-1]
}
export function move(q,[from,to],daily=false){
 const points=(daily?q?.daily:q?.bars)||[]
 if(!Number.isFinite(from)||!Number.isFinite(to))return null
 const a=prior(points,from),b=prior(points,to)
 if(!a||!b||a===b||from-a[0]>4*day||!a[1])return null
 const slice=points.filter(x=>x[0]>from&&x[0]<=to)
 return {at:b[0],baseAt:a[0],value:b[1],base:a[1],pct:100*(b[1]/a[1]-1),high:Math.max(...slice.map(x=>x[2]??x[1])),low:Math.min(...slice.map(x=>x[3]??x[1])),line:[a[1],...slice.map(x=>x[1])]}
}
const weights={NQ:[.25,1],ES:[.25,1],BTC:[.2,3],DXY:[.15,-.6],VIX:[.15,-8]}
export const regime=n=>n==null?'Unavailable':n<=20?'Extreme risk-off':n<=40?'Risk-off':n<60?'Neutral':n<80?'Risk-on':'Strong risk-on'
export const group=n=>n==null?'Unavailable':n<=40?'Risk-off':n<60?'Neutral':'Risk-on'
export function sentiment(quotes,at){
 let sum=0,total=0
 const inputs=[]
 for(const [key,[weight,scale]] of Object.entries(weights)){
  const bars=quotes[key]?.bars||[],end=prior(bars,at),start=prior(bars,at-day)
  if(!end||!start||start===end||at-end[0]>(key==='VIX'?22:2)*hour||at-day-start[0]>3*day||!start[1])continue
  const pct=(end[1]/start[1]-1)*100
  const signal=Math.max(-1,Math.min(1,pct/scale))
  inputs.push({key,pct,weight,scale,signal,at:end[0]})
  total+=weight;sum+=signal*weight
 }
 const score=inputs.length>=3&&inputs.some(i=>i.key==='NQ'||i.key==='ES')?Math.round(50+50*sum/total):null
 return {score,inputs,label:regime(score)}
}
export function snapshot(feed,opened,zone){
 const at=epoch(opened,zone)
 if(!Number.isFinite(at)||!feed||at>feed.at+hour||feed.at-at>32*day)return null
 // Only use bars with an end time at or before entry. Never use current headlines or forecasts.
 const {score,inputs}=sentiment(feed.quotes,at)
 if(score==null)return null
 const event=feed.events.find(e=>e.impact==='High'&&Math.abs(e.time-at)<=hour/2)
 return {score,at,opened,zone,regime:group(score),moves:Object.fromEntries(inputs.map(i=>[i.key,+i.pct.toFixed(3)])),event:event?.title||'',eventCoverage:!!event||feed.calendarDays?.includes(new Date(at).toISOString().slice(0,10))||false,calculated:feed.at}
}
export function compare(rows,score,filter='Similar'){
 const closed=rows.filter(t=>t.closed&&t.macro&&!feeMissing(t))
 const matched=closed.filter(t=>filter==='Event ±30m'?t.macro.event:filter==='All tagged'?true:t.macro.regime===(filter==='Similar'?group(score):filter))
 const s=stats(matched),risks=matched.map(rr).filter(Number.isFinite)
 const breakdown=key=>[...new Set(matched.map(t=>t[key]).filter(Boolean))].map(label=>({label,...stats(matched.filter(t=>t[key]===label))})).sort((a,b)=>b.n-a.n)
 const sessions=breakdown('session'),setups=breakdown('strategy'),mistakes=breakdown('mistake')
 return {s,closed,matched,sessions,setups,mistakes,r:risks.length?risks.reduce((a,b)=>a+b,0)/risks.length:null,rCount:risks.length}
}
export function outlook(q,now,key){
 const bars=q?.bars||[],last=prior(bars,now),base=prior(bars,now-day)
 if(!last||!base||last===base||now-last[0]>22*hour||now-day-base[0]>3*day)return null
 const recent=bars.filter(b=>b[0]<=now&&b[0]>now-day)
 if(recent.length<4)return null
 const high=Math.max(...recent.map(x=>x[2])),low=Math.min(...recent.map(x=>x[3]))
 const pct=(last[1]/base[1]-1)*100,position=(last[1]-low)/(high-low||1)
 const threshold=['BTC','ETH','WTI'].includes(key)?.6:.2
 const bias=pct>threshold&&position>=.6?'Bullish':pct< -threshold&&position<=.4?'Bearish':'Neutral'
 return {bias,pct,high,low,position,threshold}
}
