import Cocoa
import WebKit
import UniformTypeIdentifiers

let title = "The Edge Journal"
#if PILOT
let port = 47879
#else
let port = 47864
#endif
let origin = URL(string:"http://127.0.0.1:\(port)")!
let engine = Bundle.main.resourceURL!.appendingPathComponent("Journal")
let node = Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/node")

func inspect(_ arguments:[String]) -> [String] {
    let proc = Process(), output = Pipe()
    proc.executableURL = URL(fileURLWithPath:"/usr/sbin/lsof")
    proc.arguments = arguments
    proc.standardOutput = output
    proc.standardError = FileHandle.nullDevice
    do { try proc.run() } catch { return [] }
    let data = output.fileHandleForReading.readDataToEndOfFile()
    proc.waitUntilExit()
    return String(decoding:data, as:UTF8.self).split(separator:"\n").map(String.init)
}
func listeningPID() -> Int32? {
    let ids = inspect(["-nP","-t","-iTCP@127.0.0.1:\(port)","-sTCP:LISTEN"])
    return ids.count == 1 ? Int32(ids[0]) : nil
}
// Reuse the local desktop launcher only when its owner, executable and journal match.
func compatible(_ pid:Int32) -> Bool {
    let files = inspect(["-a","-u",String(getuid()),"-p",String(pid),"-d","cwd,txt","-Fn"])
    guard let index=files.firstIndex(of:"fcwd"), index+1<files.count else {return false}
    let path=URL(fileURLWithPath:String(files[index+1].dropFirst()))
    let runtime=path.deletingLastPathComponent().appendingPathComponent("Journal runtime/node")
    guard files.contains("n"+runtime.path) || files.contains("n"+node.path) else { return false }
    return ["server.mjs","public/app.js","public/index.html","subscriptions.mjs"].allSatisfy {
        guard let original=try? Data(contentsOf:engine.appendingPathComponent($0)),
              let existing=try? Data(contentsOf:path.appendingPathComponent($0)) else {return false}
        return original==existing
    }
}

@MainActor final class Journal: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler {
    // Only the initial document in this app process gets a launch greeting.
    var launchPending = true
    let launchScript = WKUserScript(source:"window.edgeMacLaunch = true;", injectionTime:.atDocumentStart, forMainFrameOnly:true)
    var window:NSWindow!
    var web:WKWebView!
    var child:Process?
    var input:Pipe?
    var ending=false
    var connecting=false
    var loadBox=NSStackView()
    var openDownloads:[ObjectIdentifier:WKDownload]=[:]
    var staged:[ObjectIdentifier:(URL,String)]=[:]
    var isReady=false
    var showingError=false
    var provider:Int32?
    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenus()
        let frame=NSScreen.main?.visibleFrame ?? NSRect(x:0,y:0,width:1280,height:800)
        let size=NSSize(width:min(1440,frame.width*0.93),height:min(990,frame.height*0.93))
        window=NSWindow(contentRect:NSRect(origin:.zero,size:size),styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView],backing:.buffered,defer:false)
        window.title=title
        window.titleVisibility = .visible
        window.minSize=NSSize(width:760,height:540)
        window.isReleasedWhenClosed=false
        window.isRestorable=false
        window.delegate=self
        window.center()
        window.setFrameAutosaveName("Journal Main")
        let root=NSView()
        window.contentView=root
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.preferences.javaScriptCanOpenWindowsAutomatically=false
        let host=config.userContentController
        host.add(self,name:"printJournal")
        host.addUserScript(launchScript)
        host.addUserScript(WKUserScript(source:"window.print = () => window.webkit.messageHandlers.printJournal.postMessage('print');",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        web=WKWebView(frame:.zero,configuration:config)
        web.navigationDelegate=self
        web.uiDelegate=self
        web.allowsMagnification=true
        web.translatesAutoresizingMaskIntoConstraints=false
        root.addSubview(web)
        let spinner=NSProgressIndicator()
        spinner.style = .spinning
        spinner.controlSize = .regular
        spinner.startAnimation(nil)
        let label=NSTextField(labelWithString:"Opening your journal…")
        label.font=NSFont.systemFont(ofSize:16,weight:.medium)
        loadBox.orientation = .vertical
        loadBox.spacing=14
        loadBox.addArrangedSubview(spinner)
        loadBox.addArrangedSubview(label)
        loadBox.translatesAutoresizingMaskIntoConstraints=false
        root.addSubview(loadBox)
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo:root.leadingAnchor),web.trailingAnchor.constraint(equalTo:root.trailingAnchor),
            web.topAnchor.constraint(equalTo:root.safeAreaLayoutGuide.topAnchor),web.bottomAnchor.constraint(equalTo:root.bottomAnchor),
            loadBox.centerXAnchor.constraint(equalTo:root.centerXAnchor),loadBox.centerYAnchor.constraint(equalTo:root.centerYAnchor)
        ])
        web.isHidden=true
        show()
        start()
    }
    var windowClosedAt: Date?
    func windowWillClose(_ notification:Notification) {
        windowClosedAt = Date()
        if isReady && !ending {
            web.evaluateJavaScript("window.dispatchEvent(new Event('edge-window-close')); void 0")
        }
    }
    func show(){
        if let closed = windowClosedAt {
            windowClosedAt = nil
            if isReady && !connecting {
                let elapsed = Int(Date().timeIntervalSince(closed)*1000)
                web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('edge-window-return',{detail:\(elapsed)})); void 0")
            }
        }
        if window.isMiniaturized {window.deminiaturize(nil)}
        window.makeKeyAndOrderFront(nil)
        NSApp.activate()
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows:Bool)->Bool {
        show()
        if child == nil && !connecting && isReady {
            Task { if let pid=provider, await Task.detached(operation:{listeningPID() != pid}).value { start() } }
        }
        return true
    }
    func applicationWillTerminate(_ notification:Notification) {
        ending=true
        try? input?.fileHandleForWriting.close()
        if let child,child.isRunning {child.terminate()}
        for (_,info) in staged { try? FileManager.default.removeItem(at:info.0) }
    }
    func start(){
        guard !connecting && !ending else{return}
        connecting=true
        isReady=false
        web.isHidden=true
        loadBox.isHidden=false
        Task { [self] in
            let prior=await Task.detached { () -> Int32? in
                guard let pid=listeningPID() else {return nil}
                return compatible(pid) ? pid : -1
            }.value
            if prior == -1 && child == nil {
                failed("Another service is using the journal’s local port. Close it and try again.")
                return
            }
            if prior == nil && child?.isRunning != true {
                let process=Process(), pipe=Pipe()
                process.executableURL=node
                process.currentDirectoryURL=engine
                process.arguments=["--disable-warning=ExperimentalWarning","boot.mjs"]
                var env=["HOME":NSHomeDirectory(),"PORT":String(port),"PATH":"/usr/bin:/bin:/usr/sbin:/sbin","TMPDIR":NSTemporaryDirectory()]
                #if PILOT
                guard let directory = ProcessInfo.processInfo.environment["PILOT_DIRECTORY"], !directory.isEmpty else {
                    NSApp.terminate(nil)
                    return
                }
                env["EDGE_DATA"]=directory
                #endif
                process.environment=env
                process.standardInput=pipe
                process.standardOutput=FileHandle.nullDevice
                process.standardError=FileHandle.nullDevice
                process.terminationHandler={ [weak self] finished in
                    Task { @MainActor in
                        guard let self, self.child===finished,!self.ending else{return}
                        self.child=nil
                        if self.isReady { self.failed("The local journal stopped. Reopen to reconnect. Unsaved edits will be lost.") }
                    }
                }
                do {try process.run();child=process;input=pipe}
                catch {failed("The built-in journal service could not start. \(error.localizedDescription)");return}
            }
            guard let expected=child?.processIdentifier ?? prior,expected>0 else{failed("The journal could not start.");return}
            for _ in 0..<90 {
                if ending{return}
                if await Task.detached(operation:{listeningPID()==expected}).value {
                    var request=URLRequest(url:origin.appendingPathComponent("api/health"))
                    request.timeoutInterval=1
                    if let (data,response)=try? await URLSession.shared.data(for:request), response.url==request.url,
                       (try? JSONDecoder().decode(String.self,from:data))=="edge-journal" {
                        provider=expected
                        web.load(URLRequest(url:origin,cachePolicy:.reloadIgnoringLocalCacheData))
                        return
                    }
                }
                try? await Task.sleep(nanoseconds:160_000_000)
            }
            failed("The journal did not start. Check available disk space and try again.")
        }
    }
    func failed(_ message:String){
        connecting=false
        guard !showingError && !ending else{return}
        showingError=true
        let alert=NSAlert()
        alert.messageText="Unable to open the journal"
        alert.informativeText=message
        alert.addButton(withTitle:"Retry")
        alert.addButton(withTitle:"Quit")
        alert.beginSheetModal(for:window){ [weak self] result in
            self?.showingError=false
            if result == .alertFirstButtonReturn {self?.start()} else {NSApp.terminate(nil)}
        }
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        connecting=false
        let host = webView.configuration.userContentController
        if launchPending {
            launchPending = false
            // WebKit exposes a live array. Copy the retained scripts before removal.
            let retained = host.userScripts.filter { $0.source != launchScript.source }
            host.removeAllUserScripts()
            for script in retained { host.addUserScript(script) }
        }
        isReady=true
        loadBox.isHidden=true
        web.isHidden=false
        window.makeFirstResponder(web)
        #if PILOT
        runPilot()
        #endif
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){
        if (error as NSError).code != NSURLErrorCancelled && !isReady {failed(error.localizedDescription)}
    }
    func webView(_ webView:WKWebView,didFail navigation:WKNavigation!,withError error:Error){
        if !isReady {failed(error.localizedDescription)}
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){start()}
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        guard let url=action.request.url else{decisionHandler(.cancel);return}
        if action.shouldPerformDownload && (url.absoluteString.hasPrefix("blob:"+origin.absoluteString+"/") || url.absoluteString.hasPrefix("data:image/png")) {
            decisionHandler(.download)
        } else if action.navigationType == .linkActivated && url.scheme == "https" && ["www.bls.gov","www.cnbc.com","www.marketwatch.com","www.federalreserve.gov","www.cmegroup.com","www.forexfactory.com","finance.yahoo.com"].contains(url.host ?? "") {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
        } else if url.scheme=="http" && url.host=="127.0.0.1" && url.port==port {
            decisionHandler(.allow)
        } else {decisionHandler(.cancel)}
    }
    func webView(_ webView:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload){
        openDownloads[ObjectIdentifier(download)]=download
        download.delegate=self
    }
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void){
        let filename=(suggestedFilename as NSString).lastPathComponent
        let destination=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        staged[ObjectIdentifier(download)]=(destination,filename)
        completionHandler(destination)
    }
    func downloadDidFinish(_ download:WKDownload){
        let key=ObjectIdentifier(download)
        openDownloads[key]=nil
        guard let (file,name)=staged.removeValue(forKey:key) else{return}
        #if PILOT
        try? FileManager.default.moveItem(at:file,to:URL(fileURLWithPath:ProcessInfo.processInfo.environment["PILOT_DIRECTORY"]!).appendingPathComponent(name))
        #else
        let panel=NSSavePanel()
        panel.nameFieldStringValue=name
        panel.canCreateDirectories=true
        panel.beginSheetModal(for:window){ response in
            defer{try? FileManager.default.removeItem(at:file)}
            guard response == .OK,let target=panel.url else{return}
            do {try Data(contentsOf:file,options:.mappedIfSafe).write(to:target,options:.atomic)}
            catch {NSApp.presentError(error)}
        }
        #endif
    }
    func download(_ download:WKDownload,didFailWithError error:Error,resumeData:Data?){
        let key=ObjectIdentifier(download)
        openDownloads[key]=nil
        if let (file,_)=staged.removeValue(forKey:key){try? FileManager.default.removeItem(at:file)}
        NSApp.presentError(error)
    }
    func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping([URL]?)->Void){
        let panel=NSOpenPanel()
        panel.allowsMultipleSelection=parameters.allowsMultipleSelection
        panel.canChooseDirectories=false
        panel.beginSheetModal(for:window){reply in completionHandler(reply == .OK ? panel.urls:nil)}
    }
    func webView(_ webView:WKWebView,runJavaScriptConfirmPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping(Bool)->Void){
        let popup=NSAlert()
        popup.messageText=title
        popup.informativeText=message
        popup.addButton(withTitle:"Continue")
        popup.addButton(withTitle:"Cancel")
        popup.buttons.last?.keyEquivalent="\u{1b}"
        popup.beginSheetModal(for:window){completionHandler($0 == .alertFirstButtonReturn)}
    }
    func webView(_ webView:WKWebView,runJavaScriptAlertPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping()->Void){
        let popup=NSAlert()
        popup.messageText=title
        popup.informativeText=message
        popup.beginSheetModal(for:window){_ in completionHandler()}
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){
        if message.frameInfo.isMainFrame && message.name=="printJournal" {printPage()}
    }
    @objc func printPage(){
        let info=NSPrintInfo.shared.copy() as! NSPrintInfo
        info.horizontalPagination = .fit
        let op=web.printOperation(with:info)
        op.runModal(for:window,delegate:nil,didRun:nil,contextInfo:nil)
    }
    @objc func createTrade(){invoke(".toolbar .primary")}
    @objc func importTrades(){invoke(".toolbar button[aria-label=\"Import CSV\"]")}
    func invoke(_ selector:String){
        if windowClosedAt != nil { windowClosedAt = Date() }
        show()
        web.evaluateJavaScript("if(!document.querySelector('dialog[open]')) document.querySelector('\(selector)')?.click(); void 0")
    }
    @objc func openWindow(){show()}
    @objc func zoomIn(){web.pageZoom=min(1.8,web.pageZoom+0.1)}
    @objc func zoomOut(){web.pageZoom=max(0.7,web.pageZoom-0.1)}
    @objc func actualSize(){web.pageZoom=1}
    func installMenus(){
        let bar=NSMenu()
        func menu(_ name:String)->NSMenu {
            let item=NSMenuItem()
            bar.addItem(item)
            let sub=NSMenu(title:name)
            item.submenu=sub
            return sub
        }
        func add(_ m:NSMenu,_ name:String,_ key:String,_ sel:Selector,_ target:AnyObject?=nil,_ shift:Bool=false) {
            let item=m.addItem(withTitle:name,action:sel,keyEquivalent:key)
            item.target=target
            if shift {item.keyEquivalentModifierMask=[.command,.shift]}
        }
        let main=menu(title)
        add(main,"About "+title,"",#selector(NSApplication.orderFrontStandardAboutPanel(_:)))
        main.addItem(.separator())
        add(main,"Hide "+title,"h",#selector(NSApplication.hide(_:)))
        add(main,"Hide Others","",#selector(NSApplication.hideOtherApplications(_:)))
        add(main,"Show All","",#selector(NSApplication.unhideAllApplications(_:)))
        main.addItem(.separator())
        add(main,"Quit "+title,"q",#selector(NSApplication.terminate(_:)))
        let file=menu("File")
        add(file,"New Trade","n",#selector(createTrade),self)
        add(file,"Import Trades…","i",#selector(importTrades),self,true)
        file.addItem(.separator())
        add(file,"Print…","p",#selector(printPage),self)
        add(file,"Close Window","w",#selector(NSWindow.performClose(_:)))
        let edit=menu("Edit")
        for (name,key,action) in [("Undo","z","undo:"),("Redo","z","redo:"),("Cut","x","cut:"),("Copy","c","copy:"),("Paste","v","paste:"),("Select All","a","selectAll:")] {
            add(edit,name,key,Selector(action),nil,name=="Redo")
        }
        let view=menu("View")
        add(view,"Zoom In","+",#selector(zoomIn),self)
        add(view,"Zoom Out","-",#selector(zoomOut),self)
        add(view,"Actual Size","0",#selector(actualSize),self)
        let windows=menu("Window")
        add(windows,"Journal","1",#selector(openWindow),self)
        add(windows,"Minimize","m",#selector(NSWindow.performMiniaturize(_:)))
        add(windows,"Zoom","",#selector(NSWindow.performZoom(_:)))
        NSApp.windowsMenu=windows
        NSApp.mainMenu=bar
    }
}

MainActor.assumeIsolated {
let app=NSApplication.shared
let journal=Journal()
app.setActivationPolicy(.regular)
app.delegate=journal
withExtendedLifetime(journal) {app.run()}
}
