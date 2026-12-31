' Lance le logiciel Compagnon Tarkov (sans console). S'il tourne deja, sa fenetre revient devant.
' Avec --depuis-jeu (lance par surveiller.vbs) : la fenetre s'ouvre sans prendre la main au jeu.
Set sh = CreateObject("WScript.Shell")
d = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = d
arg = ""
If WScript.Arguments.Count > 0 Then arg = " " & WScript.Arguments(0)
sh.Run """" & d & "\node_modules\electron\dist\electron.exe"" ." & arg, 1, False
