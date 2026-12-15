param(
  [string]$FromTag = "final",
  [string]$ToRef = "HEAD",
  [string]$OutDir = ""
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$arguments = @((Join-Path $PSScriptRoot "metrics.cjs"), "--from", $FromTag, "--to", $ToRef)
if ($OutDir) { $arguments += @("--out", $OutDir) }
& node @arguments
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
