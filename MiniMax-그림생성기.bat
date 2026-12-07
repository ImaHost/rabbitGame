@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo MiniMax 그림 생성기를 준비하고 있어요. 처음 한 번은 1~2분 걸려요...
"%~dp0tools\uv\uv.exe" run --script "%~dp0tools\minimax\gen.py" --watch
pause
