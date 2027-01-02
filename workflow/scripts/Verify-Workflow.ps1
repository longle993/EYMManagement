#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('PreviewBusiness', 'RecordBusiness', 'PreviewPlan', 'RecordPlan', 'CheckApprovals', 'PreviewTests', 'LockTests', 'CheckTestLock', 'CheckTests', 'CheckBusiness', 'CheckMode', 'CheckClosure', 'PreviewSnapshot')]
    [string]$Action,

    [Parameter(Mandatory)]
    [ValidatePattern('\A[A-Za-z0-9][A-Za-z0-9-]*\z', Options = 'None')]
    [string]$FeatureId,

    [string]$ProjectRoot = (Join-Path $PSScriptRoot '../..'),
    [string]$Reference,
    [string]$ReviewedDigest,
    [string]$Evidence,
    [string]$Reason
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProjectRoot).ProviderPath
$feature = "docs/features/$FeatureId"
if ($Action -eq 'CheckTests') { $Action = 'CheckTestLock' }

function Assert-ProjectPathFormat([string]$RelativePath) {
    if ([string]::IsNullOrWhiteSpace($RelativePath) -or $RelativePath -match '\\|:|(^|/)(\.{1,2})?(/|$)') {
        throw "Expected a project-relative path with forward slashes: $RelativePath"
    }
}

function Assert-EnglishWorkflowPath([string]$RelativePath) {
    if ($RelativePath -match '(?i)(?:\.vi\.(?:md|html)|(?:^|/)vi\.md)$') {
        throw "Use English workflow evidence: $RelativePath"
    }
}

function Resolve-ProjectPath([string]$RelativePath) {
    Assert-ProjectPathFormat $RelativePath
    $path = $root
    foreach ($segment in ($RelativePath -split '/')) {
        $path = Join-Path $path $segment
        if ((Test-Path -LiteralPath $path) -and (Get-Item -LiteralPath $path -Force).LinkType) {
            throw "Linked paths cannot be verified: $RelativePath"
        }
    }
    $path
}

function Get-Fingerprint([string]$RelativePath) {
    $path = Resolve-ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing input: $RelativePath" }
    [ordered]@{ path = $RelativePath; sha256 = (Get-FileHash -LiteralPath $path).Hash }
}

function Read-Record([string]$RelativePath, [string]$MissingMessage) {
    $path = Resolve-ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw $MissingMessage }
    ConvertFrom-WorkflowJson (Get-Content -LiteralPath $path -Raw)
}

function ConvertFrom-WorkflowJson([string]$Json) {
    if ((Get-Command ConvertFrom-Json).Parameters.ContainsKey('DateKind')) {
        return ConvertFrom-Json -InputObject $Json -AsHashtable -DateKind String -NoEnumerate
    }

    # PowerShell 7.0 through 7.4 do not offer -DateKind String.
    $document = [System.Text.Json.JsonDocument]::Parse($Json)
    try {
        $parsed = ConvertFrom-RecordElement $document.RootElement
        Write-Output -NoEnumerate $parsed
    }
    finally { $document.Dispose() }
}

function ConvertFrom-RecordElement([System.Text.Json.JsonElement]$Element) {
    switch ($Element.ValueKind) {
        Object {
            $record = [hashtable]::new([StringComparer]::Ordinal)
            foreach ($property in $Element.EnumerateObject()) {
                $record[$property.Name] = ConvertFrom-RecordElement $property.Value
            }
            return $record
        }
        Array {
            return ,@(foreach ($item in $Element.EnumerateArray()) { ConvertFrom-RecordElement $item })
        }
        String { return $Element.GetString() }
        default { return ConvertFrom-Json -InputObject $Element.GetRawText() }
    }
}

function ConvertTo-StableValue($Value) {
    if ($Value -is [System.Collections.IDictionary]) {
        $result = [ordered]@{}
        [string[]]$keys = @($Value.Keys)
        [Array]::Sort($keys, [StringComparer]::Ordinal)
        foreach ($key in $keys) {
            $result[$key] = ConvertTo-StableValue $Value[$key]
        }
        return $result
    }
    if ($Value -is [array]) {
        return ,@(foreach ($item in $Value) { ConvertTo-StableValue $item })
    }
    return $Value
}

function ConvertTo-CanonicalJson($Value) {
    ConvertTo-Json -InputObject (ConvertTo-StableValue $Value) -Depth 12 -Compress
}

function Get-CandidateDigest($Value) {
    $json = ConvertTo-CanonicalJson $Value
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($json))).Replace('-', '')
    }
    finally { $sha.Dispose() }
}

function Assert-ReviewedDigest($Value) {
    if ($ReviewedDigest -notmatch '^[a-fA-F0-9]{64}$' -or $ReviewedDigest -ne (Get-CandidateDigest $Value)) {
        throw 'The reviewed content changed or -ReviewedDigest is missing. Preview and request approval for the exact candidate.'
    }
}

function Write-Record([string]$RelativePath, $Value) {
    $path = Resolve-ProjectPath $RelativePath
    $temporary = "$path.$([guid]::NewGuid()).tmp"
    try {
        [IO.File]::WriteAllText($temporary, (ConvertTo-Json -InputObject $Value -Depth 12) + "`n")
        [IO.File]::Move($temporary, $path, $true)
    }
    finally {
        if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
    }
}

function Save-PreviousRecord([string]$RecordPath, [string]$History, [string]$ReferenceError) {
    if (-not (Test-Path -LiteralPath (Resolve-ProjectPath $RecordPath))) { return }
    $previous = Read-Record $RecordPath 'Missing previous record.'
    if ($previous.reference -eq $Reference) { throw $ReferenceError }
    $historyPath = Resolve-ProjectPath $History
    [IO.Directory]::CreateDirectory($historyPath) | Out-Null
    $referenceHash = Get-CandidateDigest $Reference.ToUpperInvariant()
    if (Test-Path -LiteralPath (Resolve-ProjectPath "$History/$referenceHash.json")) { throw $ReferenceError }
    $previousReferenceHash = Get-CandidateDigest $previous.reference.ToUpperInvariant()
    Write-Record "$History/$previousReferenceHash.json" $previous
}

function Get-ApprovalInputs([string]$Stage) {
    Get-Fingerprint "$feature/spec.business.en.md"
    $configPath = 'workflow.project.json'
    if (Test-Path -LiteralPath (Resolve-ProjectPath $configPath) -PathType Leaf) {
        $config = Read-Record $configPath 'Missing workflow.project.json.'
    }
    if ($config.businessApprovalLanguage -cne 'en') {
        $businessVi = "$feature/spec.business.vi.md"
        if (Test-Path -LiteralPath (Resolve-ProjectPath $businessVi)) {
            Get-Fingerprint $businessVi
        }
    }
    if ($Stage -eq 'plan') {
        Get-Fingerprint "$feature/spec.technical.en.md"
        Get-Fingerprint "$feature/plan.en.md"
    }
}

function Assert-Approval([string]$Stage) {
    $record = Read-Record "$feature/approval-$Stage.json" "Missing $Stage approval."
    $approver = if ($Stage -eq 'business') { 'User' } else { 'Tech Lead' }
    if ($record.reference -isnot [string] -or [string]::IsNullOrWhiteSpace($record.reference) -or
        $record.stage -isnot [string] -or $record.stage -cne $Stage -or
        $record.featureId -isnot [string] -or $record.featureId -cne $FeatureId -or
        $record.approver -isnot [string] -or $record.approver -cne $approver) {
        throw "Invalid $Stage approval."
    }
    if (-not (Test-Sha256 $record.reviewedDigest) -or $record.reviewedDigest -cne (Get-CandidateDigest $record.inputs)) {
        throw "Invalid $Stage approval digest."
    }
    $current = @(Get-ApprovalInputs $Stage)
    if ((ConvertTo-CanonicalJson $record.inputs) -cne (ConvertTo-CanonicalJson $current)) {
        throw "Stale $Stage approval."
    }
}

function Get-TestExclusions($Config) {
    if (-not $Config.ContainsKey('testExclude')) {
        return 'bin', 'obj', 'TestResults', 'node_modules', '__pycache__', '.pytest_cache'
    }
    if ($Config.testExclude -isnot [array]) {
        throw 'Configure testExclude as an array of directory names or project-relative directory paths.'
    }
    foreach ($entry in $Config.testExclude) {
        if ($entry -isnot [string]) {
            throw 'Configure testExclude as an array of directory names or project-relative directory paths.'
        }
        $directory = $entry -replace '/\z', ''
        Assert-ProjectPathFormat $directory
        $directory
    }
}

function Get-TestFiles([string]$Directory, [System.Collections.Generic.HashSet[string]]$ExcludedDirectories) {
    foreach ($entry in (Get-ChildItem -LiteralPath $Directory -Force)) {
        $relativePath = [IO.Path]::GetRelativePath($root, $entry.FullName).Replace('\', '/')
        if ($entry.PSIsContainer -and
            ($ExcludedDirectories.Contains($entry.Name) -or $ExcludedDirectories.Contains($relativePath))) {
            continue
        }
        if ($entry.LinkType) { throw "Linked paths cannot be verified: $($entry.FullName)" }
        if ($entry.PSIsContainer) { Get-TestFiles $entry.FullName $ExcludedDirectories }
        else { $relativePath }
    }
}

function Get-TestCommand($Config) {
    if ($Config.ContainsKey('testCommandsByFeature')) {
        $overrides = $Config.testCommandsByFeature
        if ($overrides -isnot [System.Collections.IDictionary]) {
            throw 'Configure testCommandsByFeature as an object keyed by exact feature IDs.'
        }
        if ($overrides.Contains($FeatureId)) {
            $command = $overrides[$FeatureId]
            if ($command -isnot [string] -or [string]::IsNullOrWhiteSpace($command)) {
                throw "Configure a nonblank test command for '$FeatureId' in testCommandsByFeature."
            }
            return $command
        }
    }
    $command = $Config.testCommand
    if ($command -isnot [string] -or [string]::IsNullOrWhiteSpace($command)) {
        throw 'Configure a nonblank testCommand in workflow.project.json.'
    }
    $command
}

function Get-TestInputs([switch]$LegacyLock) {
    $config = Read-Record 'workflow.project.json' 'Missing workflow.project.json.'
    $command = Get-TestCommand $config
    $testPaths = $config.testPaths
    $testPathsSetting = 'testPaths'
    if ($config.ContainsKey('testPathsByFeature')) {
        $overrides = $config.testPathsByFeature
        if ($overrides -isnot [System.Collections.IDictionary]) {
            throw 'Configure testPathsByFeature as an object keyed by exact feature IDs.'
        }
        if ($overrides.Contains($FeatureId)) {
            $testPaths = $overrides[$FeatureId]
            $testPathsSetting = "testPathsByFeature['$FeatureId']"
        }
    }
    if ($testPaths -isnot [array] -or $testPaths.Count -eq 0) {
        throw "Configure at least one $testPathsSetting entry in workflow.project.json."
    }

    $excludedDirectories = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    if ($LegacyLock) {
        if ($config.ContainsKey('testExclude')) {
            throw 'The QA test lock predates testExclude configuration. Return to Test.'
        }
    }
    else {
        foreach ($directory in (Get-TestExclusions $config)) {
            $null = $excludedDirectories.Add($directory)
        }
    }

    $configuredPaths = foreach ($scope in $testPaths) {
        if ($scope -isnot [string]) { throw "Configure $testPathsSetting as an array of project-relative paths." }
        $scope -replace '/\z', ''
    }
    $scopes = @(foreach ($scope in (Get-UniquePaths $configuredPaths)) {
        $path = Resolve-ProjectPath $scope
        $kind = if (Test-Path -LiteralPath $path -PathType Leaf) { 'file' }
            elseif (Test-Path -LiteralPath $path -PathType Container) { 'directory' }
            else { 'missing' }
        [ordered]@{ path = $scope; kind = $kind }
    })
    $paths = @(foreach ($scope in $scopes) {
        if ($scope.kind -eq 'file') {
            $scope.path
        }
        elseif ($scope.kind -eq 'directory') {
            Get-TestFiles (Resolve-ProjectPath $scope.path) $excludedDirectories
        }
    })
    $inputs = [ordered]@{
        command = $command
        scopes = $scopes
        files = @(Get-UniquePaths $paths | ForEach-Object { Get-Fingerprint $_ })
    }
    if (-not $LegacyLock) {
        $inputs.excludedDirectories = @(Get-UniquePaths @($excludedDirectories))
    }
    $inputs
}

function Get-UniquePaths([string[]]$Paths) {
    $unique = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($path in $Paths) { $null = $unique.Add($path) }
    [string[]]$ordered = @($unique)
    [Array]::Sort($ordered, [StringComparer]::Ordinal)
    $ordered
}

function Get-TestCandidate {
    Assert-Approval 'business'
    Assert-Approval 'plan'
    Assert-EnglishWorkflowPath $Evidence
    $reviewedEvidence = Get-Fingerprint $Evidence
    $inputs = Get-TestInputs
    if ($inputs.files.Count -eq 0) { throw 'Test scope must contain at least one file.' }
    foreach ($scope in $inputs.scopes) {
        if ($scope.kind -eq 'missing') { throw "Missing configured test path: $($scope.path)" }
    }
    [ordered]@{
        evidence = $reviewedEvidence
        documents = @(Get-ApprovalInputs 'plan')
        inputs = $inputs
    }
}

function Get-WorkflowMode([switch]$IncludeState) {
    $path = Resolve-ProjectPath "$feature/workflow.json"
    if (-not (Test-Path -LiteralPath $path)) {
        if (-not (Test-Path -LiteralPath (Resolve-ProjectPath $feature) -PathType Container)) {
            throw 'Missing feature directory. Route new work before recording state.'
        }
        return [ordered]@{ mode = 'hard'; legacy = $true }
    }
    $state = Read-Record "$feature/workflow.json" 'Missing workflow state.'
    $order = @('fast', 'standard', 'hard')
    $phases = @{
        fast = @('inspect', 'implement', 'verify')
        standard = @('specify', 'plan', 'build', 'verify')
        hard = @('specify', 'clarify', 'plan', 'analyze', 'tasks', 'checklist', 'test', 'implement', 'converge')
    }
    if ($state -isnot [System.Collections.IDictionary] -or
        ($state.schemaVersion -isnot [long] -and $state.schemaVersion -isnot [int]) -or $state.schemaVersion -ne 2 -or
        $state.featureId -isnot [string] -or $state.featureId -cne $FeatureId -or
        $state.mode -isnot [string] -or $state.mode -cnotin $order) {
        throw 'Invalid workflow schema, feature ID, or mode.'
    }
    if ($state.phase -isnot [string] -or $state.phase -cnotin $phases[$state.mode] -or
        $state.status -isnot [string] -or $state.status -cnotin @('in_progress', 'pass', 'fail', 'blocked')) {
        throw 'Invalid workflow phase or status.'
    }
    if ($state.routing -isnot [System.Collections.IDictionary] -or
        $state.routing.reason -isnot [string] -or [string]::IsNullOrWhiteSpace($state.routing.reason) -or
        $state.routing.scope -isnot [string] -or [string]::IsNullOrWhiteSpace($state.routing.scope) -or
        $state.routing.risks -isnot [array] -or $state.routing.hardTriggers -isnot [array] -or
        $state.requiredGates -isnot [array] -or $state.escalationHistory -isnot [array]) {
        throw 'Invalid routing or escalation history.'
    }
    if ($state.mode -cne 'hard' -and $state.routing.hardTriggers.Count) {
        throw 'Recorded Hard triggers require Hard mode.'
    }
    $gateNames = @('acceptance', 'diff-review', 'tests', 'business-approval', 'plan-approval', 'test-lock', 'independent-review')
    $gates = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($gate in $state.requiredGates) {
        if ($gate -isnot [string] -or $gate -cnotin $gateNames -or -not $gates.Add($gate)) {
            throw 'Invalid or duplicate required gate.'
        }
    }
    $prior = $null
    foreach ($event in $state.escalationHistory) {
        if ($event -isnot [System.Collections.IDictionary] -or
            $event.from -isnot [string] -or $event.to -isnot [string] -or $event.returnPhase -isnot [string] -or
            $event.from -cnotin $order -or $event.to -cnotin $order -or
            [array]::IndexOf($order, $event.from) -ge [array]::IndexOf($order, $event.to) -or
            $event.returnPhase -cnotin $phases[$event.to] -or $event.affectedGates -isnot [array] -or
            ($prior -and $event.from -cne $prior) -or
            $event.reason -isnot [string] -or [string]::IsNullOrWhiteSpace($event.reason)) {
            throw 'Invalid escalation history. Only continuous upward transitions are supported.'
        }
        $prior = $event.to
    }
    if ($prior -and $prior -cne $state.mode) {
        throw 'Recorded escalation does not end in the current mode.'
    }
    if ($state.mode -cne 'hard') {
        $hardArtifacts = Get-ChildItem -LiteralPath (Resolve-ProjectPath $feature) -Force |
            Where-Object Name -Match '^(handoff-(checklist|converge)(-round-\d+)?|checklist-report(-round-\d+)?|converge-report|converge-round-\d+)\.md$'
        if ($hardArtifacts) { throw 'Existing Hard review artifacts prohibit a lighter mode.' }
    }
    if ($IncludeState) { return $state }
    [ordered]@{ mode = $state.mode; phase = $state.phase; legacy = $false }
}

function Assert-TestLock([switch]$IncludeCommand) {
    Assert-Approval 'business'
    Assert-Approval 'plan'
    $lock = Read-Record $lockPath 'Missing test lock.'
    if ($lock.featureId -isnot [string] -or $lock.featureId -cne $FeatureId -or
        $lock.approver -isnot [string] -or $lock.approver -cne 'QA' -or
        $lock.reference -isnot [string] -or [string]::IsNullOrWhiteSpace($lock.reference)) {
        throw 'Invalid QA test lock.'
    }
    $recorded = @{ evidence = $lock.evidence; documents = $lock.documents; inputs = $lock.inputs }
    if (-not (Test-Sha256 $lock.reviewedDigest) -or $lock.reviewedDigest -cne (Get-CandidateDigest $recorded)) {
        throw 'Invalid QA test lock digest.'
    }
    if ((ConvertTo-CanonicalJson $lock.documents) -cne (ConvertTo-CanonicalJson @(Get-ApprovalInputs 'plan'))) {
        throw 'The QA test lock refers to different approved documents. Return to Test.'
    }
    Assert-EnglishWorkflowPath $lock.evidence.path
    if (-not (Test-Sha256 $lock.evidence.sha256) -or $lock.evidence.sha256 -cne (Get-Fingerprint $lock.evidence.path).sha256) {
        throw 'The evidence attached to the QA test lock changed.'
    }
    $legacyLock = -not $lock.inputs.ContainsKey('excludedDirectories')
    if ((ConvertTo-CanonicalJson $lock.inputs) -cne (ConvertTo-CanonicalJson (Get-TestInputs -LegacyLock:$legacyLock))) {
        throw 'Locked test scope or content changed. Return to Test.'
    }
    if ($IncludeCommand) { $lock.inputs.command }
}

function Test-Sha256($Value) {
    $Value -is [string] -and $Value -cmatch '\A[0-9A-F]{64}\z'
}

function Assert-ClosureSnapshot($Snapshot, [string[]]$RequiredPaths) {
    if ($Snapshot -isnot [array] -or -not $Snapshot.Count) { throw 'Missing closure snapshot.' }
    $paths = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $Snapshot) {
        if ($entry -isnot [System.Collections.IDictionary] -or -not $entry.Contains('sha256') -or
            $entry.path -isnot [string] -or -not $paths.Add($entry.path)) {
            throw 'Invalid or duplicate closure snapshot path.'
        }
        if ($null -eq $entry.sha256 -and $entry.path -cnotin $RequiredPaths) {
            if (Test-Path -LiteralPath (Resolve-ProjectPath $entry.path)) {
                throw "Stale closure snapshot: expected absence at $($entry.path)."
            }
        }
        elseif (-not (Test-Sha256 $entry.sha256) -or $entry.sha256 -cne (Get-Fingerprint $entry.path).sha256) {
            throw "Stale closure snapshot: $($entry.path)."
        }
    }
    foreach ($path in $RequiredPaths) {
        if ($path -cnotin $Snapshot.path) { throw "Missing required closure snapshot path: $path." }
    }
}

function Read-WorkflowBlock([string]$Path, [string]$Name) {
    Assert-EnglishWorkflowPath $Path
    Get-Fingerprint $Path | Out-Null
    $markdown = Get-Content -LiteralPath (Resolve-ProjectPath $Path) -Raw
    $pattern = '(?ms)^```json ' + [regex]::Escape($Name) + '\r?\n(.*?)^```[ \t]*\r?$'
    $blocks = [regex]::Matches($markdown, $pattern)
    if ($blocks.Count -ne 1) { throw "Expected one $Name evidence block in $Path." }
    ConvertFrom-WorkflowJson $blocks[0].Groups[1].Value
}

function Assert-EvidenceSnapshot($Evidence, [string]$Digest, [string]$Label) {
    Assert-EnglishWorkflowPath $Evidence.path
    if ($Evidence -isnot [System.Collections.IDictionary] -or $Evidence.path -isnot [string] -or
        -not (Test-Sha256 $Evidence.sha256) -or
        $Evidence.sha256 -cne (Get-Fingerprint $Evidence.path).sha256) {
        throw "Stale $Label evidence."
    }
    $content = Get-Content -LiteralPath (Resolve-ProjectPath $Evidence.path) -Raw
    $markers = [regex]::Matches($content, '(?m)^Workflow-Snapshot-SHA256: ([0-9A-Fa-f]{64})\s*$')
    if ($markers.Count -ne 1 -or $markers[0].Groups[1].Value -cne $Digest) {
        throw "$Label evidence is not bound to the closure snapshot."
    }
}

function Assert-ReviewManifest($Evidence, $Snapshot, [switch]$Tested) {
    Assert-EnglishWorkflowPath $Evidence.path
    if ($Evidence -isnot [System.Collections.IDictionary] -or $Evidence.path -isnot [string] -or
        -not $Evidence.path.StartsWith("$feature/", [StringComparison]::Ordinal) -or
        -not (Test-Sha256 $Evidence.sha256) -or
        $Evidence.sha256 -cne (Get-Fingerprint $Evidence.path).sha256) {
        throw 'Missing or stale Hard review manifest.'
    }
    $manifest = Read-Record $Evidence.path 'Missing Hard review manifest.'
    if ($manifest.featureId -isnot [string] -or $manifest.featureId -cne $FeatureId -or $manifest.paths -isnot [array] -or
        $manifest.paths.Count -ne $Snapshot.Count) {
        throw 'Hard review manifest does not match the authorized scope.'
    }
    $remaining = [System.Collections.Generic.Dictionary[string, object]]::new([StringComparer]::Ordinal)
    foreach ($entry in $Snapshot) { $remaining.Add($entry.path, $entry.sha256) }
    foreach ($entry in $manifest.paths) {
        if ($entry -isnot [System.Collections.IDictionary] -or $entry.path -isnot [string] -or
            -not $remaining.ContainsKey($entry.path) -or -not $entry.Contains('sha256') -or
            ($null -ne $entry.sha256 -and -not (Test-Sha256 $entry.sha256))) {
            throw 'Hard review manifest has an invalid entry or path outside the authorized scope.'
        }
        if ($Tested -and $entry.sha256 -cne $remaining[$entry.path]) {
            throw 'Hard review after manifest does not match the tested snapshot.'
        }
        $null = $remaining.Remove($entry.path)
    }
}

function Assert-HardReviewTarget($Target, [int]$Round, $Snapshot) {
    if ($Target -is [System.Collections.IDictionary] -and $Target.kind -is [string] -and $Target.kind -ceq 'snapshot') {
        if ($Target.before.path -eq $Target.after.path) { throw 'Use distinct before and after Hard review manifests.' }
        Assert-ReviewManifest $Target.before $Snapshot
        Assert-ReviewManifest $Target.after $Snapshot -Tested
        return
    }

    $kind = if ($Round -eq 1) { 'uncommitted' } else { 'commit' }
    if ($Target -isnot [System.Collections.IDictionary] -or $Target.kind -isnot [string] -or $Target.kind -cne $kind -or
        $Target.revision -isnot [string] -or $Target.revision -cnotmatch '\A(?:[0-9a-f]{40}|[0-9a-f]{64})\z') {
        throw 'Missing exact Git target or fingerprinted Hard review snapshots.'
    }
    $git = Get-Command git -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $git) { throw 'Git is required to verify the selected Hard review target.' }
    $head = & $git.Source -C $root rev-parse --verify HEAD 2>$null
    if ($LASTEXITCODE -ne 0 -or $head -cne $Target.revision) {
        throw 'Hard closure reviewed a different Git revision or HEAD is unavailable.'
    }
    if ($kind -eq 'commit') {
        & $git.Source -C $root rev-parse --verify 'HEAD^' 2>$null | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'The reviewed fix commit has no available parent.' }
        $paths = @($Snapshot.path)
        & $git.Source -C $root --literal-pathspecs diff --quiet HEAD -- @paths
        if ($LASTEXITCODE -ne 0) { throw 'The tested snapshot differs from the reviewed fix commit.' }
        foreach ($entry in $Snapshot) {
            if ($null -eq $entry.sha256) { continue }
            & $git.Source -C $root cat-file -e "HEAD:$($entry.path)" 2>$null
            if ($LASTEXITCODE -ne 0) { throw 'The tested snapshot includes a file absent from the reviewed fix commit.' }
        }
    }
}

function Assert-Closure {
    $state = Get-WorkflowMode -IncludeState
    $hard = $state.mode -ceq 'hard'
    if ($state.mode -ceq 'fast') { throw 'Record Fast closure in its ticket, PR or execution summary.' }
    $phase = if ($hard) { 'converge' } else { 'verify' }
    if (-not $state.legacy -and $state.phase -cne $phase) { throw "Closure requires phase $phase." }
    $report = if ($hard) { 'converge-report.md' } else { 'verification.md' }
    $reportPath = "$feature/$report"
    $reportFingerprint = Get-Fingerprint $reportPath
    $record = Read-WorkflowBlock $reportPath 'workflow-closure'
    $markdown = Get-Content -LiteralPath (Resolve-ProjectPath $reportPath) -Raw
    $verdicts = [regex]::Matches($markdown, '(?im)^Status:[ \t]*(\w+)\s*$')
    if ($record -isnot [System.Collections.IDictionary] -or $record.status -isnot [string] -or
        $record.status -cne 'pass' -or $state.status -cin @('fail', 'blocked') -or
        $record.blockers -isnot [array] -or $record.blockers.Count) {
        throw 'Closure has an invalid verdict or open blockers.'
    }
    if (($hard -and $verdicts.Count -ne 1) -or $verdicts.Count -gt 1 -or
        ($verdicts.Count -eq 1 -and $verdicts[0].Groups[1].Value -ne $record.status)) {
        throw 'Closure report has missing or conflicting verdicts.'
    }

    $requiredPaths = @("$feature/spec.business.en.md", "$feature/plan.en.md")
    if ($hard) {
        $requiredPaths += @('spec.technical.en.md',
            'analysis.md', 'tasks.md', 'handoff-checklist.md', 'checklist-report.md', 'handoff-converge.md',
            'implementation-evidence.md') | ForEach-Object { "$feature/$_" }
        if (($record.round -isnot [long] -and $record.round -isnot [int]) -or $record.round -cnotin @(1, 2, 3)) {
            throw 'Hard closure requires a Converge round from 1 through 3.'
        }
        $rounds = @(Get-ChildItem -LiteralPath (Resolve-ProjectPath $feature) -File -Filter 'converge-round-*.md' |
            Where-Object Name -Match '^converge-round-\d+\.md$')
        if ($rounds.Count -ne $record.round -or
            $reportFingerprint.sha256 -cne (Get-Fingerprint "$feature/converge-round-$($record.round).md").sha256) {
            throw 'Hard closure requires the latest archived Converge report and complete round history.'
        }
        for ($round = 1; $round -lt $record.round; $round++) {
            Get-Fingerprint "$feature/converge-round-$round.md" | Out-Null
        }
        $checklist = Get-Content -LiteralPath (Resolve-ProjectPath "$feature/checklist-report.md") -Raw
        $qaVerdicts = [regex]::Matches($checklist, '(?m)^(?:Status:|\*\*Status:?\*\*|\*\*Status:)[ \t]*`?(\w+)`?(?:\*\*)?[ \t]*\r?$')
        if ($qaVerdicts.Count -ne 1 -or $qaVerdicts[0].Groups[1].Value -cne 'PASS' -or
            (@($record.checklistChat, $record.convergeChat, $record.coordinatorChat, $record.authorChat) |
                Where-Object { $_ -isnot [string] -or [string]::IsNullOrWhiteSpace($_) }).Count -or
            (@($record.checklistChat.Trim(), $record.convergeChat.Trim(), $record.coordinatorChat.Trim()) |
                Sort-Object -Unique).Count -ne 3 -or
            $record.authorChat.Trim() -eq $record.convergeChat.Trim()) {
            throw 'Hard closure requires a passing Checklist and distinct fresh project chat references.'
        }
    }
    foreach ($artifact in $record.artifacts) { Assert-EnglishWorkflowPath $artifact.path }
    Assert-ClosureSnapshot $record.artifacts $requiredPaths
    Assert-ClosureSnapshot $record.snapshot @()
    $scopeFile = if ($hard) { 'tasks.md' } else { 'plan.en.md' }
    $paths = Read-WorkflowBlock "$feature/$scopeFile" 'workflow-scope'
    if ($paths -isnot [array] -or $paths.Count -ne $record.snapshot.Count) {
        throw 'Closure snapshot does not match the authorized path scope.'
    }
    $authorizedPaths = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($path in $paths) {
        if ($path -isnot [string] -or -not $authorizedPaths.Add($path)) { throw 'Invalid or duplicate authorized path.' }
        Assert-ProjectPathFormat $path
    }
    foreach ($entry in $record.snapshot) {
        if (-not $authorizedPaths.Contains($entry.path)) { throw "Path missing from authorized scope: $($entry.path)." }
    }
    if ($hard) { Assert-HardReviewTarget $record.reviewTarget $record.round $record.snapshot }
    $snapshotDigest = Get-CandidateDigest $record.snapshot
    if (-not $hard -and 'independent-review' -cin $state.requiredGates) {
        if ($record.review -isnot [System.Collections.IDictionary] -or
            $record.review.status -isnot [string] -or $record.review.status -cne 'pass' -or
            $record.review.author -isnot [string] -or [string]::IsNullOrWhiteSpace($record.review.author) -or
            $record.review.reviewer -isnot [string] -or [string]::IsNullOrWhiteSpace($record.review.reviewer) -or
            $record.review.author.Trim() -eq $record.review.reviewer.Trim()) {
            throw 'Closure requires evidence of a passing independent review.'
        }
        Assert-EvidenceSnapshot $record.review.evidence $snapshotDigest 'Independent review'
    }

    $requiresLock = $hard -or 'test-lock' -cin $state.requiredGates -or
        (Test-Path -LiteralPath (Resolve-ProjectPath $lockPath))
    if ($requiresLock) {
        $command = Assert-TestLock -IncludeCommand
    }
    elseif ('plan-approval' -cin $state.requiredGates -or
        (Test-Path -LiteralPath (Resolve-ProjectPath "$feature/approval-plan.json"))) {
        Assert-Approval 'business'
        Assert-Approval 'plan'
    }
    elseif ('business-approval' -cin $state.requiredGates -or
        (Test-Path -LiteralPath (Resolve-ProjectPath "$feature/approval-business.json"))) {
        Assert-Approval 'business'
    }

    if ($requiresLock -or 'tests' -cin $state.requiredGates -or $record.test) {
        if ($record.test -isnot [System.Collections.IDictionary] -or
            $record.test.command -isnot [string] -or [string]::IsNullOrWhiteSpace($record.test.command) -or
            ($requiresLock -and $record.test.command -cne $command) -or
            ($record.test.exitCode -isnot [long] -and $record.test.exitCode -isnot [int]) -or $record.test.exitCode -cne 0) {
            throw 'Closure requires a successful applicable test run using the exact locked command when a lock applies.'
        }
        Assert-EvidenceSnapshot $record.test.evidence $snapshotDigest 'Test'
    }
}

if ($Action -in @('RecordBusiness', 'RecordPlan', 'LockTests') -and [string]::IsNullOrWhiteSpace($Reference)) {
    throw 'Supply the real user or agent approval reference using -Reference.'
}

$lockPath = "$feature/test-lock.json"
switch ($Action) {
    { $_ -in @('PreviewBusiness', 'PreviewPlan', 'RecordBusiness', 'RecordPlan') } {
        $stage = if ($_ -like '*Business') { 'business' } else { 'plan' }
        if ($stage -eq 'plan') { Assert-Approval 'business' }
        $inputs = @(Get-ApprovalInputs $stage)
        if ($_ -like 'Preview*') { Get-CandidateDigest $inputs; return }
        Assert-ReviewedDigest $inputs
        $recordPath = "$feature/approval-$stage.json"
        Save-PreviousRecord $recordPath "$feature/approval-$stage-history" 'A replacement needs a new approval reference.'
        Write-Record $recordPath ([ordered]@{
            featureId = $FeatureId
            stage = $stage
            approver = if ($stage -eq 'business') { 'User' } else { 'Tech Lead' }
            reference = $Reference
            reviewedDigest = $ReviewedDigest
            inputs = $inputs
        })
    }
    'CheckMode' { Get-WorkflowMode; return }
    'CheckBusiness' { Assert-Approval 'business' }
    'PreviewSnapshot' {
        $record = Read-WorkflowBlock $Evidence 'workflow-closure'
        Assert-ClosureSnapshot $record.snapshot @()
        Get-CandidateDigest $record.snapshot
        return
    }
    'CheckClosure' { Assert-Closure; 'Closure evidence integrity checked. Confirm approval, review and run provenance.'; return }
    'CheckApprovals' {
        Assert-Approval 'business'
        Assert-Approval 'plan'
    }
    'PreviewTests' { Get-CandidateDigest (Get-TestCandidate); return }
    'LockTests' {
        $candidate = Get-TestCandidate
        Assert-ReviewedDigest $candidate
        if ((Test-Path -LiteralPath (Resolve-ProjectPath $lockPath)) -and [string]::IsNullOrWhiteSpace($Reason)) {
            throw 'A replacement test lock needs a reason.'
        }
        Save-PreviousRecord $lockPath "$feature/test-lock-history" 'A replacement test lock needs a new QA reference.'
        Write-Record $lockPath ([ordered]@{
            featureId = $FeatureId
            approver = 'QA'
            reference = $Reference
            reviewedDigest = $ReviewedDigest
            reason = $Reason
            evidence = $candidate.evidence
            documents = $candidate.documents
            inputs = $candidate.inputs
        })
    }
    'CheckTestLock' { Assert-TestLock }
}

Write-Output "$Action passed for $FeatureId."
