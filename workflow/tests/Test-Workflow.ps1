#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
$checker = Join-Path $PSScriptRoot '../scripts/Verify-Workflow.ps1'
if (-not (Test-Path -LiteralPath $checker -PathType Leaf)) {
    throw 'Verification entry point is missing.'
}

$root = Join-Path ([IO.Path]::GetTempPath()) "workflow-test-$([guid]::NewGuid())"
$feature = Join-Path $root 'docs/features/sample'
$tests = Join-Path $root 'tests'

function Invoke-Check([string]$Operation, [string]$Message = '', [hashtable]$Options = @{}) {
    try {
        $Options = $Options.Clone()
        $preview = @{ RecordBusiness = 'PreviewBusiness'; RecordPlan = 'PreviewPlan'; LockTests = 'PreviewTests' }[$Operation]
        if ($preview -and -not $Options.ContainsKey('ReviewedDigest')) {
            $candidate = @{}
            if ($Operation -eq 'LockTests') { $candidate.Evidence = $Options.Evidence }
            $Options.ReviewedDigest = & $checker -ProjectRoot $root -FeatureId sample -Action $preview @candidate
        }
        & $checker -ProjectRoot $root -FeatureId sample -Action $Operation @Options | Out-Null
    }
    catch {
        if (-not $Message -or $_.Exception.Message -notlike "*$Message*") { throw }
        Write-Output "PASS $Operation rejects $Message"
        return
    }
    if ($Message) { throw "Expected $Operation to reject $Message" }
    Write-Output "PASS $Operation"
}

try {
    $emptyScope = Join-Path $root 'empty-scope'
    New-Item -ItemType Directory -Path $feature, $tests, $emptyScope | Out-Null
    $originalConfig = '{"testCommand":"run sample tests","testPaths":["tests","empty-scope"]}'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $originalConfig
    Set-Content -LiteralPath "$feature/spec.business.en.md" -Value 'AC-01: accept a display name.'
    Set-Content -LiteralPath "$feature/spec.technical.en.md" -Value 'Return the accepted name.'
    Set-Content -LiteralPath "$feature/plan.en.md" -Value 'Validate and return the name.'
    Set-Content -LiteralPath "$feature/red.md" -Value 'AC-01 failed because the name was absent.'
    Set-Content -LiteralPath "$tests/name.test.ps1" -Value 'assert name'
    Set-Content -LiteralPath "$tests/.fixture" -Value 'baseline'

    Invoke-Check CheckApprovals 'Missing business approval'
    $businessDigest = & $checker PreviewBusiness sample -ProjectRoot $root
    Add-Content -LiteralPath "$feature/spec.business.en.md" -Value 'Trim display names.'
    Invoke-Check RecordBusiness 'reviewed content changed' @{ Reference = 'sample-user/1'; ReviewedDigest = $businessDigest }
    Invoke-Check RecordBusiness '' @{ Reference = 'sample-user/1' }
    Invoke-Check CheckApprovals 'Missing plan approval'
    Invoke-Check RecordPlan '' @{ Reference = 'sample-tech-lead/1' }
    Invoke-Check CheckApprovals
    $businessApproval = Get-Content -LiteralPath "$feature/approval-business.json" -Raw
    Set-Content -LiteralPath "$feature/approval-business.json" -Value $businessApproval.Replace('"User"', '"QA"')
    Invoke-Check CheckApprovals 'Invalid business approval'
    $tampered = $businessApproval | ConvertFrom-Json -AsHashtable
    $tampered.reviewedDigest = '0' * 64
    ConvertTo-Json $tampered -Depth 8 | Set-Content -LiteralPath "$feature/approval-business.json"
    Invoke-Check CheckApprovals 'Invalid business approval digest'
    $tampered.reviewedDigest = ($businessApproval | ConvertFrom-Json).reviewedDigest
    $input = $tampered.inputs[0]
    $tampered.inputs[0] = [ordered]@{ sha256 = $input.sha256; path = $input.path }
    ConvertTo-Json $tampered -Depth 8 | Set-Content -LiteralPath "$feature/approval-business.json"
    Invoke-Check CheckApprovals
    Set-Content -LiteralPath "$feature/approval-business.json" -Value $businessApproval -NoNewline
    Add-Content -LiteralPath "$feature/plan.en.md" -Value 'Handle spaces.'
    Invoke-Check CheckApprovals 'Stale plan approval'
    Invoke-Check RecordPlan '' @{ Reference = 'sample-tech-lead/2' }
    Add-Content -LiteralPath "$feature/spec.business.en.md" -Value 'Empty names are invalid.'
    Invoke-Check CheckApprovals 'Stale business approval'
    Invoke-Check RecordBusiness 'new approval reference' @{ Reference = 'sample-user/1' }
    Invoke-Check RecordBusiness '' @{ Reference = 'sample-user/2' }
    Invoke-Check CheckApprovals 'Stale plan approval'
    Invoke-Check RecordPlan '' @{ Reference = 'sample-tech-lead/3' }

    $qa = @{ Reference = 'sample-qa/1'; Evidence = 'docs/features/sample/red.md' }
    Invoke-Check CheckTests 'Missing test lock'
    $testDigest = & $checker PreviewTests sample -ProjectRoot $root -Evidence $qa.Evidence
    Add-Content -LiteralPath "$feature/red.md" -Value 'Evidence edited after review.'
    Invoke-Check LockTests 'reviewed content changed' @{
        Reference = $qa.Reference; Evidence = $qa.Evidence; ReviewedDigest = $testDigest
    }
    Invoke-Check LockTests '' $qa
    Invoke-Check CheckTests
    $lockPath = "$feature/test-lock.json"
    $lock = Get-Content -LiteralPath $lockPath -Raw
    $tampered = $lock | ConvertFrom-Json -AsHashtable
    $tampered.reviewedDigest = '0' * 64
    ConvertTo-Json $tampered -Depth 8 | Set-Content -LiteralPath $lockPath
    Invoke-Check CheckTests 'Invalid QA test lock digest'
    Set-Content -LiteralPath $lockPath -Value $lock -NoNewline
    Remove-Item -LiteralPath $emptyScope
    Invoke-Check CheckTests 'Locked test scope or content changed'
    New-Item -ItemType Directory -Path $emptyScope | Out-Null
    Add-Content -LiteralPath "$tests/name.test.ps1" -Value 'edited'
    Invoke-Check CheckTests 'Locked test scope or content changed'
    Invoke-Check LockTests 'reason' $qa
    $qa.Reason = 'Correct incorrect assertion'
    Invoke-Check LockTests 'new QA reference' $qa
    $qa.Reference = 'sample-qa/2'
    Invoke-Check LockTests '' $qa
    Invoke-Check CheckTests
    if (@(Get-ChildItem -LiteralPath "$feature/test-lock-history" -File).Count -ne 1) {
        throw 'The prior lock was not preserved.'
    }
    $qa.Reference = 'sample-qa/1'
    Invoke-Check LockTests 'new QA reference' $qa

    Set-Content -LiteralPath "$tests/added.test.ps1" -Value 'added'
    Invoke-Check CheckTests 'Locked test scope or content changed'
    Remove-Item -LiteralPath "$tests/added.test.ps1"
    Remove-Item -LiteralPath "$tests/.fixture"
    Invoke-Check CheckTests 'Locked test scope or content changed'
    Set-Content -LiteralPath "$tests/.fixture" -Value 'baseline'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $originalConfig.Replace('run sample tests', 'skip sample tests')
    Invoke-Check CheckTests 'Locked test scope or content changed'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value '{"testCommand":"run sample tests","testPaths":["tests/name.test.ps1"]}'
    Invoke-Check CheckTests 'Locked test scope or content changed'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value '{"testCommand":"run sample tests","testPaths":["../outside"]}'
    Invoke-Check CheckTests 'project-relative path'
    Write-Output 'Workflow verification tests passed.'
}
finally {
    if (Test-Path -LiteralPath $root) {
        $resolved = (Resolve-Path -LiteralPath $root).Path
        $temp = [IO.Path]::TrimEndingDirectorySeparator((Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path)
        if ((Split-Path -Parent $resolved) -ceq $temp -and (Split-Path -Leaf $resolved) -match '^workflow-test-[0-9a-f-]{36}$') {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
