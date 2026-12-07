@echo off
chcp 65001 >nul
setlocal
set "OUT=%~dp0env-report.txt"
echo rabbitGame 환경 확인 중... 결과는 env-report.txt 에 저장됩니다.
> "%OUT%" echo === rabbitGame env report ===
>>"%OUT%" echo date: %DATE% %TIME%
>>"%OUT%" ver
for %%T in (git node npm winget claude codex orca) do (
  >>"%OUT%" echo.
  >>"%OUT%" echo --- %%T ---
  where %%T >>"%OUT%" 2>&1
)
>>"%OUT%" echo.
>>"%OUT%" echo --- versions ---
call :ver git --version
call :ver node --version
call :ver npm --version
call :ver claude --version
call :ver codex --version
call :ver orca --version
>>"%OUT%" echo.
>>"%OUT%" echo --- repo ---
if exist "%USERPROFILE%\Documents\rabbitGame\.git" (
  >>"%OUT%" echo repo: %USERPROFILE%\Documents\rabbitGame
  git -C "%USERPROFILE%\Documents\rabbitGame" status --short --branch >>"%OUT%" 2>&1
  git -C "%USERPROFILE%\Documents\rabbitGame" worktree list >>"%OUT%" 2>&1
) else (
  >>"%OUT%" echo repo: not cloned at %USERPROFILE%\Documents\rabbitGame
)
>>"%OUT%" echo === end ===
echo.
type "%OUT%"
echo.
echo 완료했습니다. 이 창은 닫아도 됩니다.
pause
exit /b

:ver
>>"%OUT%" echo [%*]
where %1 >nul 2>&1 && ( call %* >>"%OUT%" 2>&1 ) || ( >>"%OUT%" echo not installed )
exit /b
