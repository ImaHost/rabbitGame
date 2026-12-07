@echo off
chcp 65001 >nul
setlocal
set "LOG=%~dp0claude-cli-report.txt"
echo Claude Code CLI 설치 (Anthropic 공식 설치 스크립트, 관리자 권한 필요 없음)
echo 다운로드 중에는 진행 표시가 없습니다. 1~2분 기다려 주세요.
echo.
where claude >nul 2>&1 && ( echo 이미 설치되어 있습니다. & goto :report )
cd /d "%TEMP%"
curl -fsSL https://claude.ai/install.cmd -o install.cmd && call install.cmd && del install.cmd
:report
> "%LOG%" echo === claude cli report ===
>>"%LOG%" echo date: %DATE% %TIME%
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
where claude >>"%LOG%" 2>&1
claude --version >>"%LOG%" 2>&1
>>"%LOG%" echo === end ===
echo.
type "%LOG%"
echo.
echo 버전 번호가 보이면 설치된 것입니다. 새 터미널을 열고  claude  를 실행해 로그인하세요.
echo "claude 를 찾을 수 없다"고 나오면 터미널을 새로 열어 보세요.
pause
