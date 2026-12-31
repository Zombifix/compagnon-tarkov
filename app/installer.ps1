# Pose le raccourci « Compagnon Tarkov » sur le Bureau. Avec -AvecLeJeu : l'ouvre aussi tout seul quand Tarkov demarre.
param([switch]$AvecLeJeu)
$s = New-Object -ComObject WScript.Shell
function Poser($lien, $script, $texte) {
  $l = $s.CreateShortcut($lien); $l.TargetPath = "$env:WINDIR\System32\wscript.exe"; $l.Arguments = "`"$PSScriptRoot\$script`""
  $l.WorkingDirectory = $PSScriptRoot; $l.IconLocation = "$PSScriptRoot\icone\tarkov.ico,0"; $l.Description = $texte; $l.Save(); "Pose : $lien"
}
Poser "$([Environment]::GetFolderPath('Desktop'))\Compagnon Tarkov.lnk" "lancer.vbs" "Lance le compagnon Tarkov"
if ($AvecLeJeu) { Poser "$([Environment]::GetFolderPath('Startup'))\Tarkov avec le jeu.lnk" "surveiller-tarkov.vbs" "Lance le compagnon quand Tarkov demarre" }
