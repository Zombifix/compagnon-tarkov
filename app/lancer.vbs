' Lance le logiciel Compagnon Tarkov (sans console). S'il tourne deja, sa fenetre revient devant.
' Avec --depuis-jeu (lance par surveiller.vbs) : la fenetre s'ouvre sans prendre la main au jeu.
Set sh = CreateObject("WScript.Shell")
Set f = CreateObject("Scripting.FileSystemObject")
d = f.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = d
arg = ""
If WScript.Arguments.Count > 0 Then arg = " " & WScript.Arguments(0)
exe = """" & d & "\node_modules\electron\dist\electron.exe"" ."
' La version en zip : l'app est dans resources\app, le logiciel deux dossiers plus haut.
If Not f.FolderExists(d & "\node_modules") Then exe = """" & f.GetParentFolderName(f.GetParentFolderName(d)) & "\Compagnon Tarkov.exe"""
sh.Run exe & arg, 1, False
