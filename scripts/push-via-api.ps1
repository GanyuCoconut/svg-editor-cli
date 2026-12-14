param(
  [Parameter(Mandatory = $true)][string]$Token,
  [string]$Owner = "GanyuCoconut",
  [string]$Repo = "svg-editor-cli",
  [string]$Branch = "master"
)

$ErrorActionPreference = "Stop"
$api = "https://api.github.com"
$headers = @{
  Authorization = "Bearer $Token"
  Accept = "application/vnd.github+json"
  "X-GitHub-Api-Version" = "2022-11-28"
  "User-Agent" = "svg-editor-cli-setup"
}

function Invoke-GhJson {
  param([string]$Method, [string]$Path, [hashtable]$Body)
  $uri = "$api$Path"
  $json = $Body | ConvertTo-Json -Depth 40 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  return Invoke-RestMethod -Method $Method -Uri $uri -Headers $headers -Body $bytes -ContentType "application/json; charset=utf-8"
}

function Invoke-GhGet([string]$Path) {
  return Invoke-RestMethod -Method Get -Uri "$api$Path" -Headers $headers
}

function New-TreeFromCommit([string]$commit) {
  $entries = New-Object System.Collections.ArrayList
  $paths = git -c core.quotepath=false ls-tree -r --name-only $commit
  foreach ($path in $paths) {
    if ([string]::IsNullOrWhiteSpace($path)) { continue }
    $mode = ((git ls-tree $commit -- $path) -split "\s+")[0]
    if (-not $mode) { $mode = "100644" }

    $blobRef = "${commit}:$path"
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "git"
    $psi.Arguments = "cat-file -p `"$blobRef`""
    $psi.RedirectStandardOutput = $true
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    $ms = New-Object System.IO.MemoryStream
    $p.StandardOutput.BaseStream.CopyTo($ms)
    $p.WaitForExit()
    $fileBytes = $ms.ToArray()
    $ms.Dispose()

    $b64 = [Convert]::ToBase64String($fileBytes)
    $sha = (Invoke-GhJson -Method Post -Path "/repos/$Owner/$Repo/git/blobs" -Body @{
      content = $b64
      encoding = "base64"
    }).sha
    [void]$entries.Add(@{ path = $path; mode = $mode; type = "blob"; sha = $sha })
    Write-Host "  blob $path"
  }
  $tree = Invoke-GhJson -Method Post -Path "/repos/$Owner/$Repo/git/trees" -Body @{ tree = @($entries.ToArray()) }
  return $tree.sha
}

Write-Host "Pushing commits via GitHub API..."
$commits = @(git rev-list --reverse master)
$parent = $null
$branchSha = $null

foreach ($c in $commits) {
  $msgRaw = git log -1 --format=%B $c
  if ($msgRaw -is [array]) { $msg = ($msgRaw -join "`n").TrimEnd() } else { $msg = ([string]$msgRaw).TrimEnd() }
  $authorName = ([string](git log -1 --format=%an $c)).Trim()
  $authorEmail = ([string](git log -1 --format=%ae $c)).Trim()
  $authorDate = ([string](git log -1 --format=%aI $c)).Trim()
  $msgFirst = ($msg -split "`n")[0]
  Write-Host "Commit $($c.Substring(0,7)): $msgFirst"

  $treeSha = New-TreeFromCommit $c
  $commitBody = @{
    message = $msg
    tree = $treeSha
    author = @{ name = $authorName; email = $authorEmail; date = $authorDate }
    committer = @{ name = $authorName; email = $authorEmail; date = $authorDate }
  }
  if ($parent) {
    $commitBody["parents"] = @($parent)
  }

  $created = Invoke-GhJson -Method Post -Path "/repos/$Owner/$Repo/git/commits" -Body $commitBody
  $parent = $created.sha
  $branchSha = $created.sha
  Write-Host "  remote $($created.sha)"
}

$refExists = $true
try { Invoke-GhGet "/repos/$Owner/$Repo/git/ref/heads/$Branch" | Out-Null } catch { $refExists = $false }
if ($refExists) {
  Invoke-GhJson -Method Patch -Path "/repos/$Owner/$Repo/git/refs/heads/$Branch" -Body @{ sha = $branchSha; force = $true } | Out-Null
  Write-Host "Updated refs/heads/$Branch"
} else {
  Invoke-GhJson -Method Post -Path "/repos/$Owner/$Repo/git/refs" -Body @{ ref = "refs/heads/$Branch"; sha = $branchSha } | Out-Null
  Write-Host "Created refs/heads/$Branch"
}

$tagExists = $true
try { Invoke-GhGet "/repos/$Owner/$Repo/git/ref/tags/final" | Out-Null } catch { $tagExists = $false }
if ($tagExists) {
  Invoke-GhJson -Method Patch -Path "/repos/$Owner/$Repo/git/refs/tags/final" -Body @{ sha = $branchSha; force = $true } | Out-Null
} else {
  Invoke-GhJson -Method Post -Path "/repos/$Owner/$Repo/git/refs" -Body @{ ref = "refs/tags/final"; sha = $branchSha } | Out-Null
}
Write-Host "Tag final -> $branchSha"
Write-Host "DONE https://github.com/$Owner/$Repo"
