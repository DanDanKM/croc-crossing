# Voices every line in lines.js with ElevenLabs into voice\, then writes voice\index.json.
# Key: $env:ELEVENLABS_API_KEY or the User variable saved with setx.
# Only new or changed lines are generated (voice\manifest.json remembers text + voice); clips no longer used are deleted.
param(
  [string]$VoiceId = 'NihRgaLj2HWAjvZ5XNxl',      # Matilda - Australian storyteller (picked 22/11)
  [string]$CrocVoiceId = 'V9nqzC5CH3k65H4HrO1D',  # Laz - Aussie bloke for Snappy the croc (picked 05/12/26; was Clyde, American)
  [string]$IndoVoiceId = 'gjhfBUoH6DHh0DG1X4u0', # Gavrila - Indonesian words (idw_*)
  [string]$TagalogVoiceId = 'mOYuoC0AAGM3erLKflvc', # Nanay Pilar - Lola Lou's Tagalog words (tlw_*)
  [string]$TomVoiceId = 'IKne3meq5aSn9XLyUdCD',     # Charlie (Australian) - Uncle Tom's lines (tom_*)
  [string]$NarratorModel = 'eleven_v3',             # Matilda on v3 sounds the most Aussie (sample C, picked 05/12/26)
  [string]$Model = 'eleven_multilingual_v2',        # character voices
  [string]$IndoModel = 'eleven_turbo_v2_5',
  [int]$Parallel = 4,
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$key = $env:ELEVENLABS_API_KEY
if (-not $key) { $key = [Environment]::GetEnvironmentVariable('ELEVENLABS_API_KEY', 'User') }
if (-not $key) { throw 'Save your key first: setx ELEVENLABS_API_KEY "sk_..."' }

# local words the voice gets wrong: sounded out for the voice only (captions and the screen keep the real spelling)
$Say = [ordered]@{ 'Larrakia' = 'Larrah-kee-ah'; 'barramundi' = 'barra-mundy' }

$raw = [IO.File]::ReadAllText((Join-Path $root 'lines.js'), [Text.Encoding]::UTF8)
$lines = $raw.Substring($raw.IndexOf('{'), $raw.LastIndexOf('}') - $raw.IndexOf('{') + 1) | ConvertFrom-Json
$dir = Join-Path $root 'voice'
New-Item -ItemType Directory -Force $dir | Out-Null
$manPath = Join-Path $dir 'manifest.json'
$man = @{}
if (Test-Path $manPath) { (Get-Content $manPath -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $man[$_.Name] = $_.Value } }

$crocKeys = @('chomp', 'croceat', 'f_croc', 'f_crocgot', 'c_crocroad', 'bd_snappy', 'b_croc')
$keys = @($lines.PSObject.Properties.Name)
$kept = 0; $todo = @()
foreach ($k in $keys) {
  $text = $lines.$k
  $tl = $k -like 'tlw_*'
  $indo = $k -like 'idw_*' -or $tl
  $vid = if ($tl) { $TagalogVoiceId } elseif ($indo) { $IndoVoiceId } elseif ($crocKeys -contains $k) { $CrocVoiceId } elseif ($k -like 'tom_*') { $TomVoiceId } else { $VoiceId }
  $narr = $vid -eq $VoiceId
  $mdl = if ($indo) { $IndoModel } elseif ($narr) { $NarratorModel } else { $Model }
  $spoken = $text; if (-not $indo) { foreach ($w in $Say.Keys) { $spoken = $spoken -replace $w, $Say[$w] } }
  $sig = if ($spoken -ne $text) { "$vid|$mdl|v2|$text|say:$spoken" } else { "$vid|$mdl|v2|$text" }
  $file = Join-Path $dir "$k.mp3"
  if (-not $Force -and (Test-Path $file) -and $man[$k] -eq $sig) { $kept++; continue }
  if ($mdl -eq 'eleven_v3') { $vs = @{ stability = 0.5; similarity_boost = 0.8 } } # v3 takes Creative 0 / Natural 0.5 / Robust 1
  else { $stab = if ($k -like 'w_*' -or $k -like 'l_*' -or $indo) { 0.7 } else { 0.55 }; $vs = @{ stability = $stab; similarity_boost = 0.8; style = 0.2; speed = 0.9; use_speaker_boost = $true } }
  $b = @{ text = $spoken; model_id = $mdl; voice_settings = $vs }
  if ($indo) { $b.language_code = if ($tl) { 'fil' } else { 'id' } }
  $todo += [pscustomobject]@{ k = $k; vid = $vid; sig = $sig; file = $file; body = ($b | ConvertTo-Json -Depth 4) }
}
Write-Host "$($todo.Count) to make, $kept kept"

# a few at a time (ElevenLabs allows several requests at once). A new clip is written to .tmp first, so a failed request
# never loses the old clip; each request is retried once.
$work = {
  param($t, $key)
  $u = "https://api.elevenlabs.io/v1/text-to-speech/$($t.vid)?output_format=mp3_44100_128"; $tmp = $t.file + '.tmp'; $m = ''
  for ($try = 1; $try -le 2; $try++) {
    try {
      Invoke-WebRequest -Uri $u -Method Post -Headers @{ 'xi-api-key' = $key; 'Accept' = 'audio/mpeg' } -ContentType 'application/json; charset=utf-8' `
        -Body ([Text.Encoding]::UTF8.GetBytes($t.body)) -OutFile $tmp -UseBasicParsing -TimeoutSec 120
      if ((Get-Item $tmp).Length -lt 2000) { throw 'clip too small' }
      Move-Item $tmp $t.file -Force
      return @{ k = $t.k; ok = $true }
    } catch { $m = $_.Exception.Message; if (Test-Path $tmp) { Remove-Item $tmp }; if ($m -match '401|402|quota') { return @{ k = $t.k; ok = $false; err = $m; stop = $true } }; Start-Sleep -Seconds (3 * $try) }
  }
  return @{ k = $t.k; ok = $false; err = $m }
}
$made = 0; $failed = 0; $stop = $false
$pool = [RunspaceFactory]::CreateRunspacePool(1, [Math]::Max(1, $Parallel)); $pool.Open()
for ($i = 0; $i -lt $todo.Count -and -not $stop; $i += 40) {
  $batch = @($todo[$i..([Math]::Min($i + 39, $todo.Count - 1))])
  $jobs = foreach ($t in $batch) { $ps = [PowerShell]::Create(); $ps.RunspacePool = $pool; [void]$ps.AddScript($work).AddArgument($t).AddArgument($key); [pscustomobject]@{ ps = $ps; h = $ps.BeginInvoke(); t = $t } }
  foreach ($j in $jobs) {
    $r = $j.ps.EndInvoke($j.h) | Select-Object -Last 1; $j.ps.Dispose()
    if ($r.ok) { $man[$j.t.k] = $j.t.sig; $made++ } else { $failed++; Write-Warning "failed $($j.t.k) : $($r.err)"; if ($r.stop) { $stop = $true } }
  }
  Write-Host "$made made, $failed failed..."
  [IO.File]::WriteAllText($manPath, ($man | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false)) # save progress as we go
}
$pool.Close()
# drop clips for lines that no longer exist
$keep = [Collections.Generic.HashSet[string]]::new([string[]]$keys, [StringComparer]::OrdinalIgnoreCase)
$removed = 0
Get-ChildItem $dir -Filter *.mp3 | Where-Object { -not $keep.Contains($_.BaseName) -and $_.BaseName -notlike 'lk_*' } | ForEach-Object { Remove-Item $_.FullName; $man.Remove($_.BaseName); $removed++ }
$have = Get-ChildItem $dir -Filter *.mp3 | Where-Object { $keep.Contains($_.BaseName) -and $_.BaseName -notlike 'lk_*' } | ForEach-Object { $_.BaseName } | Sort-Object  # local-only Larrakia clips stay out of the public list
$utf8 = New-Object Text.UTF8Encoding $false
# index.json = { key: version }. The version is a short hash of voice + text, so a re-voiced line gets a new URL and the iPad's offline cache picks it up.
$md5 = [Security.Cryptography.MD5]::Create(); $idx = [ordered]@{}
foreach ($h in $have) { $sig = if ($man[$h]) { $man[$h] } else { $h }; $idx[$h] = -join ($md5.ComputeHash([Text.Encoding]::UTF8.GetBytes($sig))[0..3] | ForEach-Object { $_.ToString('x2') }) }
[IO.File]::WriteAllText((Join-Path $dir 'index.json'), ($idx | ConvertTo-Json -Compress), $utf8)
[IO.File]::WriteAllText($manPath, ($man | ConvertTo-Json -Compress), $utf8)
"Made $made, kept $kept, failed $failed, removed $removed old; $($have.Count) clips listed"
