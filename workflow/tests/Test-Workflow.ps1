#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
$checker = Join-Path $PSScriptRoot '../scripts/Verify-Workflow.ps1'
if (-not (Test-Path -LiteralPath $checker -PathType Leaf)) {
    throw 'Verification entry point is missing.'
}

$root = Join-Path ([IO.Path]::GetTempPath()) "workflow-test-$([guid]::NewGuid())"
$featureId = 'CIR-12345'
$feature = Join-Path $root "docs/features/$featureId"
$tests = Join-Path $root 'tests'

function Invoke-Check([string]$Operation, [string]$Message = '', [hashtable]$Options = @{}, [string]$Ticket = $featureId) {
    try {
        $Options = $Options.Clone()
        $preview = @{ RecordBusiness = 'PreviewBusiness'; RecordPlan = 'PreviewPlan'; LockTests = 'PreviewTests' }[$Operation]
        if ($preview -and -not $Options.ContainsKey('ReviewedDigest')) {
            $candidate = @{}
            if ($Operation -eq 'LockTests') { $candidate.Evidence = $Options.Evidence }
            $Options.ReviewedDigest = & $checker -ProjectRoot $root -FeatureId $Ticket -Action $preview @candidate
        }
        & $checker -ProjectRoot $root -FeatureId $Ticket -Action $Operation @Options | Out-Null
    }
    catch {
        if (-not $Message -or $_.Exception.Message -notlike "*$Message*") { throw }
        Write-Output "PASS $Operation rejects $Message"
        return
    }
    if ($Message) { throw "Expected $Operation to reject $Message" }
    Write-Output "PASS $Operation"
}

function Assert-ArchivedReference([string]$History, [string]$Expected) {
    $records = @(Get-ChildItem -LiteralPath (Join-Path $feature $History) -File)
    foreach ($record in $records) {
        $document = [System.Text.Json.JsonDocument]::Parse([IO.File]::ReadAllText($record.FullName))
        try {
            if ($document.RootElement.GetProperty('reference').GetString() -ceq $Expected) {
                Write-Output "PASS $History preserves the exact timestamp reference"
                return
            }
        }
        finally { $document.Dispose() }
    }
    throw "The archived $History record lost its original reference."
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

    $statePath = Join-Path $feature 'workflow.json'
    $legacy = & $checker CheckMode $featureId -ProjectRoot $root
    if ($legacy.mode -cne 'hard' -or -not $legacy.legacy -or (Test-Path -LiteralPath $statePath)) {
        throw 'Legacy state must resolve read-only as Hard.'
    }
    $state = @{
        schemaVersion = 2; featureId = $featureId; mode = 'standard'; phase = 'plan'; status = 'in_progress'
        routing = @{ reason = 'Non-breaking search endpoint'; scope = 'Search'; risks = @(); hardTriggers = @() }
        requiredGates = @('tests', 'diff-review')
        escalationHistory = @()
    }
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    $mode = & $checker CheckMode $featureId -ProjectRoot $root
    if ($mode.mode -cne 'standard' -or $mode.phase -cne 'plan' -or $mode.legacy) {
        throw 'Expected Standard Plan.'
    }
    $state.requiredGates = @('test-lok')
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    Invoke-Check CheckMode 'Invalid or duplicate required gate'
    $state.requiredGates = @('tests', 'diff-review')
    $state.routing.hardTriggers = @('transaction semantics')
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    Invoke-Check CheckMode 'Recorded Hard triggers'
    $state.mode = 'hard'
    $state.phase = 'checklist'
    $state.escalationHistory = @(@{ from = 'standard'; to = 'hard'; returnPhase = 'specify'; reason = 'Transaction semantics changed'; affectedGates = @('test-lock') })
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    Invoke-Check CheckMode
    $state.escalationHistory[0].from = 'hard'
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    Invoke-Check CheckMode 'Invalid escalation history'
    $state.mode = 'turbo'
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    Invoke-Check CheckMode 'Invalid workflow schema'
    $state.mode = 'standard'
    $state.phase = 'plan'
    $state.routing.hardTriggers = @()
    $state.escalationHistory = @()
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    $roundPath = Join-Path $feature 'handoff-converge-round-3.md'
    Set-Content -LiteralPath $roundPath -Value 'FAIL'
    Invoke-Check CheckMode 'Existing Hard review artifacts'
    Remove-Item -LiteralPath $roundPath
    $state.phase = 'verify'
    $state.status = 'pass'
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    $reportPath = "$feature/verification.md"
    Invoke-Check CheckClosure 'Missing input'
    $source = 'tests/name.test.ps1'
    @('```json workflow-scope', '["tests/name.test.ps1"]', '```') | Add-Content -LiteralPath "$feature/plan.en.md"
    $artifacts = foreach ($path in @("docs/features/$featureId/spec.business.en.md", "docs/features/$featureId/plan.en.md")) {
        @{ path = $path; sha256 = (Get-FileHash -LiteralPath "$root/$path").Hash }
    }
    Set-Content -LiteralPath "$feature/standard-test.log" -Value 'Example runner evidence for the isolated fixture'
    $evidence = "docs/features/$featureId/standard-test.log"
    $closure = @{
        status = 'pass'; blockers = @(); artifacts = @($artifacts)
        snapshot = @(@{ path = $source; sha256 = (Get-FileHash -LiteralPath "$root/$source").Hash })
        test = @{ command = 'run sample tests'; exitCode = 0; evidence = @{ path = $evidence; sha256 = (Get-FileHash -LiteralPath "$root/$evidence").Hash } }
    }
    function Write-ClosureFixture {
        @('```json workflow-closure', (ConvertTo-Json $closure -Depth 8), '```') |
            Set-Content -LiteralPath $reportPath
    }
    Write-ClosureFixture
    $boundSnapshot = & $checker PreviewSnapshot $featureId -ProjectRoot $root -Evidence "docs/features/$featureId/verification.md"
    Add-Content -LiteralPath "$root/$evidence" -Value "Workflow-Snapshot-SHA256: $boundSnapshot"
    $closure.test.evidence.sha256 = (Get-FileHash -LiteralPath "$root/$evidence").Hash
    Write-ClosureFixture
    Invoke-Check CheckClosure
    $closure.status = $true
    Write-ClosureFixture
    Invoke-Check CheckClosure 'invalid verdict'
    $closure.status = 'pass'
    $artifactHash = $closure.artifacts[0].sha256
    $closure.artifacts[0].sha256 = $true
    Write-ClosureFixture
    Invoke-Check CheckClosure 'Stale closure snapshot'
    $closure.artifacts[0].sha256 = $artifactHash
    $evidenceHash = $closure.test.evidence.sha256
    $closure.test.evidence.sha256 = $true
    Write-ClosureFixture
    Invoke-Check CheckClosure 'Stale test evidence'
    $closure.test.evidence.sha256 = $evidenceHash
    $closure.test.evidence.path = "docs/features/$featureId/test-output.vi.md"
    Write-ClosureFixture
    Invoke-Check CheckClosure 'Use English workflow evidence'
    Invoke-Check PreviewSnapshot 'Use English workflow evidence' @{ Evidence = $closure.test.evidence.path }
    $closure.test.evidence.path = $evidence
    Write-ClosureFixture
    $originalSourceHash = $closure.snapshot[0].sha256
    Add-Content -LiteralPath "$root/$source" -Value 'source changed after verification'
    Invoke-Check CheckClosure 'Stale closure snapshot'
    $closure.snapshot[0].sha256 = (Get-FileHash -LiteralPath "$root/$source").Hash
    Write-ClosureFixture
    Invoke-Check CheckClosure 'not bound to the closure snapshot'
    Set-Content -LiteralPath "$root/$source" -Value 'assert name'
    $closure.snapshot[0].sha256 = $originalSourceHash
    $closure.test.exitCode = 1
    Write-ClosureFixture
    Invoke-Check CheckClosure 'successful applicable test run'
    $closure.test.exitCode = 0
    Add-Content -LiteralPath "$root/$evidence" -Value 'changed evidence'
    Write-ClosureFixture
    Invoke-Check CheckClosure 'Stale test evidence'
    $closure.test.evidence.sha256 = (Get-FileHash -LiteralPath "$root/$evidence").Hash
    $closure.test.exitCode = $false
    Write-ClosureFixture
    Invoke-Check CheckClosure 'successful applicable test run'
    $closure.test.exitCode = 0
    $state.requiredGates += 'independent-review'
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    Write-ClosureFixture
    Invoke-Check CheckClosure 'passing independent review'

    $closure.blockers = @('Independent review is pending')
    Write-ClosureFixture
    Invoke-Check CheckClosure 'open blockers'
    Remove-Item -LiteralPath $reportPath, "$root/$evidence"

    Remove-Item -LiteralPath $statePath

    Invoke-Check PreviewBusiness 'Cannot validate argument' @{} '../CIR-12345'
    Invoke-Check PreviewBusiness 'Cannot validate argument' @{} "CIR-12345`n"
    Invoke-Check CheckApprovals 'Missing business approval'
    $businessDigest = & $checker PreviewBusiness $featureId -ProjectRoot $root
    Add-Content -LiteralPath "$feature/spec.business.en.md" -Value 'Trim display names.'
    $businessReference = '2026-12-08T10:15:00Z'
    $planReference = '2026-12-08T12:15:00.000+02:00'
    Invoke-Check RecordBusiness 'reviewed content changed' @{ Reference = $businessReference; ReviewedDigest = $businessDigest }
    Invoke-Check RecordBusiness '' @{ Reference = $businessReference }
    Invoke-Check CheckBusiness
    Invoke-Check CheckApprovals 'Missing plan approval'
    Invoke-Check RecordPlan '' @{ Reference = $planReference }
    Invoke-Check CheckApprovals
    $businessApproval = Get-Content -LiteralPath "$feature/approval-business.json" -Raw
    Set-Content -LiteralPath "$feature/approval-business.json" -Value $businessApproval.Replace('"User"', '"QA"')
    Invoke-Check CheckApprovals 'Invalid business approval'
    $tampered = $businessApproval | ConvertFrom-Json -AsHashtable
    $tampered.reviewedDigest = '0' * 64
    ConvertTo-Json $tampered -Depth 8 | Set-Content -LiteralPath "$feature/approval-business.json"
    Invoke-Check CheckApprovals 'Invalid business approval digest'
    $tampered.reviewedDigest = ($businessApproval | ConvertFrom-Json).reviewedDigest
    $firstInput = $tampered.inputs[0]
    $tampered.inputs[0] = [ordered]@{ sha256 = $firstInput.sha256; path = $firstInput.path }
    $tampered.reference = $businessReference
    ConvertTo-Json $tampered -Depth 8 | Set-Content -LiteralPath "$feature/approval-business.json"
    Invoke-Check CheckApprovals
    Set-Content -LiteralPath "$feature/approval-business.json" -Value $businessApproval -NoNewline
    Add-Content -LiteralPath "$feature/plan.en.md" -Value 'Handle spaces.'
    Invoke-Check CheckApprovals 'Stale plan approval'
    Invoke-Check RecordPlan '' @{ Reference = 'sample-tech-lead/2' }
    Assert-ArchivedReference 'approval-plan-history' $planReference
    Invoke-Check RecordPlan 'new approval reference' @{ Reference = $planReference }
    Add-Content -LiteralPath "$feature/spec.business.en.md" -Value 'Empty names are invalid.'
    Invoke-Check CheckApprovals 'Stale business approval'
    Invoke-Check RecordBusiness 'new approval reference' @{ Reference = $businessReference }
    Invoke-Check RecordBusiness '' @{ Reference = 'sample-user/2' }
    Assert-ArchivedReference 'approval-business-history' $businessReference
    Invoke-Check RecordBusiness 'new approval reference' @{ Reference = $businessReference }
    Invoke-Check CheckApprovals 'Stale plan approval'
    Invoke-Check RecordPlan '' @{ Reference = 'sample-tech-lead/3' }
    $englishConfig = $originalConfig.Replace('{', '{"businessApprovalLanguage":"en",')
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $englishConfig
    $englishDigest = & $checker PreviewBusiness $featureId -ProjectRoot $root
    $businessViPath = "$feature/spec.business.vi.md"
    $businessVi = 'AC-01 in Vietnamese.'
    Set-Content -LiteralPath $businessViPath -Value $businessVi
    if ((& $checker PreviewBusiness $featureId -ProjectRoot $root) -cne $englishDigest) {
        throw 'English-only approval included the Vietnamese reference.'
    }
    Invoke-Check CheckApprovals
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $originalConfig
    Invoke-Check CheckApprovals 'Stale business approval'
    $pairedDigest = & $checker PreviewBusiness $featureId -ProjectRoot $root
    Add-Content -LiteralPath $businessViPath -Value 'Vietnamese acceptance criteria updated.'
    Invoke-Check RecordBusiness 'reviewed content changed' @{ Reference = 'sample-user/3'; ReviewedDigest = $pairedDigest }
    Set-Content -LiteralPath $businessViPath -Value $businessVi
    Invoke-Check RecordBusiness '' @{ Reference = 'sample-user/3'; ReviewedDigest = $pairedDigest }
    Invoke-Check CheckApprovals 'Stale plan approval'
    Invoke-Check RecordPlan '' @{ Reference = 'sample-tech-lead/4' }
    Invoke-Check CheckApprovals

    $qaReference = '2026-12-08T10:15:00.1234567Z'
    $qa = @{ Reference = $qaReference; Evidence = "docs/features/$featureId/red.md" }
    Invoke-Check CheckTestLock 'Missing test lock'
    $testDigest = & $checker PreviewTests $featureId -ProjectRoot $root -Evidence $qa.Evidence
    Add-Content -LiteralPath "$feature/red.md" -Value 'Evidence edited after review.'
    Invoke-Check LockTests 'reviewed content changed' @{
        Reference = $qa.Reference; Evidence = $qa.Evidence; ReviewedDigest = $testDigest
    }
    Invoke-Check LockTests '' $qa
    Invoke-Check CheckTestLock
    Invoke-Check CheckTests

    # An existing lock still requires final, exact-command evidence in Standard.
    $state.requiredGates = @('diff-review')
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $statePath
    $reportPath = "$feature/verification.md"
    $closure.blockers = @()
    foreach ($artifact in $closure.artifacts) {
        $artifact.sha256 = (Get-FileHash -LiteralPath "$root/$($artifact.path)").Hash
    }
    $closure.Remove('test')
    Write-ClosureFixture
    Invoke-Check CheckClosure 'successful applicable test run'
    Set-Content -LiteralPath "$root/$evidence" -Value "Workflow-Snapshot-SHA256: $boundSnapshot"
    $closure.test = @{ command = 'run scoped tests'; exitCode = 0; evidence = @{
        path = $evidence; sha256 = (Get-FileHash -LiteralPath "$root/$evidence").Hash
    } }
    Write-ClosureFixture
    Invoke-Check CheckClosure 'exact locked command'
    $closure.test.command = 'run sample tests'
    Write-ClosureFixture
    Invoke-Check CheckClosure

    $configPath = "$root/workflow.project.json"
    $lockPath = "$feature/test-lock.json"
    $savedLockPath = "$root/default-test-lock.json"
    $commandConfig = $originalConfig | ConvertFrom-Json -AsHashtable
    $commandConfig.testCommandsByFeature = @{ 'cir-12345' = 'run other case tests' }
    $commandConfig | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $configPath
    Invoke-Check CheckTestLock
    Invoke-Check CheckClosure

    $commandConfig.testCommandsByFeature = @{ $featureId = 'run only feature tests' }
    $commandConfig | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $configPath
    Invoke-Check CheckTestLock 'Locked test scope or content changed'
    Move-Item -LiteralPath $lockPath -Destination $savedLockPath
    try {
        Invoke-Check LockTests '' @{ Reference = 'feature-command-qa'; Evidence = $qa.Evidence }
        $featureLock = Get-Content -LiteralPath $lockPath -Raw | ConvertFrom-Json -AsHashtable
        if ($featureLock.inputs.command -cne 'run only feature tests') {
            throw 'The lock must capture the exact feature test command.'
        }
        Invoke-Check CheckTestLock
        Invoke-Check CheckClosure 'exact locked command'
        $closure.test.command = 'run only feature tests'
        Write-ClosureFixture
        Invoke-Check CheckClosure

        $commandConfig.testCommandsByFeature[$featureId] = 'changed feature command'
        $commandConfig | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $configPath
        Invoke-Check CheckTestLock 'Locked test scope or content changed'
        Invoke-Check CheckClosure 'Locked test scope or content changed'
        $commandConfig.testCommandsByFeature[$featureId] = 42
        $commandConfig | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $configPath
        Invoke-Check CheckTestLock 'Configure a nonblank test command for'
        $commandConfig.testCommandsByFeature = @()
        $commandConfig | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $configPath
        Invoke-Check CheckTestLock 'Configure testCommandsByFeature as an object'
        $commandConfig = $originalConfig | ConvertFrom-Json -AsHashtable
        $commandConfig.testCommand = @('run sample tests')
        $commandConfig | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $configPath
        Invoke-Check CheckTestLock 'Configure a nonblank testCommand'
    }
    finally {
        Move-Item -LiteralPath $savedLockPath -Destination $lockPath -Force
        Set-Content -LiteralPath $configPath -Value $originalConfig
        $closure.test.command = 'run sample tests'
    }
    Remove-Item -LiteralPath $statePath, $reportPath

    # Exercise the Hard closure checks over existing approval and lock fixtures.
    # Chat IDs and command output here are placeholders for structural validation.
    Invoke-Check CheckClosure 'converge-report.md'
    $reportPath = "$feature/converge-report.md"
    $hardFiles = @('analysis.md', 'tasks.md', 'handoff-checklist.md',
        'checklist-report.md', 'handoff-converge.md', 'implementation-evidence.md')
    foreach ($file in $hardFiles) { Set-Content -LiteralPath "$feature/$file" -Value 'fixture' }
    Set-Content -LiteralPath "$feature/checklist-report.md" -Value 'Status: PASS'
    @('```json workflow-scope', '["tests/name.test.ps1"]', '```') | Add-Content -LiteralPath "$feature/tasks.md"
    $closure = @{
        status = 'pass'; blockers = @(); round = 3
        snapshot = @(@{ path = $source; sha256 = (Get-FileHash -LiteralPath "$root/$source").Hash })
        checklistChat = 'qa-chat'; convergeChat = 'main-chat'; coordinatorChat = 'main-chat'; authorChat = 'fixing-chat'
        artifacts = @(foreach ($file in ($hardFiles + @('spec.business.en.md', 'spec.technical.en.md', 'plan.en.md'))) {
            @{ path = "docs/features/$featureId/$file"; sha256 = (Get-FileHash -LiteralPath "$feature/$file").Hash }
        })
        test = @{ command = 'run sample tests'; exitCode = 0; evidence = @{
            path = "docs/features/$featureId/implementation-evidence.md"
            sha256 = (Get-FileHash -LiteralPath "$feature/implementation-evidence.md").Hash
        } }
    }
    function Write-HardClosureFixture {
        @("Status: $($closure.status.ToUpperInvariant())", '', '```json workflow-closure', (ConvertTo-Json $closure -Depth 8), '```') |
            Set-Content -LiteralPath $reportPath
        Copy-Item -LiteralPath $reportPath -Destination "$feature/converge-round-3.md"
    }
    Set-Content -LiteralPath "$feature/converge-round-1.md" -Value 'FAIL'
    Set-Content -LiteralPath "$feature/converge-round-2.md" -Value 'FAIL'
    Write-HardClosureFixture
    $boundSnapshot = & $checker PreviewSnapshot $featureId -ProjectRoot $root -Evidence "docs/features/$featureId/converge-report.md"
    Add-Content -LiteralPath "$feature/implementation-evidence.md" -Value "Workflow-Snapshot-SHA256: $boundSnapshot"
    $implementationHash = (Get-FileHash -LiteralPath "$feature/implementation-evidence.md").Hash
    $closure.test.evidence.sha256 = $implementationHash
    $closure.artifacts.Where({ $_.path -eq "docs/features/$featureId/implementation-evidence.md" })[0].sha256 = $implementationHash
    Write-HardClosureFixture
    Invoke-Check CheckClosure 'distinct fresh project chat'
    $closure.convergeChat = $closure.authorChat
    Write-HardClosureFixture
    Invoke-Check CheckClosure 'distinct fresh project chat'
    $closure.convergeChat = 'review-chat'
    $closure.status = 'fail'
    Write-HardClosureFixture
    Invoke-Check CheckClosure 'invalid verdict'
    $closure.status = 'pass'
    Write-HardClosureFixture
    Invoke-Check CheckClosure 'Missing exact Git target'
    $closure.reviewTarget = @{ kind = 'snapshot' }
    foreach ($side in @('before', 'after')) {
        $manifestPath = "docs/features/$featureId/$side.manifest.json"
        $manifestPaths = if ($side -eq 'before') { @(@{ path = $source; sha256 = '0' * 64 }) } else { $closure.snapshot }
        @{ featureId = $featureId; paths = @($manifestPaths) } | ConvertTo-Json -Depth 8 |
            Set-Content -LiteralPath "$root/$manifestPath"
        $closure.reviewTarget[$side] = @{ path = $manifestPath; sha256 = (Get-FileHash -LiteralPath "$root/$manifestPath").Hash }
    }
    Write-HardClosureFixture
    Set-Content -LiteralPath "$feature/converge-round-1-fix-evidence.en.md" -Value 'Supporting evidence'
    Invoke-Check CheckClosure
    $afterPath = $closure.reviewTarget.after.path
    $afterHash = $closure.reviewTarget.after.sha256
    $closure.reviewTarget.after.sha256 = $true
    Write-HardClosureFixture
    Invoke-Check CheckClosure 'stale Hard review manifest'
    $closure.reviewTarget.after.sha256 = $afterHash
    Write-HardClosureFixture
    Add-Content -LiteralPath "$root/$afterPath" -Value ' '
    Invoke-Check CheckClosure 'stale Hard review manifest'
    @{ featureId = $featureId; paths = @(@{ path = $source; sha256 = $null }) } | ConvertTo-Json -Depth 8 |
        Set-Content -LiteralPath "$root/$afterPath"
    $closure.reviewTarget.after.sha256 = (Get-FileHash -LiteralPath "$root/$afterPath").Hash
    Write-HardClosureFixture
    Invoke-Check CheckClosure 'after manifest does not match the tested snapshot'

    if (Get-Command git -CommandType Application -ErrorAction SilentlyContinue) {
        git -C $root init --quiet
        if ($LASTEXITCODE -ne 0) { throw 'Could not initialize Hard closure Git fixture.' }
        foreach ($change in @('base', 'fix')) {
            Set-Content -LiteralPath "$root/$source" -Value "$change test contents"
            git -C $root add -- $source
            if ($LASTEXITCODE -ne 0) { throw "Could not stage Hard closure Git fixture $change." }
            git -C $root -c user.name=Workflow -c user.email=workflow@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null commit --quiet -m $change
            if ($LASTEXITCODE -ne 0) { throw "Could not create Hard closure Git fixture $change." }
        }
        Set-Content -LiteralPath "$root/$source" -Value 'assert name'
        $closure.reviewTarget = @{ kind = 'commit'; revision = (git -C $root rev-parse HEAD) }
        Write-HardClosureFixture
        Invoke-Check CheckClosure 'differs from the reviewed fix commit'
        git -C $root add -- $source
        if ($LASTEXITCODE -ne 0) { throw 'Could not stage the tested Git fixture.' }
        git -C $root -c user.name=Workflow -c user.email=workflow@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null commit --quiet -m tested-fix
        if ($LASTEXITCODE -ne 0) { throw 'Could not commit the tested Git fixture.' }
        $closure.reviewTarget.revision = (git -C $root rev-parse HEAD)
        Write-HardClosureFixture
        Invoke-Check CheckClosure
        $reviewRevision = $closure.reviewTarget.revision
        $closure.reviewTarget.revision = '0' * $reviewRevision.Length
        Write-HardClosureFixture
        Invoke-Check CheckClosure 'different Git revision'
        $closure.reviewTarget.revision = $reviewRevision
        Write-HardClosureFixture
        Add-Content -LiteralPath "$feature/checklist-report.md" -Value 'Checklist changed after review'
        Invoke-Check CheckClosure 'Stale closure snapshot'
    }
    else {
        Write-Output 'SKIP Hard Git fixture because Git is unavailable'
    }
    Set-Content -LiteralPath "$feature/converge-round-4.md" -Value 'Unexpected round'
    Invoke-Check CheckClosure 'complete round history'
    Remove-Item -LiteralPath "$feature/converge-round-4.md"

    Remove-Item -LiteralPath $businessViPath
    Invoke-Check CheckTestLock 'Stale business approval'
    Set-Content -LiteralPath $businessViPath -Value $businessVi
    $lockPath = "$feature/test-lock.json"
    $lock = Get-Content -LiteralPath $lockPath -Raw
    $tampered = $lock | ConvertFrom-Json -AsHashtable
    $tampered.reviewedDigest = '0' * 64
    ConvertTo-Json $tampered -Depth 8 | Set-Content -LiteralPath $lockPath
    Invoke-Check CheckTests 'Invalid QA test lock digest'
    Set-Content -LiteralPath $lockPath -Value $lock -NoNewline
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $originalConfig.Replace('"tests"', '"tests/"')
    Invoke-Check CheckTestLock
    $cacheDirectories = @('bin', 'obj', 'TestResults', 'node_modules', '__pycache__', '.pytest_cache')
    New-Item -ItemType Directory -Path "$tests/nested" | Out-Null
    foreach ($directory in $cacheDirectories) {
        $cache = Join-Path "$tests/nested" $directory
        New-Item -ItemType Directory -Path $cache | Out-Null
        Set-Content -LiteralPath "$cache/generated.txt" -Value 'generated'
    }
    Set-Content -LiteralPath "$tests/nested/bin/generated.txt" -Value 'regenerated'
    Invoke-Check CheckTestLock
    Write-Output 'PASS a trailing slash and generated caches leave the test lock valid'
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
    Assert-ArchivedReference 'test-lock-history' $qaReference
    if (@(Get-ChildItem -LiteralPath "$feature/test-lock-history" -File).Count -ne 1) {
        throw 'The prior lock was not preserved.'
    }
    $qa.Reference = $qaReference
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
    Set-Content -LiteralPath "$root/workflow.project.json" -Value '{"testCommand":"run sample tests","testPaths":["tests//nested"]}'
    Invoke-Check CheckTestLock 'project-relative path'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value '{"testCommand":"run sample tests","testPaths":["tests"],"testExclude":"bin"}'
    Invoke-Check CheckTestLock 'Configure testExclude as an array'

    New-Item -ItemType Directory -Path "$tests/bin" | Out-Null
    Set-Content -LiteralPath "$tests/bin/generated.txt" -Value 'same leaf directory outside custom exclusion'
    Set-Content -LiteralPath "$tests/nested/bin/fixture.dat" -Value 'reviewable fixture in ignored directory'
    $customConfig = '{"testCommand":"run sample tests","testPaths":["tests/","tests/nested/bin/fixture.dat"],"testExclude":["tests/nested/bin/"]}'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $customConfig
    $qa.Reference = 'sample-qa/3'
    Invoke-Check LockTests '' $qa
    Add-Content -LiteralPath "$tests/nested/bin/generated.txt" -Value 'updated output'
    Invoke-Check CheckTestLock
    Add-Content -LiteralPath "$tests/bin/generated.txt" -Value 'outside configured exclusion'
    Invoke-Check CheckTestLock 'Locked test scope or content changed'
    Set-Content -LiteralPath "$tests/bin/generated.txt" -Value 'same leaf directory outside custom exclusion'
    Add-Content -LiteralPath "$tests/nested/bin/fixture.dat" -Value 'fixture edit'
    Invoke-Check CheckTestLock 'Locked test scope or content changed'
    Set-Content -LiteralPath "$tests/nested/bin/fixture.dat" -Value 'reviewable fixture in ignored directory'
    Set-Content -LiteralPath "$root/workflow.project.json" -Value $customConfig.Replace('["tests/nested/bin/"]', '[]')
    Invoke-Check CheckTestLock 'Locked test scope or content changed'
    $qa.Reference = 'sample-qa/4'
    Invoke-Check LockTests '' $qa
    Add-Content -LiteralPath "$tests/nested/bin/generated.txt" -Value 'updated with exclusions disabled'
    Invoke-Check CheckTestLock 'Locked test scope or content changed'
    Write-Output 'PASS custom exclusions are scoped and explicit fixture paths remain locked'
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
