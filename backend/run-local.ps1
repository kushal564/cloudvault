
$ErrorActionPreference = "Stop"

$envFile = Join-Path $PSScriptRoot ".env"

if (!(Test-Path $envFile)) {
    Write-Error ".env file not found: $envFile"
    exit 1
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
    "SPRING_FLYWAY_URL",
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

Write-Host "CloudVault environment variables loaded successfully."
Write-Host "Starting Spring Boot..."

Set-Location $PSScriptRoot
& .\mvnw.cmd spring-boot:run
