@echo off
setlocal enabledelayedexpansion

where mvn >nul 2>nul
if %errorlevel%==0 (
  mvn %*
  exit /b %errorlevel%
)

for /d %%P in ("%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.9.*") do (
  for /d %%D in ("%%P\*") do (
    if exist "%%D\bin\mvn.cmd" (
      "%%D\bin\mvn.cmd" %*
      exit /b !errorlevel!
    )
    if exist "%%D\%%~nxP\bin\mvn.cmd" (
      "%%D\%%~nxP\bin\mvn.cmd" %*
      exit /b !errorlevel!
    )
  )
)

for /d %%P in ("%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.*") do (
  for /d %%D in ("%%P\*") do (
    if exist "%%D\bin\mvn.cmd" (
      "%%D\bin\mvn.cmd" %*
      exit /b !errorlevel!
    )
  )
)

echo Maven (mvn) not found on PATH or in %USERPROFILE%\.m2\wrapper\dists.
exit /b 1
