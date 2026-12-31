import Foundation
let home=FileManager.default.homeDirectoryForCurrentUser
let app=home.appendingPathComponent("Applications/The Edge Journal.app",isDirectory:true)
let shortcut=home.appendingPathComponent("Desktop/The Edge Journal")
if !FileManager.default.fileExists(atPath:shortcut.path){
    let data=try app.bookmarkData(options:.suitableForBookmarkFile,includingResourceValuesForKeys:nil,relativeTo:nil)
    try URL.writeBookmarkData(data,to:shortcut)
}
let resolved=try URL(resolvingAliasFileAt:shortcut,options:[.withoutUI,.withoutMounting])
guard resolved.path == app.path else {exit(1)}
print("Alias points to",resolved.path)
