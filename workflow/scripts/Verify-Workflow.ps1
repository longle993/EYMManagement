#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('PreviewBusiness', 'RecordBusiness', 'PreviewPlan', 'RecordPlan', 'CheckApprovals', 'PreviewTests', 'LockTests', 'CheckTests')]
    [string]$Action,

    [Parameter(Mandatory)]
    [ValidatePattern('^[a-z0-9][a-z0-9-]*$')]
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

function Resolve-ProjectPath([string]$RelativePath) {
    if ([string]::IsNullOrWhiteSpace($RelativePath) -or $RelativePath -match '\\|:|(^|/)(\.{1,2})?(/|$)') {
        throw "Expected a project-relative path with forward slashes: $RelativePath"
    }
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
    Get-Content -LiteralPath $path -Raw | ConvertFrom-Json -AsHashtable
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
    if ($Stage -eq 'plan') {
        Get-Fingerprint "$feature/spec.technical.en.md"
        Get-Fingerprint "$feature/plan.en.md"
    }
}

function Assert-Approval([string]$Stage) {
    $record = Read-Record "$feature/approval-$Stage.json" "Missing $Stage approval."
    $approver = if ($Stage -eq 'business') { 'User' } else { 'Tech Lead' }
    if ([string]::IsNullOrWhiteSpace($record.reference) -or $record.stage -cne $Stage -or
        $record.featureId -cne $FeatureId -or $record.approver -cne $approver) {
        throw "Invalid $Stage approval."
    }
    if ($record.reviewedDigest -ne (Get-CandidateDigest $record.inputs)) {
        throw "Invalid $Stage approval digest."
    }
    $current = @(Get-ApprovalInputs $Stage)
    if ((ConvertTo-CanonicalJson $record.inputs) -cne (ConvertTo-CanonicalJson $current)) {
        throw "Stale $Stage approval."
    }
}

function Get-TestInputs {
    $config = Read-Record 'workflow.project.json' 'Missing workflow.project.json.'
    if ([string]::IsNullOrWhiteSpace($config.testCommand) -or $config.testPaths -isnot [array] -or $config.testPaths.Count -eq 0) {
        throw 'Configure testCommand and at least one testPaths entry in workflow.project.json.'
    }

    $scopes = @(foreach ($scope in (Get-UniquePaths $config.testPaths)) {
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
            $path = Resolve-ProjectPath $scope.path
            foreach ($entry in (Get-ChildItem -LiteralPath $path -Recurse -Force)) {
                if ($entry.LinkType) { throw "Linked paths cannot be verified: $($entry.FullName)" }
                if (-not $entry.PSIsContainer) {
                    [IO.Path]::GetRelativePath($root, $entry.FullName).Replace('\', '/')
                }
            }
        }
    })
    [ordered]@{
        command = $config.testCommand
        scopes = $scopes
        files = @(Get-UniquePaths $paths | ForEach-Object { Get-Fingerprint $_ })
    }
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
    'CheckTests' {
        Assert-Approval 'business'
        Assert-Approval 'plan'
        $lock = Read-Record $lockPath 'Missing test lock.'
        if ($lock.featureId -cne $FeatureId -or $lock.approver -cne 'QA' -or [string]::IsNullOrWhiteSpace($lock.reference)) {
            throw 'Invalid QA test lock.'
        }
        $recorded = @{ evidence = $lock.evidence; documents = $lock.documents; inputs = $lock.inputs }
        if ($lock.reviewedDigest -ne (Get-CandidateDigest $recorded)) {
            throw 'Invalid QA test lock digest.'
        }
        if ((ConvertTo-CanonicalJson $lock.documents) -cne (ConvertTo-CanonicalJson @(Get-ApprovalInputs 'plan'))) {
            throw 'The QA test lock refers to different approved documents. Return to Test.'
        }
        if ($lock.evidence.sha256 -cne (Get-Fingerprint $lock.evidence.path).sha256) {
            throw 'The evidence attached to the QA test lock changed.'
        }
        if ((ConvertTo-CanonicalJson $lock.inputs) -cne (ConvertTo-CanonicalJson (Get-TestInputs))) {
            throw 'Locked test scope or content changed. Return to Test.'
        }
    }
}

Write-Output "$Action passed for $FeatureId."
