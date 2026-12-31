import Cocoa
import WebKit

extension Journal {
    func runPilot(){
        Task {
            @MainActor func js(_ code:String) async throws -> Any?{
                return try await withCheckedThrowingContinuation { cont in
web.callAsyncJavaScript("""
                    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
                    async function wait(fn,label){
                      for(let i=0;i<85;i++){const val=fn();if(val)return val; await sleep(50)}
                      throw Error("missing "+label+" "+document.body.innerText.slice(-340)+" "+JSON.stringify(Array.from(document.querySelectorAll("input")).map(n=>[n.name,n.value.length,n.validationMessage])))
                    }
                    function button(label){return [...document.querySelectorAll("button")].find(el=>el.textContent.trim()===label)}
                    async function click(label){(await wait(()=>button(label),label)).click();await sleep(120)}
                    function fill(el,value){
                      if(!el)throw Error('field missing')
                      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,value)
                      el.dispatchEvent(new Event('input',{bubbles:true}))
                    }
                    \(code)
                """,arguments:[:],in:nil,in:.page) { outcome in cont.resume(with:outcome) }
}
            }
            let PILOTKNOWN = ProcessInfo.processInfo.environment["AGAIN"]=="1" ? "true":"false"
            do {
                let outcome=try await js("""
                  await wait(()=>document.querySelector('.toolbar')||button('Create an account'),'startup')
                  if (document.querySelector('.toolbar')) return 'session retained'
                  if ((await fetch('/api/state',{headers:{'X-Edge':'journal'}})).status!==200) throw Error("state")
                  if(localStorage.qaTest && \(PILOTKNOWN)){
                     fill(document.querySelector('[name=username]'),localStorage.qaTest)
                     fill(document.querySelector('[name=password]'),'Disposable account test 123')
                     document.querySelector('form button.primary').click()
                  } else {
                     await click('Create an account')
                     const user="example"+String(Date.now()).slice(-6)
                     localStorage.qaTest=user
                     fill(document.querySelector('[name=username]'),user)
                     fill(document.querySelector('[name=email]'),user+'@example.test')
                     fill(document.querySelector('[name=password]'),'Disposable account test 123')
                     document.querySelector('form button.primary').click()
                     await click('Done')
                  }
                  await wait(()=>document.querySelector('.toolbar'),'dashboard')
                  return 'signed in'
                """)
                print(outcome ?? "missing")
                let hello=try await js("""
                    const greeting=await wait(()=>document.querySelector('dialog.arrival[open]'),'personalized greeting')
                    await wait(()=>greeting.querySelector('img').naturalWidth>0,'logo')
                    if(!greeting.innerText.includes("Good ") || !greeting.innerText.includes('Example')) throw Error('name')
                    if(!matchMedia("(prefers-reduced-motion: reduce)").matches && getComputedStyle(greeting).animationName!=="arrival-exit")throw Error("fade missing")
                    const theme=document.documentElement.dataset.theme
                    if(getComputedStyle(greeting.querySelector('bdi')).color!==(theme==='dark'?'rgb(255, 137, 163)':'rgb(138, 12, 48)')) throw Error("accent mismatch")
                    greeting.querySelector("button").click()
                    await wait(()=>!document.querySelector('dialog[open]'),'dismissed')
                    return "Greeting confirmed in "+theme+" theme"
                """)
                print(hello ?? "no greeting")
                _=try await js("""
                  if(document.documentElement.dataset.theme!=="dark"){
                    document.querySelector('[aria-label="Switch to dark theme"]').click()
                    await wait(()=>document.documentElement.dataset.theme==="dark",'dark')
                  }
                """)
                let prior=try await js("return (await (await fetch('/api/state',{headers:{'X-Edge':'journal'}})).json()).trades.length") as? Int
                if prior == 0 {
                    createTrade()
                    _=try await js("""
                    await wait(()=>button('Save trade'),'trade form')
                    for (const [label,v] of Object.entries({'Symbol':'QAONE','Entry price':'101','Exit price':'100','Quantity (units)':'5','Total fees':'1'})){
                      const l=[...document.querySelectorAll('dialog label')].find(el=>el.textContent.trim()===label)
                      fill(l.querySelector('input'),v)
                    }
                    await click('Save trade')
                    await wait(()=> !document.querySelector("dialog[open]"),"trade save")
                    """)
                }
                let status=try await js("""
                   await click('Dashboard')
                   if (document.querySelectorAll('.railnav button').length !== 14 || button('Settings') || button('Replay & test')) throw Error('Unexpected navigation')
                   await click('Daily')
                   const bar = await wait(()=>document.querySelector('.chart .curve rect'),'daily performance bar')
                   if(getComputedStyle(bar).fill !== 'rgb(255, 130, 149)') throw Error('Daily loss must be red')
                   await click('Cumulative')
                   await wait(()=>document.querySelector('.chart .curve polyline'),'cumulative curve')
                   await click('Trade log')
                   await wait(()=>document.body.innerText.includes('QAONE'),'saved trade')
                   await click('Export')
                   const s=await (await fetch('/api/state',{headers:{'X-Edge':'journal'}})).json()
                   if(s.trades.length!==1)throw Error("count")
                   await click('Achievements')
                   await wait(()=>document.querySelectorAll('.medalpanel').length===8,'medals')
                   return s.ready?'AI ready':'AI offline'
                """)
                print("native window trade check",prior ?? -1,status ?? "missing")
                let accountCheck=try await js("""
                   const find=selector=>document.querySelector(selector)
                   find('.profile-link').click()
                   await wait(()=>find('.photo-editor'),'profile')
                   if(find('.remove-journal')) throw Error('last journal exposed')
                   if(\(PILOTKNOWN)){
                     await wait(()=>find('.profile-link img')?.naturalWidth===192,'saved photo')
                     return 'Saved profile and single journal retained'
                   }
                   const surface=document.createElement('canvas')
                   surface.width=96; surface.height=144
                   surface.getContext('2d').fillRect(0,0,96,144)
                   const data=new DataTransfer()
                   const blob=await new Promise(done=>surface.toBlob(done))
                   data.items.add(new File([blob],'photo.png',{type:'image/png'}))
                   const picker=find('.photo-editor input[type=file]')
                   picker.files=data.files
                   picker.dispatchEvent(new Event('change',{bubbles:true}))
                   await click('Save photo')
                   await wait(()=>find('.profile-link img')?.naturalWidth===192,'avatar')
                   await click('New journal')
                   fill(find('dialog [name=name]'),'My Funded')
                   const kind=find('dialog select[name=kind]')
                   kind.value='Funded'
                   kind.dispatchEvent(new Event('change',{bubbles:true}))
                   await click('Create journal')
                   await wait(()=>find('.switcher').innerText.includes('My Funded'),'new funded journal')
                   find('.switcher').click()
                   const main=await wait(()=>[...document.querySelectorAll('dialog .accountrow')].find(el=>el.innerText.includes('Personal')),'personal')
                   main.click()
                   await wait(()=>find('.switcher').innerText.includes('Personal'),'main selected')
                   find('.profile-link').click()
                   const trash=await wait(()=>find('[aria-label="Delete journal My Funded"]'),'funded delete')
                   trash.click()
                   const confirm=await wait(()=>find('input[aria-label="Confirm journal name"]'),'confirmation')
                   if(!find('.confirm-remove').disabled) throw Error('missing confirmation')
                   fill(confirm,'My Funded')
                   await wait(()=>!find('.confirm-remove').disabled,'correct name')
                   await click('Delete journal')
                   await wait(()=>!find('dialog[open]')&&!find('.remove-journal'),'only main left')
                   if(!find('.switcher').innerText.includes('Personal')) throw Error('selection')
                   await click('Trade log')
                   await wait(()=>document.body.innerText.includes('QAONE'),'personal trade intact')
                   return 'Avatar, inactive funded journal deletion and last journal protection passed'
                """)
                print(accountCheck ?? "missing")
                let macroResult=try await js("""
                   await click('Macro Dashboard')
                   for(let i=0;i<300&&!document.querySelector('.mxQuote');i++)await sleep(100)
                   if(document.querySelectorAll('.mxQuote').length<4)throw Error('market cards')
                   await click('7D')
                   document.querySelector('.mxMeter').click()
                   await wait(()=>document.querySelector('dialog .mxBars'),'sentiment')
                   document.querySelector('dialog [aria-label=Close]').click()
                   await click('Dashboard')
                   return 'Macro dashboard, range and sentiment passed'
                """)
                print(macroResult ?? "missing")
                try await Task.sleep(nanoseconds:1_000_000_000)
                window.close()
                _=applicationShouldHandleReopen(NSApp,hasVisibleWindows:false)
                print("Reopened",window.isVisible)
                try await Task.sleep(nanoseconds:300_000_000)
                _=try await js("if(document.querySelector('.arrival')) throw Error('unexpected quick return')")
                if ProcessInfo.processInfo.environment["AGAIN"] != "1" {
                    window.close()
                    try await Task.sleep(nanoseconds:31_000_000_000)
                    _=applicationShouldHandleReopen(NSApp,hasVisibleWindows:false)
                    _=try await js("""
                       const greet=await wait(()=>document.querySelector('dialog.arrival[open]'),'return after close')
                       if(getComputedStyle(greet).backgroundColor!=="rgb(18, 18, 21)") throw Error("dark mode missing")
                       await wait(()=>!document.querySelector('dialog.arrival[open]'),'auto-dismiss')
                    """)
                    print("Native 31 second close and reopen passed")
                }
                importTrades()
                let panel=try await js("await wait(()=>button('Download template'),'import pane');return 'import ready'")
                print(panel ?? "missing")
                try await Task.sleep(nanoseconds:500_000_000)
                print("PILOT PASS")
                // Exercise the same menu shortcut as quitting from the keyboard.
                if let quit = NSEvent.keyEvent(with:.keyDown,location:.zero,modifierFlags:.command,timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:window.windowNumber,context:nil,characters:"q",charactersIgnoringModifiers:"q",isARepeat:false,keyCode:12),
                   NSApp.mainMenu?.performKeyEquivalent(with:quit) == true { return }
                print("PILOT FAILED: Command-Q menu binding")
            } catch { print("PILOT FAILED",error as NSError,(error as NSError).userInfo) }
            NSApp.terminate(nil)
        }
    }
}
