# 토끼 마을 수비대 (BUNNY DICE DEFENSE, 가제)

주사위를 굴려 골드를 얻고, 직업을 가진 토끼들을 고용·합성해 마을로 쳐들어오는 여우·늑대·족제비를 막는 로그라이트 레인 디펜스 게임이에요. Steam 출시를 먼저 목표로 하고, 이후 모바일을 고려하고 있어요.

- 엔진: Phaser 4 + TypeScript + Vite
- 게임 규칙·설계: `SPEC.md`
- 작업 가이드: `CLAUDE.md`, 영역별 메모 `NOTES-*.md`
- 리그 애니메이션 프로토타입(가로 화면): `proto.html`, `NOTES-proto.md`
- MiniMax 이미지 생성 연결: `docs/MINIMAX_SETUP.md`, 프롬프트 `art-gen/prompts/minimax-prompts.md`
- 출처·라이선스: `CREDITS.md`

## 실행

```bash
npm install
npm run dev      # 개발 서버
npm test         # 게임 로직 테스트
npm run build    # 배포 빌드 (dist/)
npm run sim -- --runs 300 --difficulty easy --meta none   # 밸런스 시뮬레이터
```
