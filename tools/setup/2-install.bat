@echo off
chcp 65001 >nul
setlocal
echo rabbitGame 협업 도구 설치 (없는 것만, 하나씩 물어보고 설치합니다)
echo 공식 설치 방법만 사용합니다. 관리자 권한 창이 뜰 수 있습니다.
echo.

where git >nul 2>&1 && ( echo [있음] Git ) || (
  choice /M "Git 을 설치할까요 (winget install Git.Git)"
  if not errorlevel 2 winget install --id Git.Git -e
)
where node >nul 2>&1 && ( echo [있음] Node.js ) || (
  choice /M "Node.js LTS 를 설치할까요 (winget install OpenJS.NodeJS.LTS)"
  if not errorlevel 2 winget install --id OpenJS.NodeJS.LTS -e
)
where codex >nul 2>&1 && ( echo [있음] Codex CLI ) || (
  choice /M "Codex CLI 를 설치할까요 (OpenAI 공식 설치 스크립트)"
  if not errorlevel 2 powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
)
where orca >nul 2>&1 && ( echo [있음] Orca ) || (
  choice /M "Orca 설치 파일을 받아 실행할까요 (github.com/stablyai/orca 공식 릴리스)"
  if not errorlevel 2 (
    curl -L -o "%TEMP%\orca-windows-setup.exe" https://github.com/stablyai/orca/releases/latest/download/orca-windows-setup.exe
    start "" "%TEMP%\orca-windows-setup.exe"
  )
)
where claude >nul 2>&1 && ( echo [있음] Claude Code ) || (
  echo [없음] Claude Code CLI - 같은 폴더의 install-claude-cli.bat 을 실행하세요
)
echo.
echo 다음 단계 (직접 로그인이 필요합니다):
echo   1. 새 터미널에서  codex  실행 - "Sign in with ChatGPT" 선택 - ChatGPT Plus 계정으로 로그인
echo   2. Orca 를 한 번 실행해 첫 화면까지 진행
echo   3. 그 다음 3-workspaces.bat 실행
pause
