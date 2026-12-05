# Pronunciation samples: the same Top End lines in several voices, so we can pick the most Aussie one.
# Writes voice-samples\*.mp3 + index.html (gitignored, local only). Uses the ElevenLabs key from the User variable.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$key = $env:ELEVENLABS_API_KEY; if (-not $key) { $key = [Environment]::GetEnvironmentVariable('ELEVENLABS_API_KEY', 'User') }
$dir = Join-Path $root 'voice-samples'; New-Item -ItemType Directory -Force $dir | Out-Null
$lines = @(
  @{ id = 'larrakia'; text = 'Welcome to Darwin Harbour, on Larrakia Country!' },
  @{ id = 'mudcrab';  text = "Mud crabs live in the mangroves. They've got big strong claws!" },
  @{ id = 'barra';    text = 'You caught a barramundi! What a beauty!' },
  @{ id = 'mundi';    text = 'Barra are big silver fish. Good on ya, mate!' }
)
# how the tricky words are spelt for the voice only (the screen keeps the real spelling)
$say = [ordered]@{ 'Larrakia' = 'Larrah-kee-ah'; 'barramundi' = 'barra-mundy' }
$opts = @(
  @{ id = 'a_now';    label = 'A. Now: Matilda, as is';                     vid = 'NihRgaLj2HWAjvZ5XNxl'; model = 'eleven_multilingual_v2'; respell = $false },
  @{ id = 'b_respell';label = 'B. Matilda + sounded-out words';             vid = 'NihRgaLj2HWAjvZ5XNxl'; model = 'eleven_multilingual_v2'; respell = $true },
  @{ id = 'c_v3';     label = 'C. Matilda on the newer v3 model + words';   vid = 'NihRgaLj2HWAjvZ5XNxl'; model = 'eleven_v3';              respell = $true },
  @{ id = 'd_jess';   label = 'D. Jess (relaxed Aussie) + words';           vid = 'ys3XeJJA4ArWMhRpcX1D'; model = 'eleven_multilingual_v2'; respell = $true },
  @{ id = 'e_amelia'; label = 'E. Amelia (young Aussie) + words';           vid = 'nBoLwpO4PAjQaQwVKPI1'; model = 'eleven_multilingual_v2'; respell = $true },
  @{ id = 'f_emma';   label = 'F. Emma (warm Aussie) + words';              vid = '56bWURjYFHyYyVf490Dp'; model = 'eleven_multilingual_v2'; respell = $true },
  @{ id = 'g_dan';    label = 'G. Your cloned voice (Dan Survey Man) + words'; vid = 'jfyCP3z6QaiXOzu7bmKf'; model = 'eleven_multilingual_v2'; respell = $true }
)
# the croc character (Snappy): now Clyde, who is American; Aussie blokes to compare
$crocLines = @(
  @{ id = 'snappy'; text = "G'day! I'm Snappy the croc. Let's go!" },
  @{ id = 'oi';     text = "Oi! Watch where you're going, mate!" },
  @{ id = 'stole';  text = 'The croc stole your fish! Cheeky croc!' }
)
$crocOpts = @(
  @{ id = 'k_clyde';  label = 'Now: Clyde (American)';          vid = '2EiwWnXFnvU5JabPnv8n'; model = 'eleven_multilingual_v2'; respell = $false },
  @{ id = 'k_laz';    label = 'Laz (Aussie bloke)';             vid = 'V9nqzC5CH3k65H4HrO1D'; model = 'eleven_multilingual_v2'; respell = $false },
  @{ id = 'k_samuel'; label = 'Samuel (calm Aussie)';           vid = 'FrejFnPpRNrX6s6raOSX'; model = 'eleven_multilingual_v2'; respell = $false },
  @{ id = 'k_josh';   label = 'Josh (young Aussie)';            vid = 'pg7Nd5b8Y3tnfSndq5lh'; model = 'eleven_multilingual_v2'; respell = $false },
  @{ id = 'k_olddan'; label = 'Your cloned voice (Old Man Dan)'; vid = 'jeYbX0EANiK84Oi2DbSb'; model = 'eleven_multilingual_v2'; respell = $false }
)
$made = 0; $fail = @()
function Make($o, $l) {
  $file = Join-Path $dir ("{0}_{1}.mp3" -f $o.id, $l.id); if (Test-Path $file) { return }
  $text = $l.text; if ($o.respell) { foreach ($w in $say.Keys) { $text = $text -replace $w, $say[$w] } }
  $vs = if ($o.model -eq 'eleven_v3') { @{ stability = 0.5; similarity_boost = 0.8 } } else { @{ stability = 0.55; similarity_boost = 0.8; style = 0.2; speed = 0.9; use_speaker_boost = $true } }
  $body = @{ text = $text; model_id = $o.model; voice_settings = $vs } | ConvertTo-Json -Depth 4
  try {
    Invoke-WebRequest -Uri "https://api.elevenlabs.io/v1/text-to-speech/$($o.vid)?output_format=mp3_44100_128" -Method Post -Headers @{ 'xi-api-key' = $key; 'Accept' = 'audio/mpeg' } `
      -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -OutFile $file -UseBasicParsing
    $script:made++
  } catch { $script:fail += "$($o.id)_$($l.id): $($_.Exception.Message)"; if (Test-Path $file) { Remove-Item $file } }
}
foreach ($o in $opts) { foreach ($l in $lines) { Make $o $l } }
foreach ($o in $crocOpts) { foreach ($l in $crocLines) { Make $o $l } }
# listening page
function Table($os, $ls) {
  $rows = foreach ($o in $os) {
    $cells = foreach ($l in $ls) { $f = "{0}_{1}.mp3" -f $o.id, $l.id; if (Test-Path (Join-Path $dir $f)) { "<td><audio controls preload='none' src='$f'></audio></td>" } else { '<td>(failed)</td>' } }
    "<tr><th>$($o.label)</th>$($cells -join '')</tr>"
  }
  "<table><tr><th>Option</th>" + (($ls | ForEach-Object { "<th>$($_.text)</th>" }) -join '') + "</tr>" + ($rows -join '') + "</table>"
}
$html = "<!doctype html><meta charset='utf-8'><title>Croc Crossing voice samples</title><style>body{font-family:system-ui;margin:16px;background:#fff8ec}table{border-collapse:collapse;margin-bottom:18px}th,td{border:1px solid #ddd;padding:6px;text-align:left;font-size:14px;vertical-align:middle}th{max-width:220px}audio{width:210px}</style>" +
  "<h2>&#x1F40A; Narrator: which sounds most Aussie?</h2><p>Same four lines in each option. Sounded-out words for the voice only: Larrakia = 'Larrah-kee-ah', barramundi = 'barra-mundy'.</p>" + (Table $opts $lines) +
  "<h2>&#x1F40A; Snappy the croc</h2><p>The croc is the one American voice left in the game.</p>" + (Table $crocOpts $crocLines)
[IO.File]::WriteAllText((Join-Path $dir 'index.html'), $html, (New-Object Text.UTF8Encoding $false))
"Made $made clips"; $fail
