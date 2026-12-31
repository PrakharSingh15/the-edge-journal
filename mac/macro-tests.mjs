import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {hour,day,epoch,windowFor,move,snapshot,sentiment,compare,validPrefs,baseline,group,outlook} from './src/macro-core.mjs'
import {pull,laborCalendar,calendar,meetings,stories,service} from './src/macro-feed.mjs'
import {gzipSync} from 'node:zlib'
const time=Date.parse('2026-12-30T03:30Z')
const series=[[-26,100],[-24,100],[-12,100],[-2,100],[-1,102],[-.5,102],[0,103],[1,10]].map(([h,v])=>[time+h*hour,v,v+1,v-1])
const quotes=Object.fromEntries(['NQ','ES','BTC'].map(k=>[k,{bars:series}]))
const feed={at:time,checked:time,quotes,events:[{title:'Jobs',impact:'High',time:time+hour/2}],news:[]}
test('Overnight boundaries follow journal time, current window, and DST',()=>{
 assert.deepEqual(windowFor(time+hour,'Asia/Kolkata','Overnight'),[time-12*hour,time])
 assert.deepEqual(windowFor(time-4*hour,'Asia/Kolkata','Overnight'),[time-12*hour,time-4*hour])
 assert.equal(epoch('2026-07-02T14:00','America/New_York'),Date.parse('2026-07-02T18:00Z'))
 assert.equal(epoch('2026-12-02T14:00','America/New_York'),Date.parse('2026-12-02T19:00Z'))
 assert.equal(validPrefs({...baseline,start:9}),false)
 assert.equal(validPrefs({...baseline,keys:['bad']}),false)
})
test('Frozen entry ignores future bars, stale markets and incomplete inputs',()=>{
 const s=snapshot(feed,'2026-12-30T09:00','Asia/Kolkata')
 assert.equal(s.score,100);assert.equal(s.moves.BTC,3);assert.equal(s.event,'Jobs')
 assert.equal(sentiment({BTC:quotes.BTC},time).score,null)
 assert.equal(sentiment(quotes,time+day).score,null)
 assert.equal(snapshot(feed,'2025-01-01T10:00','UTC'),null)
 assert.equal(move(quotes.NQ,[time-12*hour,time]).high,104)
 assert.equal(move(quotes.NQ,[time-10*hour,time-9*hour]),null)
 assert.equal(outlook(quotes.BTC,time,'BTC').bias,'Bullish')
 assert.equal(group(40),'Risk-off');assert.equal(group(60),'Risk-on')
})
test('Personal groups exclude open trades, unmatched trades and unknown fees',()=>{
 const trade={opened:'2026-12-30T09:00',closed:'2026-12-30T10:00',size:1,entry:100,exit:105,side:'Long',fees:1,macro:{regime:'Risk-on',event:'Jobs'}}
 const data=[trade,{...trade,closed:null},{...trade,feestatus:'unknown'},{...trade,macro:null},{...trade,macro:{regime:'Risk-off'}}]
 assert.equal(compare(data,90).s.n,1)
 assert.equal(compare(data,90,'Event ±30m').s.n,1)
 assert.equal(compare(data,90,'All tagged').s.n,2)
})
test('Fed calendar, provider estimates and news host validation',()=>{
 const bls=laborCalendar('BEGIN:VEVENT\nDTSTART;TZID=US-Eastern:20270113T083000\nSUMMARY:Consumer Price Index\nEND:VEVENT')
 assert.equal(bls[0].time,Date.parse('2027-01-13T13:30Z'))
 const html='>2027 FOMC Meetings<'+['January','October'].map(m=>'<div class="fomc-meeting__month"><strong>'+m+'</strong></div><div class="fomc-meeting__date">26-27</div>').join('')
 assert.equal(meetings(html).length,2)
 assert.equal(meetings(html)[0].time,Date.parse('2027-01-27T19:00Z'))
 assert.equal(calendar([{title:'US CPI',country:'USD',date:'2026-12-30T08:30:00-05:00',impact:'High',forecast:'3%'}])[0].forecast,'3%')
 const xml='<item><title>Markets rally</title><pubDate>2024-02-01</pubDate><link>https://www.cnbc.com.evil.test/news</link></item>'
 assert.equal(stories(xml,'CNBC','www.cnbc.com').length,0)
})
test('Cached data stays available, entry snapshots belong to their journal, edits and deletes invalidate them',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(`PRAGMA foreign_keys=ON;CREATE TABLE books(id TEXT PRIMARY KEY,settings TEXT);
 CREATE TABLE trades(id TEXT PRIMARY KEY,book TEXT,body TEXT);
 INSERT INTO books VALUES ('a','{"zone":"Asia/Kolkata"}'),('b','{"zone":"UTC"}');
 INSERT INTO trades VALUES ('t','a','{"opened":"2026-12-30T09:00"}');`)
 service(db,false)
 db.prepare('INSERT INTO macro_feed VALUES(1,?)').run(gzipSync(JSON.stringify(feed)))
 const m=service(db,false)
 assert.equal(m.dashboard('a').entries.t.score,100)
 assert.deepEqual(m.dashboard('b').entries,{})
 db.exec(`UPDATE trades SET body='{"opened":"2024-12-30T09:00"}'`)
 m.capture('a')
 assert.deepEqual(m.dashboard('a').entries,{})
 db.exec(`UPDATE trades SET body='{"opened":"2026-12-30T09:00"}'`)
 m.capture('a');db.exec('DELETE FROM trades')
 assert.equal(db.prepare('SELECT count(*) n FROM macro_entries').get().n,0)
 await assert.rejects(service(db,true).refresh(true),/disabled/)
 db.close()
})

test('Offline refresh keeps the prior quote timestamps and identifies missing providers',async()=>{
 const result=await pull(feed,async()=>{throw Error('offline')})
 assert.equal(result.at,time)
 assert.equal(result.quotes.NQ.bars.at(-1)[0],time+hour)
 assert.ok(result.failed.includes('NQ')&&result.failed.includes('Fed')&&result.failed.includes('BLS'))
})
