"""Trộn giọng + nhạc + tiếng động và ghép vào hình.

python tron_am.py <project_dir> [--out ten.mp4]
Cần: out/hinh.mp4 (render.mjs), audio/giong.wav (giong.py), audio/nhac.wav (nhac.py) hoặc "music": {"file": "..."},
out/cues.json (render.mjs ghi các mốc tiếng động).
- Nhạc tự hạ khoảng 7 dB khi có giọng (sidechain), tiếng động thấp hơn giọng.
- Chuẩn hoá -14 LUFS (mức TikTok/Reels/Shorts).
Tên tiếng động: tên file trong nguoi-que/sfx/ (boing, bonk, pop, ding, tiiit, slide-up, slide-down, tick, whoosh-soft, sad-trombone)
hoặc mã trong bds/sfx/freesound/ (vd "whoosh-06", "pop-03", "riser-02", "pin-02").
"""
import json, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
LIBS = [HERE.parent / "sfx", REPO / "bds" / "sfx" / "freesound", REPO / "bds" / "sfx" / "mixkit"]
ALIAS = {"whoosh": "whoosh-06", "swoosh": "whoosh-08", "click": "pop-11", "riser": "riser-02", "thud": "pin-02", "chime": "ding-04"}


def find_sfx(name):
    name = ALIAS.get(name, name)
    for d in LIBS:
        if not d.exists():
            continue
        f = d / f"{name}.wav"
        if f.exists():
            return f
        m = sorted(d.glob(f"{name}*.wav"))
        if m:
            return m[0]
    return None


def dur_of(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)], capture_output=True, text=True)
    return float(r.stdout.strip())


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    proj = Path(sys.argv[1]).resolve()
    args = sys.argv[2:]
    V = json.loads((proj / "video.json").read_text(encoding="utf-8"))
    name = V.get("slug") or proj.name
    out = Path(args[args.index("--out") + 1]) if "--out" in args else proj / "out" / f"{name}.mp4"
    video = proj / "out" / "hinh.mp4"
    voice = proj / "audio" / "giong.wav"
    mcfg = V.get("music", {})
    music = Path(mcfg["file"]) if mcfg.get("file") else proj / "audio" / "nhac.wav"
    if mcfg.get("file") and not music.is_absolute():
        music = proj / music
    vdur = dur_of(video)
    cues = json.loads((proj / "out" / "cues.json").read_text(encoding="utf-8")) if (proj / "out" / "cues.json").exists() else []

    inputs = ["-i", str(video), "-i", str(voice)]
    has_music = music.exists() and mcfg.get("off") is not True
    if has_music:
        inputs += ["-stream_loop", "-1", "-i", str(music)] if mcfg.get("file") else ["-i", str(music)]
    fc = []
    mvol = mcfg.get("vol", -17)  # dB so với giọng
    fc.append("[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.0,asplit=2[v][vsc]")
    mixes = ["[v]"]
    if has_music:
        fc.append(f"[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={mvol}dB,atrim=0:{vdur + 0.1}[m0]")
        fc.append("[m0][vsc]sidechaincompress=threshold=0.04:ratio=5:attack=25:release=350:makeup=1[m]")
        mixes.append("[m]")
    else:
        fc.append("[vsc]anullsink")
    k = 3 if has_music else 2
    used = []
    sfx_vol = V.get("sfxVol", -9)
    for c in cues:
        f = find_sfx(c["sfx"])
        if not f:
            print("  không thấy tiếng động:", c["sfx"]); continue
        inputs += ["-i", str(f)]
        ms = max(0, int(c["t"] * 1000))
        fc.append(f"[{k}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={sfx_vol + c.get('vol', 0)}dB,adelay={ms}|{ms}[s{k}]")
        mixes.append(f"[s{k}]"); used.append(f"{c['t']:.2f}s {c['sfx']} -> {f.name}"); k += 1
    fc.append(f"{''.join(mixes)}amix=inputs={len(mixes)}:normalize=0:dropout_transition=0,apad,atrim=0:{vdur},loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(fc), "-map", "0:v", "-map", "[a]",
           "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(out)]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        raise SystemExit(r.stderr[-3000:])
    for u in used:
        print("  sfx", u)
    print(f"Xong {out} ({vdur:.1f} giây)")


if __name__ == "__main__":
    main()
