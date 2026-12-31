' Attend que Tarkov demarre, puis lance le logiciel Compagnon Tarkov (sur le 2e ecran, sans prendre la main au jeu).
' Demarre avec Windows (raccourci pose par app\installer.ps1). Il ne lit rien du jeu : il demande seulement
' a Windows de le prevenir quand un programme EscapeFromTarkov.exe demarre. Presque aucune memoire, aucun calcul en attente.
Option Explicit
Dim sh, d, wmi, evenements
Set sh = CreateObject("WScript.Shell")
d = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
Set wmi = GetObject("winmgmts:\\.\root\cimv2")

' Un seul surveillant a la fois (un double-clic de trop ne doit pas en lancer deux).
If wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='wscript.exe' AND CommandLine LIKE '%surveiller-tarkov.vbs%'").Count > 1 Then WScript.Quit

Sub Lancer()
  sh.Run "wscript """ & d & "\lancer.vbs"" --depuis-jeu", 0, False
End Sub

' Le jeu tourne deja (session Windows ouverte en pleine partie) : on lance tout de suite.
If wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='EscapeFromTarkov.exe'").Count > 0 Then Lancer

Set evenements = wmi.ExecNotificationQuery("SELECT * FROM __InstanceCreationEvent WITHIN 5 WHERE TargetInstance ISA 'Win32_Process' AND TargetInstance.Name='EscapeFromTarkov.exe'")
Do
  evenements.NextEvent
  Lancer
Loop
