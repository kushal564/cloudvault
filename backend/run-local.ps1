
$ErrorActionPreference = "Stop"

$envFile = Join-Path $PSScriptRoot ".env"

if (!(Test-Path $envFile)) {
    $parentEnv = Join-Path (Split-Path $PSScriptRoot -Parent) ".env"
    if (Test-Path $parentEnv) {
        $envFile = $parentEnv
    } else {
        Write-Error ".env file not found in $envFile or $parentEnv"
        exit 1
    }
}

Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()

    if ($line -and !$line.StartsWith("#")) {
        $parts = $line -split "=", 2

        if ($parts.Count -eq 2) {
            $key = $parts[0].Trim()
            $value = $parts[1].Trim()

            [Environment]::SetEnvironmentVariable(
                $key,
                $value,
                "Process"
            )
        }
    }
}

$requiredVariables = @(
    "SPRING_PROFILES_ACTIVE",
    "SPRING_DATASOURCE_URL",
    "SPRING_DATASOURCE_USERNAME",
    "SPRING_DATASOURCE_PASSWORD",
    "JWT_SECRET",
    "STORAGE_PROVIDER"
)

$missing = @(
    $requiredVariables | Where-Object {
        [string]::IsNullOrWhiteSpace(
            [Environment]::GetEnvironmentVariable($_, "Process")
        )
    }
)

if ($missing.Count -gt 0) {
    Write-Error "Missing variables in .env: $($missing -join ', ')"
    exit 1
}

$storageProvider = [Environment]::GetEnvironmentVariable("STORAGE_PROVIDER", "Process")
if ($storageProvider -eq "s3" -or $storageProvider -eq "aws") {
    $bucket = [Environment]::GetEnvironmentVariable("S3_BUCKET_NAME", "Process")
    $region = [Environment]::GetEnvironmentVariable("AWS_REGION", "Process")
    if ([string]::IsNullOrWhiteSpace($bucket)) {
        [Environment]::SetEnvironmentVariable("S3_BUCKET_NAME", "cloudvault-storage-unique-suffix", "Process")
        $bucket = "cloudvault-storage-unique-suffix"
    }
    if ([string]::IsNullOrWhiteSpace($region)) {
        [Environment]::SetEnvironmentVariable("AWS_REGION", "ap-south-1", "Process")
        $region = "ap-south-1"
    }
    Write-Host "[STORAGE INIT] Active Provider: AWS S3 [Bucket: $bucket, Region: $region]"
} elseif ($storageProvider -eq "minio") {
    $minioEndpoint = [Environment]::GetEnvironmentVariable("MINIO_ENDPOINT", "Process")
    $minioBucket = [Environment]::GetEnvironmentVariable("MINIO_BUCKET", "Process")
    if ([string]::IsNullOrWhiteSpace($minioEndpoint)) { $minioEndpoint = "http://localhost:9000" }
    if ([string]::IsNullOrWhiteSpace($minioBucket)) { $minioBucket = "cloudvault-bucket" }
    Write-Host "[STORAGE INIT] Active Provider: MinIO [Endpoint: $minioEndpoint, Bucket: $minioBucket]"
} else {
    Write-Host "[STORAGE INIT] Active Provider: $storageProvider"
}

Write-Host "CloudVault environment variables loaded successfully."
Write-Host "Starting Spring Boot..."

Set-Location $PSScriptRoot

Write-Host "Active Profile: $env:SPRING_PROFILES_ACTIVE"

& .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=$($env:SPRING_PROFILES_ACTIVE)"