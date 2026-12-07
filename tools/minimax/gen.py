# /// script
# requires-python = ">=3.10"
# dependencies = ["requests"]
# ///
"""MiniMax 그림 생성기 — 토끼 마을 수비대.

art-gen/jobs/*.json 에 있는 작업을 MiniMax API로 생성해 art-gen/minimax/ 에 저장해요.
--watch 로 실행하면 창을 켜 두는 동안 새 작업 파일을 계속 처리해요 (Claude가 작업 파일을 넣어 줌).
API 키는 tools/minimax/claude_desktop_config.json (또는 tools/minimax/api_key.txt, 환경 변수 MINIMAX_API_KEY) 에서 읽어요.
"""
import base64, json, mimetypes, os, sys, time, traceback
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parents[2]          # .../dice-defense
JOBS = ROOT / "art-gen" / "jobs"
OUT = ROOT / "art-gen" / "minimax"
HOST = os.environ.get("MINIMAX_API_HOST", "https://api.minimax.io")
JOBS.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)


def api_key() -> str:
    k = os.environ.get("MINIMAX_API_KEY", "").strip()
    if k:
        return k
    cfg = ROOT / "tools" / "minimax" / "claude_desktop_config.json"
    if cfg.exists():
        try:
            data = json.loads(cfg.read_text(encoding="utf-8-sig"))
            for srv in data.get("mcpServers", {}).values():
                k = srv.get("env", {}).get("MINIMAX_API_KEY", "").strip()
                if k and "붙여" not in k:
                    return k
        except Exception as e:
            print("설정 파일을 읽지 못했어요:", e)
    txt = ROOT / "tools" / "minimax" / "api_key.txt"
    if txt.exists():
        return txt.read_text(encoding="utf-8-sig").strip()
    sys.exit("API 키를 찾지 못했어요. tools/minimax/claude_desktop_config.json 에 키를 넣어 주세요.")


def clean_key(k: str) -> str:
    k = k.strip().strip('"').strip("'").strip()
    if k.lower().startswith("bearer "):
        k = k[7:].strip()
    return "".join(k.split())  # 붙여넣기 중 섞인 줄바꿈·공백 제거


def describe_key(k: str) -> str:
    kind = "sk-로 시작" if k.startswith("sk-") else ("eyJ로 시작(JWT)" if k.startswith("eyJ") else "형식 알 수 없음")
    return f"키 길이 {len(k)}자, {kind}"


HOSTS = [HOST] + [h for h in ("https://api.minimax.io", "https://api.minimaxi.com") if h != HOST]


def as_image_ref(ref: str) -> str:
    if ref.startswith("http"):
        return ref
    p = (ROOT / ref) if not Path(ref).is_absolute() else Path(ref)
    mime = mimetypes.guess_type(p.name)[0] or "image/png"
    return f"data:{mime};base64," + base64.b64encode(p.read_bytes()).decode()


def run_job(path: Path, key: str) -> dict:
    job = json.loads(path.read_text(encoding="utf-8-sig"))
    name = job.get("name") or path.stem
    body = {
        "model": job.get("model", "image-01"),
        "prompt": job["prompt"],
        "aspect_ratio": job.get("aspect_ratio", "1:1"),
        "response_format": "base64",
        "n": int(job.get("n", 1)),
        "prompt_optimizer": bool(job.get("prompt_optimizer", False)),
    }
    if job.get("reference"):
        body["subject_reference"] = [{"type": "character", "image_file": as_image_ref(job["reference"])}]
    print(f"[{time.strftime('%H:%M:%S')}] 생성 중: {name} ({body['n']}장)")
    global HOSTS
    for host in HOSTS:
        r = requests.post(f"{host}/v1/image_generation", headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"}, json=body, timeout=300)
        try:
            data = r.json()
        except Exception:
            return {"ok": False, "error": f"HTTP {r.status_code}: {r.text[:300]}"}
        base = data.get("base_resp", {})
        if base.get("status_code") in (1004, 2049) and host != HOSTS[-1]:
            print(f"  {host} 에서 인증 실패 → 다른 지역 서버로 재시도")
            continue
        if host != HOSTS[0] and base.get("status_code", 0) == 0:
            HOSTS = [host] + [h for h in HOSTS if h != host]
            print(f"  {host} 서버로 성공 → 앞으로 이 서버를 써요")
        break
    imgs = (data.get("data") or {}).get("image_base64") or []
    if base.get("status_code", 0) != 0 or not imgs:
        return {"ok": False, "error": f"{base.get('status_code')} {base.get('status_msg')}", "http": r.status_code}
    files = []
    for i, b64 in enumerate(imgs, 1):
        f = OUT / f"{name}_{i}.jpg"
        f.write_bytes(base64.b64decode(b64))
        files.append(f.name)
    print("  저장:", ", ".join(files))
    return {"ok": True, "files": files}


def pending() -> list[Path]:
    return sorted(p for p in JOBS.glob("*.json") if not p.name.endswith(".done.json")
                  and not (JOBS / (p.stem + ".done.json")).exists())


def main():
    key = clean_key(api_key())
    print("API 키 확인:", describe_key(key))
    watch = "--watch" in sys.argv
    print("MiniMax 그림 생성기 시작. 작업 폴더:", JOBS)
    if watch:
        print("이 창을 켜 두면 Claude가 넣는 새 작업을 자동으로 처리해요. 끝내려면 창을 닫으세요.\n")
    while True:
        for p in pending():
            try:
                res = run_job(p, key)
            except Exception as e:
                res = {"ok": False, "error": repr(e), "trace": traceback.format_exc()[-800:]}
            if not res.get("ok"):
                print("  실패:", res.get("error"))
            (JOBS / (p.stem + ".done.json")).write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
        if not watch:
            break
        time.sleep(3)


if __name__ == "__main__":
    main()
