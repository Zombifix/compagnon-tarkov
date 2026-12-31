// Lit le texte d'une capture que tu colles, avec le lecteur déjà présent dans Windows. Rien ne sort du PC, et l'image est effacée aussitôt lue.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto"; import { execFile } from "node:child_process";
const SCRIPT = `$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime];[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime];[void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime];[void][Windows.Globalization.Language,Windows.Globalization,ContentType=WindowsRuntime]
$m=[System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'}|select -First 1
function W($o,$t){$k=$m.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait();$k.Result}
$s=W ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:COMPAGNON_IMAGE)) ([Windows.Storage.StorageFile]);$r=W ($s.OpenAsync('Read')) ([Windows.Storage.Streams.IRandomAccessStream])
$d=W ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($r)) ([Windows.Graphics.Imaging.BitmapDecoder]);$b=W ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$e=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US'));if(!$e){$e=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()};if(!$e){throw 'aucun lecteur de texte dans Windows'}
$x=W ($e.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult]);$l=@($x.Lines|%{$w=@($_.Words);$a=$w[0].BoundingRect;$z=$w[-1].BoundingRect;@{t=$_.Text;x=[int]$a.X;y=[int]$a.Y;w=[int]($z.X+$z.Width-$a.X);h=[int]$a.Height;m=@($w|%{$q=$_.BoundingRect;,@($_.Text,[int]$q.X,[int]$q.Y,[int]$q.Width,[int]$q.Height)})}});$r.Dispose();ConvertTo-Json -Compress -Depth 5 -InputObject $l`;
export async function lireTexte(image) {
  if (process.platform !== "win32") throw new Error("la lecture de texte demande Windows"); const f = path.join(os.tmpdir(), `compagnon-${crypto.randomUUID()}.png`); await fs.promises.writeFile(f, image);
  try { return JSON.parse(await new Promise((ok, non) => execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(SCRIPT, "utf16le").toString("base64")], { env: { ...process.env, COMPAGNON_IMAGE: f }, timeout: 20e3, windowsHide: true, maxBuffer: 4e6 }, (e, out, err) => e ? non(new Error(err.replace(/<[^>]+>/g, " ").trim().slice(0, 160) || e.message)) : ok(out.trim() || "[]")))); }
  finally { fs.promises.unlink(f).catch(() => {}); }
}
