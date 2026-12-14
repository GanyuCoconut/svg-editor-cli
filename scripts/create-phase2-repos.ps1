param(
  [Parameter(Mandatory = $true)][string]$Token,
  [string]$Owner = "GanyuCoconut"
)

$ErrorActionPreference = "Stop"
$api = "https://api.github.com"
$headers = @{
  Authorization = "Bearer $Token"
  Accept = "application/vnd.github+json"
  "X-GitHub-Api-Version" = "2022-11-28"
  "User-Agent" = "lab1-phase2-setup"
}

$workRoot = Join-Path ([Environment]::GetFolderPath('Desktop')) '工作'
$repos = @(
  @{
    Name = "svg-vscode-extension"
    Description = "Lab1 Phase 2 Part 1: VSCode extension — SVG Explorer [] badge and Outline view"
    Path = (Join-Path $workRoot "svg-vscode-extension")
  },
  @{
    Name = "dsh-plugin-lab1"
    Description = "Lab1 Phase 2 Part 3: DeepSeek Harness (dsh) plugin scaffold"
    Path = (Join-Path $workRoot "dsh-plugin-lab1")
  }
)

foreach ($r in $repos) {
  Write-Host "Creating $($r.Name) ..."
  $exists = $false
  try {
    Invoke-RestMethod -Method Get -Uri "$api/repos/$Owner/$($r.Name)" -Headers $headers | Out-Null
    $exists = $true
    Write-Host "  already exists"
  } catch {
    $exists = $false
  }

  if (-not $exists) {
    $body = @{
      name = $r.Name
      description = $r.Description
      private = $false
      auto_init = $false
      has_issues = $true
      has_projects = $false
      has_wiki = $false
    } | ConvertTo-Json
    Invoke-RestMethod -Method Post -Uri "$api/user/repos" -Headers $headers -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -ContentType "application/json; charset=utf-8" | Out-Null
    Write-Host "  created"
  }

  Push-Location $r.Path
  try {
    $url = "git@github.com:$Owner/$($r.Name).git"
    $remote = git remote 2>$null
    if ($remote -notcontains "origin") {
      git remote add origin $url
    } else {
      git remote set-url origin $url
    }
    git push -u origin master
    Write-Host "  pushed -> https://github.com/$Owner/$($r.Name)"
  } finally {
    Pop-Location
  }
}

Write-Host "DONE"
Write-Host "Part1 https://github.com/$Owner/svg-vscode-extension"
Write-Host "Part2 https://github.com/$Owner/svg-editor-cli"
Write-Host "Part3 https://github.com/$Owner/dsh-plugin-lab1"
