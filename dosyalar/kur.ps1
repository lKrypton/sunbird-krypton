# Discord+ kurulumu ve kaldirma. Kur.bat ve Kaldir.bat bunu calistirir.
param([switch]$Kaldir, [switch]$Acma)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$ad = 'Discord+'
$surum = '1.1.0'
$yerel = $env:LOCALAPPDATA
$kok = "$yerel\SunbirdKrypton"
$dll = "$kok\phoenix.dll"
$acici = "$kok\sunbird.exe"
# Sunbird'un kendi resmi acicisi, degistirilmemis
$aciciAdres = 'https://github.com/sunbird-tools/sunbird/releases/download/v0.8.2/sunbird-windows-x86_64.exe'
$aciciOzet = '60BB5113C96D23856B78A20F4D2B1C598A847FECD28E880FD7CFCE0495D24FE4'
$eklentiler = Join-Path (Split-Path $PSScriptRoot) 'eklentiler'
$menu = [Environment]::GetFolderPath('Programs')
$masa = [Environment]::GetFolderPath('Desktop')
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$onay = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
$listeKaydi = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\SunbirdKrypton"
$utf8 = New-Object Text.UTF8Encoding $false

function Write-Step($yazi) { Write-Host "  $yazi" }
function Stop-Setup($yazi) { Write-Host "`n  $yazi`n" -ForegroundColor Yellow; exit 1 }

# Yeni Discord'un (Phoenix) kurulu oldugu klasorler ve Sunbird'un ayar klasoru
function Get-DiscordHome {
  foreach ($d in 'Discord', 'DiscordPTB', 'DiscordCanary', 'DiscordDevelopment') {
    if ((Test-Path "$yerel\$d\Update.exe") -and (Test-Path "$yerel\$d\phoenix-*\discord_media.exe")) {
      # Discord 2.0.101652'den beri verisi $d-PhoenixData'da, eski phoenix klasorunu siliyor
      $ev = if (Test-Path "$yerel\$d-PhoenixData") { "$yerel\$d-PhoenixData\sunbird" } else { "$yerel\$d\phoenix\sunbird" }
      [pscustomobject]@{ Kok = "$yerel\$d"; Ev = $ev }
    }
  }
  if (Test-Path "$yerel\DiscordPhoenix\app\discord_media.exe") {
    [pscustomobject]@{ Kok = "$yerel\DiscordPhoenix\app"; Ev = "$yerel\DiscordPhoenix\sunbird" }
  }
}

function Get-Running {
  Get-Process Discord, DiscordPTB, DiscordCanary, DiscordDevelopment -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -like "$yerel\Discord*\phoenix-*" -or $_.Path -like "$yerel\DiscordPhoenix\*" }
}

# Once pencereyi normal kapatir: zorla kapaninca sonraki acilista pencere yarim ciziliyor
function Close-Discord {
  $acik = @(Get-Running)
  if (-not $acik) { return }
  Write-Host "`n  Discord kapanacak. Sesteysen bağlantın kopar." -ForegroundColor Yellow
  [void](Read-Host '  Hazırsan Enter''a bas')
  Add-Type 'using System; using System.Runtime.InteropServices; public class Pencere { [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); }'
  foreach ($d in $acik | Where-Object { $_.MainWindowHandle -ne 0 }) {
    if ([Pencere]::IsIconic($d.MainWindowHandle)) { [void][Pencere]::ShowWindow($d.MainWindowHandle, 9); Start-Sleep 1 }
    [void]$d.CloseMainWindow(); Start-Sleep 2
  }
  Get-Running | ForEach-Object { $_.Kill(); [void]$_.WaitForExit(8000) }
}

function New-Link($yol, $simge) {
  $l = (New-Object -ComObject WScript.Shell).CreateShortcut($yol)
  $l.TargetPath = $acici; $l.Arguments = "`"$dll`""; $l.WorkingDirectory = $kok
  if ($simge) { $l.IconLocation = $simge }
  $l.Save()
}

# Resmi Sunbird'u acan kisayollar Discord'u bizim eklentiler olmadan acar: bizimkine cevir, kaldirinca geri al
function Update-SunbirdLinks([switch]$Geri) {
  $resmi = "$yerel\Sunbird\sunbird.exe"
  $sh = New-Object -ComObject WScript.Shell
  foreach ($f in Get-ChildItem $menu, $masa -Filter *.lnk -ErrorAction SilentlyContinue) {
    $l = $sh.CreateShortcut($f.FullName)
    if ($Geri) {
      if ($l.TargetPath -ne $acici -or $f.BaseName -eq $ad) { continue }
      if (Test-Path $resmi) { $l.TargetPath = $resmi; $l.Arguments = ''; $l.WorkingDirectory = "$yerel\Sunbird"; $l.Save() }
      else { Remove-Item $f.FullName }
    } elseif ($l.TargetPath -eq $resmi -and $l.Arguments -notmatch '--no-runtime') {
      $l.TargetPath = $acici; $l.Arguments = "`"$dll`""; $l.WorkingDirectory = $kok; $l.Save()
    }
  }
}

# Discord'un kendi "bilgisayarla basla" ayari acik mi
function Test-DiscordStartup {
  if (-not (Get-ItemProperty $run -Name Discord -ErrorAction SilentlyContinue)) { return $false }
  $deger = (Get-ItemProperty $onay -Name Discord -ErrorAction SilentlyContinue).Discord
  return (-not $deger) -or ($deger[0] % 2 -eq 0)
}
function Set-DiscordStartup([byte]$durum) {
  if (-not (Test-Path $onay)) { [void](New-Item $onay -Force) }
  Set-ItemProperty $onay -Name Discord -Type Binary -Value ([byte[]](@($durum) + @(0) * 11))
}

function Remove-All {
  Close-Discord
  $resmi = Test-Path "$yerel\Sunbird\phoenix.dll"
  if (Test-Path "$kok\discord-acilis.txt") { Set-DiscordStartup 2 }
  $giris = (Get-ItemProperty $run -Name Sunbird -ErrorAction SilentlyContinue).Sunbird
  if ($giris -like '*SunbirdKrypton*') { Remove-ItemProperty $run -Name Sunbird }
  $evler = @(Get-DiscordHome)
  $link = 'HKCU:\Software\Classes\discord\shell\open\command'
  if ((Get-ItemProperty $link -ErrorAction SilentlyContinue).'(default)' -like '*SunbirdKrypton*' -and $evler) {
    $exe = Get-ChildItem "$($evler[0].Kok)\Discord*.exe" | Select-Object -First 1
    Set-ItemProperty $link -Name '(default)' -Value "`"$($exe.FullName)`" --url -- `"%1`""
  }
  foreach ($e in $evler) {
    if ($resmi) {
      # Resmi Sunbird kalsin, sadece bizim eklentiler gitsin
      if (Test-Path "$kok\eklentiler.txt") {
        Get-Content "$kok\eklentiler.txt" | ForEach-Object { Remove-Item "$($e.Ev)\plugins\$_" -ErrorAction SilentlyContinue }
      }
    } elseif (Test-Path $e.Ev) { Remove-Item $e.Ev -Recurse -Force }
  }
  if (-not $resmi) { Remove-Item "$yerel\Sunbird" -Recurse -Force -ErrorAction SilentlyContinue }
  Remove-Item "$menu\$ad.lnk", "$masa\$ad.lnk" -ErrorAction SilentlyContinue
  Update-SunbirdLinks -Geri
  Remove-Item $listeKaydi -Recurse -ErrorAction SilentlyContinue
  Remove-Item $kok -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "`n  $ad $surum" -ForegroundColor Green
if ($Kaldir) {
  Remove-All
  Write-Host "`n  Kaldırıldı. Discord'u kendi simgesinden açabilirsin.`n" -ForegroundColor Green
  exit
}

# --- Kurulum ---
if (-not [Environment]::Is64BitOperatingSystem -or $env:PROCESSOR_ARCHITECTURE -eq 'ARM64') {
  Stop-Setup 'Bu sürüm sadece 64 bit (Intel/AMD) Windows için.'
}
if (-not (Test-Path "$PSScriptRoot\phoenix.dll")) {
  Stop-Setup 'Dosyalar eksik. Zip''i bir klasöre çıkartıp Kur.bat''ı oradan çalıştır.'
}
$sac = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction SilentlyContinue).VerifiedAndReputablePolicyState
if ($sac -eq 1) {
  Stop-Setup 'Bilgisayarında Windows''un "Akıllı Uygulama Denetimi" açık. Bu, imzasız her programı engeller, o yüzden kurulum yapmadım.'
}

$evler = @(Get-DiscordHome)
if (-not $evler) {
  Write-Host "`n  Sende Discord'un yeni sürümü yok. Birazdan açılan pencereden onu kurabilirsin." -ForegroundColor Yellow
  $evler = @([pscustomobject]@{ Kok = "$yerel\DiscordPhoenix\app"; Ev = "$yerel\DiscordPhoenix\sunbird" })
}
Close-Discord
[void](New-Item $kok -ItemType Directory -Force)

if (-not (Test-Path $acici) -or (Get-FileHash $acici).Hash -ne $aciciOzet) {
  Write-Step 'Açıcı indiriliyor...'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $gecici = "$kok\indirilen.tmp"
  try {
    Invoke-WebRequest $aciciAdres -OutFile $gecici -UseBasicParsing
    if ((Get-FileHash $gecici).Hash -ne $aciciOzet) { throw 'dosya bozuk indi' }
    Move-Item $gecici $acici -Force
  } catch {
    Remove-Item $gecici -ErrorAction SilentlyContinue
    Stop-Setup "Açıcı indirilemedi: $($_.Exception.Message)`n  Virüs uyarısı gördüysen README'deki `"Defender engellerse`" kısmına bak."
  }
}

Write-Step 'Dosyalar kopyalanıyor...'
Copy-Item "$PSScriptRoot\phoenix.dll", "$PSScriptRoot\kur.ps1" $kok -Force
$dosyalar = Get-ChildItem "$eklentiler\*" -Include *.js, *.wasm
[IO.File]::WriteAllLines("$kok\eklentiler.txt", [string[]]$dosyalar.Name, $utf8)
$basla = Test-DiscordStartup
if (Test-Path "$kok\discord-acilis.txt") { $basla = $true }
foreach ($e in $evler) {
  [void](New-Item "$($e.Ev)\plugins" -ItemType Directory -Force)
  $dosyalar | Copy-Item -Destination "$($e.Ev)\plugins" -Force
  $ayar = "$($e.Ev)\plugins.json"
  if (-not (Test-Path $ayar)) {
    [IO.File]::WriteAllText($ayar, '{"disabled":[],"enabled":[],"settings":{"translate":{"target":"tr"}}}', $utf8)
  } elseif (Test-Path "$($e.Ev)\plugins\voice-indicator.wasm") {
    # Ses simgesini artik bizimki ciziyor
    $j = [IO.File]::ReadAllText($ayar) | ConvertFrom-Json
    $kapali = @(@($j.disabled) + 'voice-indicator' | Where-Object { $_ } | Select-Object -Unique)
    $j | Add-Member disabled $kapali -Force
    [IO.File]::WriteAllText($ayar, ($j | ConvertTo-Json -Depth 20), $utf8)
  }
  if (-not (Test-Path "$($e.Ev)\launcher.conf")) {
    [IO.File]::WriteAllText("$($e.Ev)\launcher.conf", "onboarded=true`nauto_start=$("$basla".ToLower())`nstart_minimized=false`nauto_update=true`npatch_build_expiry=true`ndeveloper_mode=false`nchannel=stable`n", $utf8)
  }
}
# Hangi Discord'un acilacagi: birden fazla surum klasoru varken sormasin
[void](New-Item "$yerel\Sunbird" -ItemType Directory -Force)
if (-not (Test-Path "$yerel\Sunbird\discord.txt") -and (Test-Path $evler[0].Kok)) {
  [IO.File]::WriteAllText("$yerel\Sunbird\discord.txt", $evler[0].Kok, $utf8)
}

Write-Step 'Kısayollar yapılıyor...'
$simge = "$($evler[0].Kok)\app.ico", "$($evler[0].Kok)\Discord.exe" | Where-Object { Test-Path $_ } | Select-Object -First 1
New-Link "$menu\$ad.lnk" $simge
New-Link "$masa\$ad.lnk" $simge
Update-SunbirdLinks
if ($basla) {
  # Discord bilgisayarla basliyorsa artik bu surum baslasin
  Set-DiscordStartup 3
  [IO.File]::WriteAllText("$kok\discord-acilis.txt", 'Discord bilgisayarla basliyordu')
  Set-ItemProperty $run -Name Sunbird -Value "`"$acici`" `"$dll`""
}
[void](New-Item $listeKaydi -Force)
@{
  DisplayName = "$ad (Sunbird)"; DisplayVersion = $surum; Publisher = 'Krypton'; DisplayIcon = "$simge"
  UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$kok\kur.ps1`" -Kaldir"
}.GetEnumerator() | ForEach-Object { Set-ItemProperty $listeKaydi -Name $_.Key -Value $_.Value }

if (-not (Test-Path $acici)) {
  Stop-Setup 'Windows Defender açıcıyı sildi. README''deki "Defender engellerse" kısmına bak.'
}
if (-not $Acma) { explorer.exe "$menu\$ad.lnk" }
Write-Host "`n  Kuruldu. Bundan sonra Discord'u masaüstündeki $ad simgesinden aç.`n" -ForegroundColor Green
