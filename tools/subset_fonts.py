"""Subset the bundled OFL fonts to the characters the game actually uses.
Run before building: python3 tools/subset_fonts.py  (npm run fonts)
Sources in fonts-src/, output woff2 + licenses in public/fonts/.
"""
import pathlib, re, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "fonts-src", ROOT / "public" / "fonts"
OUT.mkdir(parents=True, exist_ok=True)

chars = set(chr(c) for c in range(0x20, 0x7f))          # all printable ASCII
chars |= set("·×★☆→←↑↓…—–‘’“”%°±÷♥♦●○■□▲▼◆◇!?※「」『』")
for p in list((ROOT / "src").rglob("*.ts")) + [ROOT / "index.html"]:
    chars |= set(p.read_text(encoding="utf-8"))
chars = {c for c in chars if c.isprintable() or c == " "}
text = "".join(sorted(chars))

jobs = [
    ("Pretendard-SemiBold.otf", "dd-sans-600.woff2", text),
    ("Pretendard-ExtraBold.otf", "dd-sans-800.woff2", text),
    # v3 storybook theme: rounded Jua for headings ("DD Serif" family name kept for code compat) and the logo
    ("Jua-Regular.ttf", "dd-round.woff2", text),
]
for src, out, t in jobs:
    subprocess.run([sys.executable, "-m", "fontTools.subset", str(SRC / src), f"--text={t}",
                    "--flavor=woff2", f"--output-file={OUT / out}", "--layout-features=*", "--no-hinting"], check=True)
    print(f"{out}: {(OUT / out).stat().st_size // 1024} KB")
for old in OUT.glob("*"):
    if old.name in ("dd-serif-800.woff2", "dd-title.woff2", "OFL-Cinzel.txt", "OFL-NanumMyeongjo.txt"): old.unlink()
for lic in [SRC / "OFL-Pretendard.txt", SRC / "OFL-Jua.txt"]:
    shutil.copy(lic, OUT / lic.name)
print(f"{len(chars)} characters")
