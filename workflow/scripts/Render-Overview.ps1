#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
$folder = Split-Path -Parent $PSScriptRoot
$body = (ConvertFrom-Markdown -LiteralPath (Join-Path $folder 'overview.vi.md')).Html
$page = @"
<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Adaptive Workflow cho EYMManagement</title>
<style>
  :root { color-scheme: light; font-family: system-ui, sans-serif; color: #182d28; background: #eef5f0; }
  body { margin: 0; }
  main { max-width: 62rem; margin: 0 auto; padding: clamp(1rem, 4vw, 3rem); line-height: 1.6; }
  h1 { font-size: clamp(2rem, 5vw, 3.6rem); line-height: 1.12; letter-spacing: -.035em; }
  a { color: #135c47; text-underline-offset: .16em; }
  table { width: 100%; border-collapse: collapse; background: #fff; }
  th, td { padding: .65rem .85rem; text-align: left; vertical-align: top; border-bottom: 1px solid #cbdcd3; }
  thead { background: #224b3e; color: white; }
  tr:has(td > strong) { background: #dcf2e5; }
  @media (max-width: 36rem) { th, td { padding: .45rem; } }
</style>
</head>
<body>
<main>
$body
</main>
</body>
</html>
"@
Set-Content -LiteralPath (Join-Path $folder 'overview.vi.html') -Value $page -Encoding utf8
