@echo off
chcp 65001 >nul
setlocal
set "REPO=%USERPROFILE%\Documents\rabbitGame"
set "LOG=%~dp0workspace-report.txt"
> "%LOG%" echo === rabbitGame workspace report ===
if not exist "%REPO%\.git" (
  echo 저장소를 받습니다: %REPO%   (GitHub 로그인 창이 뜨면 로그인해 주세요)
  git clone https://github.com/ImaHost/rabbitGame.git "%REPO%" || ( echo clone 실패 & >>"%LOG%" echo clone failed & pause & exit /b 1 )
)
cd /d "%REPO%"
>>"%LOG%" echo --- git status ---
git status --short --branch >>"%LOG%" 2>&1
if not exist node_modules ( echo npm install 중... & call npm install >>"%LOG%" 2>&1 )

where orca >nul 2>&1
if errorlevel 1 (
  echo Orca 명령을 찾지 못해 일반 Git 워크트리로 만듭니다.
  >>"%LOG%" echo orca: not found, using plain git worktrees
  if not exist "%REPO%-game-system" git worktree add "%REPO%-game-system" -b game-system >>"%LOG%" 2>&1
  if not exist "%REPO%-ui-ux" git worktree add "%REPO%-ui-ux" -b ui-ux >>"%LOG%" 2>&1
) else (
  echo Orca 에 저장소를 등록하고 작업 공간 2개를 만듭니다.
  >>"%LOG%" echo --- orca repo add ---
  orca repo add --path "%REPO%" --json >>"%LOG%" 2>&1
  >>"%LOG%" echo --- orca worktree create game-system ---
  orca worktree create --name game-system --agent claude --setup skip --json >>"%LOG%" 2>&1
  >>"%LOG%" echo --- orca worktree create ui-ux ---
  orca worktree create --name ui-ux --agent codex --setup skip --json >>"%LOG%" 2>&1
)
>>"%LOG%" echo --- worktrees ---
git worktree list >>"%LOG%" 2>&1
>>"%LOG%" echo === end ===
type "%LOG%"
echo.
echo 완료했습니다. 결과는 workspace-report.txt 에 저장됐습니다.
pause
