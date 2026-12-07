# MiniMax 연결 가이드

MiniMax 공식 MCP 서버(Python 버전, `minimax-mcp`)를 내 PC의 Claude에 연결해 토끼 그림을 생성하는 방법이에요.
생성한 그림은 `art-gen/minimax/` 폴더에 저장돼요. 프롬프트는 `art-gen/prompts/minimax-prompts.md` 에 있어요.

## 필요한 것

| 항목 | 내용 |
|---|---|
| MiniMax API 키 | https://platform.minimax.io 에서 가입 → API Keys 에서 생성. 키는 **한 번만 보여 주니** 바로 안전한 곳에 저장하세요. 이미지 생성은 유료라 잔액(충전)이 필요해요. |
| uv (uvx 포함) | Python 패키지 실행기. 아래 설치 명령 참고 |
| Claude 앱 | Claude Desktop(채팅) 또는 Claude Code(터미널) 중 편한 쪽 |
| 프로젝트 폴더 | 이 저장소(dice-defense)를 PC에 받아 둔 폴더 |

### uv 설치

- macOS / Linux 터미널: `curl -LsSf https://astral.sh/uv/install.sh | sh`
- Windows PowerShell: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`
- 확인: `which uvx` (macOS/Linux) 또는 `(Get-Command uvx).source` (Windows) — 경로가 나오면 성공이에요.

## 방법 A — Claude Desktop (추천: 이 대화에서 바로 쓸 수 있음)

1. Claude Desktop → 설정 → 개발자(Developer) → **Edit Config** 를 눌러 `claude_desktop_config.json` 을 열어요.
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
   - Windows는 먼저 Claude Desktop의 **개발자 모드(Developer mode)** 를 켜야 해요.
2. `tools/minimax/claude_desktop_config.example.json` 내용을 붙여 넣고 두 값을 바꿔요.
   - `MINIMAX_API_KEY`: 본인 키
   - `MINIMAX_MCP_BASE_PATH`: PC의 `dice-defense/art-gen/minimax` **절대 경로** (폴더가 미리 있어야 해요)
   - 이미 다른 MCP 서버가 있으면 `"mcpServers"` 안에 `"MiniMax": {...}` 항목만 추가해요.
3. Claude Desktop을 완전히 종료했다가 다시 켜요.
4. 새 채팅에서 도구 아이콘(🔨/커넥터 목록)에 MiniMax가 보이면 성공이에요.
5. `spawn uvx ENOENT` 오류가 나면 `"command"` 에 uvx의 절대 경로(위 확인 명령의 결과)를 넣어요.

연결 후 이 대화를 **Claude 데스크톱 앱**에서 열고 "MiniMax 연결했어"라고 알려 주세요. PC의 MCP 도구가 이 대화로 연결되면 제가 직접 시안 생성부터 진행해 볼게요.

## 방법 B — Claude Code (터미널)

저장소의 `.mcp.json` 에 MiniMax 서버가 이미 들어 있어요. 키는 파일에 적지 않고 환경 변수로 넘겨요.

```bash
# macOS / Linux (매번 쓰려면 ~/.zshrc 나 ~/.bashrc 에 추가)
export MINIMAX_API_KEY="본인-키"
export MINIMAX_MCP_BASE_PATH="$HOME/dice-defense/art-gen/minimax"   # 절대 경로 권장
cd ~/dice-defense && claude
```

```powershell
# Windows PowerShell
$env:MINIMAX_API_KEY = "본인-키"
$env:MINIMAX_MCP_BASE_PATH = "C:\Users\본인\dice-defense\art-gen\minimax"
cd C:\Users\본인\dice-defense; claude
```

처음 실행하면 프로젝트 MCP 서버를 승인할지 묻는데 승인하면 돼요. Claude Code 안에서 `/mcp` 를 입력해 `minimax` 가 connected 인지 확인해요.

## 써 보기

연결되면 이렇게 요청하면 돼요.

> art-gen/prompts/minimax-prompts.md 의 1단계 프롬프트로 스타일 시안 4장 만들어 줘

생성 결과는 `art-gen/minimax/` 에 저장돼요. 마음에 드는 1장을 `style-base.png` 로 바꿔 두면 2단계(직업별 초상화)에서 기준으로 써요.

## 알아 둘 것

- **키 보안**: API 키를 채팅에 붙여 넣거나 저장소에 커밋하지 마세요. `.mcp.json` 은 환경 변수만 참조하고, Desktop 설정 파일은 저장소 밖에 있어요.
- **비용**: 이미지 한 장당 과금돼요. 시안은 4장씩 뽑고 고른 뒤 진행하면 20종 + 큰 그림까지 대략 50~80장이에요. 정확한 단가는 MiniMax 콘솔의 요금표를 확인하세요.
- **약관**: 호스팅 API로 만든 결과물은 사용자 소유지만, MiniMax가 입력과 결과물을 서비스 개선에 쓸 수 있다고 약관에 적혀 있어요. 출시 전에 약관 버전과 날짜를 기록해 두세요.
- **Steam**: AI로 만든 그림을 게임에 쓰면 스토어 페이지에 공개해야 해요. 생성한 파일은 CREDITS.md에 기록해 둘게요.
- **이 클라우드 작업 공간에서는** MiniMax 서버에 접속할 수 없어서, 생성은 PC 쪽 연결로만 할 수 있어요.
