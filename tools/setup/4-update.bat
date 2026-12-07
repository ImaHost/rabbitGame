@echo off
chcp 65001 >nul
setlocal
set "REPO=%USERPROFILE%\Documents\rabbitGame"
set "LOG=%~dp0update-report.txt"
> "%LOG%" echo === rabbitGame update report ===
echo GitHub 의 최신 main 을 받아 작업 공간 2개에 반영합니다. (커밋 안 된 변경이 있으면 멈춥니다)
for %%W in ("%REPO%" "%REPO%-game-system" "%REPO%-ui-ux") do (
  >>"%LOG%" echo --- %%~W ---
  git -C "%%~W" status --short >>"%LOG%" 2>&1
)
git -C "%REPO%" pull --ff-only >>"%LOG%" 2>&1
git -C "%REPO%-game-system" merge --ff-only main >>"%LOG%" 2>&1
git -C "%REPO%-ui-ux" merge --ff-only main >>"%LOG%" 2>&1
>>"%LOG%" echo --- result ---
git -C "%REPO%" worktree list >>"%LOG%" 2>&1
>>"%LOG%" echo === end ===
type "%LOG%"
pause
