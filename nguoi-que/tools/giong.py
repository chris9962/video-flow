"""Tạo giọng đọc + timing.json cho project người que.

python giong.py <project_dir> [--lai]      --lai: đọc lại mọi câu (bỏ cache)

Đọc "script" và "voice" trong video.json:
  "voice": {"engine": "clone", "voice": "nam-mien-nam-chu-may", "speed": 1.15}
           {"engine": "edge", "voice": "vi-VN-NamMinhNeural", "rate": "+20%"}
  "script": [{"text": "...", "beat": 1, "gap": 0.3}]
Kết quả: audio/giong.wav (48 kHz mono) và timing.json (câu, chữ, đường âm lượng cho khẩu hình).
Câu không đổi chữ và giọng thì không đọc lại (cache theo mã băm).
"""
import hashlib, json, os, subprocess, sys, wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
VS = REPO / "voice-studio"
VS_PY = VS / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
SR = 48000


def run(cmd, **kw):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)
    if r.returncode:
        raise RuntimeError(f"Lệnh lỗi: {' '.join(map(str, cmd))}\n{r.stderr[-2000:]}")
    return r


def read_wav(p):
    with wave.open(str(p)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        return a, w.getframerate()


def write_wav(p, a, sr=SR):
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())


def tts_clone(cfg, jobs):
    jf = jobs[0]["out"].parent / "_jobs.json"
    jf.write_text(json.dumps([{"text": j["text"], "out": str(j["out"])} for j in jobs], ensure_ascii=False), encoding="utf-8")
    cmd = [VS_PY, VS / "vc.py", "batch", "--voice", cfg.get("voice", "nam-mien-nam-chu-may"), "--jobs", jf]
    if cfg.get("speed"):
        cmd += ["--speed", cfg["speed"]]
    if cfg.get("steps"):
        cmd += ["--steps", cfg["steps"]]
    env = dict(os.environ, HF_HOME=os.environ.get("HF_HOME", r"D:\hf-cache"), PYTHONIOENCODING="utf-8")
    print(f"  Voice Studio đọc {len(jobs)} câu ...", flush=True)
    run(cmd, cwd=VS, env=env)


def tts_edge(cfg, jobs):
    for j in jobs:
        mp3 = j["out"].with_suffix(".mp3")
        run([sys.executable, "-m", "edge_tts", "--voice", cfg.get("voice", "vi-VN-NamMinhNeural"), "--rate", cfg.get("rate", "+20%"),
             "--text", j["text"], "--write-media", mp3])
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp3, "-ac", "1", "-ar", SR, j["out"]])
        mp3.unlink(missing_ok=True)


def clean(src, dst, tempo):
    """Cắt lặng đầu/cuối, rút khoảng nghỉ dài trong câu (cắt hơi thở), đổi tốc độ nếu cần."""
    af = ("silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03,"
          "areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse,"
          "silenceremove=stop_periods=-1:stop_duration=0.28:stop_threshold=-40dB:stop_silence=0.14")
    if tempo and abs(tempo - 1) > 0.01:
        af += f",atempo={tempo}"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", af, "-ac", "1", "-ar", SR, dst])


def main():
    sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    proj = Path(sys.argv[1]).resolve()
    redo = "--lai" in sys.argv
    V = json.loads((proj / "video.json").read_text(encoding="utf-8"))
    cfg = V.get("voice", {"engine": "clone", "voice": "nam-mien-nam-chu-may", "speed": 1.15})
    lines = [l if isinstance(l, dict) else {"text": l} for l in V["script"]]
    d = proj / "audio" / "cau"; d.mkdir(parents=True, exist_ok=True)
    key = json.dumps({k: cfg.get(k) for k in ("engine", "voice", "speed", "rate", "steps")}, sort_keys=True)
    items = []
    for i, l in enumerate(lines):
        h = hashlib.md5((key + "|" + l["text"]).encode()).hexdigest()[:10]
        items.append({"i": i, "text": l["text"], "raw": d / f"{i:02d}_{h}.wav", "cut": d / f"{i:02d}_{h}_cat.wav", "align": d / f"{i:02d}_{h}_chu.json"})
    todo = [it for it in items if redo or not it["raw"].exists()]
    if todo:
        jobs = [{"text": it["text"], "out": it["raw"]} for it in todo]
        if cfg.get("engine", "clone") == "clone":
            try:
                tts_clone(cfg, jobs)
            except Exception as e:  # Voice Studio lỗi thì dùng edge-tts để không dừng việc
                print("  Voice Studio lỗi, chuyển sang edge-tts:", str(e)[-400:], flush=True)
                tts_edge({"voice": cfg.get("fallback", "vi-VN-NamMinhNeural"), "rate": "+20%"}, jobs)
        else:
            tts_edge(cfg, jobs)
    for it in items:
        if redo or not it["cut"].exists() or it in todo:
            clean(it["raw"], it["cut"], cfg.get("tempo", 1.0))

    # căn chữ (cache theo câu)
    need = [it for it in items if redo or not it["align"].exists() or it in todo]
    if need:
        jf = d / "_can.json"; of = d / "_can_out.json"
        jf.write_text(json.dumps([{"wav": str(it["cut"]), "text": it["text"]} for it in need], ensure_ascii=False), encoding="utf-8")
        print(f"  Whisper căn {len(need)} câu ...", flush=True)
        r = subprocess.run([str(VS_PY), str(HERE / "can_chu.py"), str(jf), str(of)], env=dict(os.environ, HF_HOME=os.environ.get("HF_HOME", r"D:\hf-cache"), PYTHONIOENCODING="utf-8"), capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode:
            raise RuntimeError(r.stderr[-3000:])
        for it, res in zip(need, json.loads(of.read_text(encoding="utf-8"))):
            it["align"].write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")

    # ghép câu, nghỉ giữa câu theo nhịp
    lead = V.get("lead", 0.15)
    out, t, tl = [np.zeros(int(lead * SR), np.float32)], lead, []
    for k, (it, l) in enumerate(zip(items, lines)):
        a, sr = read_wav(it["cut"])
        al = json.loads(it["align"].read_text(encoding="utf-8"))
        dur = len(a) / SR
        tl.append({"text": l["text"], "beat": l.get("beat"), "start": round(t, 3), "end": round(t + dur, 3),
                   "words": [{"w": w["w"], "start": round(t + w["start"], 3), "end": round(t + min(w["end"], dur), 3)} for w in al["words"]],
                   "whisper": al.get("whisper", "")})
        out.append(a); t += dur
        nxt = lines[k + 1] if k + 1 < len(lines) else None
        gap = l.get("gap", (0.3 if nxt and nxt.get("beat") != l.get("beat") else 0.1) if nxt else 0)
        out.append(np.zeros(int(gap * SR), np.float32)); t += gap
    audio = np.concatenate(out)
    peak = np.abs(audio).max() or 1
    audio = audio / peak * 0.89
    (proj / "audio").mkdir(exist_ok=True)
    write_wav(proj / "audio" / "giong.wav", audio)

    # đường âm lượng 30 điểm/giây cho khẩu hình
    hop = SR // 30
    n = len(audio) // hop
    rms = np.sqrt(np.mean(audio[: n * hop].reshape(n, hop) ** 2, axis=1))
    ref = np.percentile(rms[rms > 0.01], 90) if (rms > 0.01).any() else 1
    env = np.clip(rms / ref, 0, 1)
    env = np.where(env < 0.12, 0, env)
    timing = {"lines": tl, "duration": round(len(audio) / SR, 3), "env": [round(float(x), 2) for x in env], "envFps": 30}
    (proj / "timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Giọng {timing['duration']:.1f} giây, {len(tl)} câu, {sum(len(l['words']) for l in tl)} chữ -> {proj / 'timing.json'}")
    for i, l in enumerate(tl):
        print(f"  L{i} {l['start']:6.2f}-{l['end']:6.2f}  {l['text'][:60]}")


if __name__ == "__main__":
    main()
