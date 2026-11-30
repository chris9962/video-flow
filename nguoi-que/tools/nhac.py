"""Nhạc nền kiểu kể chuyện hài (marimba, xylophone, bass pizzicato, kalimba) tổng hợp bằng numpy.

python nhac.py <project_dir> [--seed 3] [--bpm 116]
Đọc timing.json để đổi lớp nhạc theo 6 nhịp kịch bản:
  hook: chỉ marimba nhẹ · bối cảnh → leo thang: đủ bè · câu hỏi: chỉ còn bass ngắn + shaker
  giải thích: kalimba rải + bass · twist: ngắt 0,2 giây rồi vào lại đủ bè, kết bằng một hợp âm.
Ghi audio/nhac.wav (48 kHz stereo). Nhạc tự tạo nên không có vấn đề bản quyền.
Cũng tạo thư viện tiếng động tổng hợp trong nguoi-que/sfx/ nếu chưa có.
"""
import json, sys, wave
from pathlib import Path
import numpy as np

SR = 48000
HERE = Path(__file__).resolve().parent
SFX_DIR = HERE.parent / "sfx"


def env_exp(n, k, attack=0.004):
    t = np.arange(n) / SR
    e = np.exp(-t * k)
    a = int(attack * SR)
    if a:
        e[:a] *= np.linspace(0, 1, a)
    return e


def marimba(f, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * env_exp(n, 7) + 0.28 * np.sin(2 * np.pi * f * 3.93 * t) * env_exp(n, 22) + 0.06 * np.sin(2 * np.pi * f * 9.2 * t) * env_exp(n, 45)
    return s * vel


def xylo(f, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * env_exp(n, 9, 0.002) + 0.4 * np.sin(2 * np.pi * f * 3.0 * t) * env_exp(n, 25, 0.002) + 0.12 * np.sin(2 * np.pi * f * 6.1 * t) * env_exp(n, 50, 0.001)
    return s * vel


def kalimba(f, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) * env_exp(n, 4.5) + 0.22 * np.sin(2 * np.pi * f * 5.4 * t) * env_exp(n, 18)) * vel


def pizz(f, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    return np.tanh(s * 1.3) * env_exp(n, 9, 0.006) * vel


def kick(vel=1.0):
    n = int(0.16 * SR); t = np.arange(n) / SR
    f = 48 + 70 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 22, 0.002) * vel


def shaker(rng, vel=1.0):
    n = int(0.05 * SR); x = rng.standard_normal(n)
    x = np.diff(x, prepend=0); x = np.diff(x, prepend=0)
    return x * env_exp(n, 60, 0.008) * vel * 0.08


def snap(rng, vel=1.0):
    n = int(0.09 * SR); x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)
    return x * env_exp(n, 45, 0.001) * vel * 0.2


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def reverb(x, rng, secs=1.1, mix=0.16):
    n = int(secs * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 5.5)
    ir[0] = 0
    L = len(x) + n
    N = 1 << (L - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[: len(x)]
    y /= (np.abs(y).max() or 1)
    return x + y * mix * np.abs(x).max()


def place(buf, s, t, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[1] or i < 0:
        return
    s = s[: buf.shape[1] - i]
    buf[0, i:i + len(s)] += s * (1 - pan) * 0.5 * 2 ** 0.5
    buf[1, i:i + len(s)] += s * (1 + pan) * 0.5 * 2 ** 0.5


PROGS = [[(60, 'M'), (57, 'm'), (53, 'M'), (55, 'M')], [(53, 'M'), (55, 'M'), (52, 'm'), (57, 'm')]]


def chord(root, q):
    return [root, root + (4 if q == 'M' else 3), root + 7]


def sections(timing):
    L = timing.get("lines", [])
    dur = timing.get("duration", 60)
    def first(b, key="start"):
        for l in L:
            if l.get("beat") == b:
                return l[key]
        return None
    hook_end = next((l["end"] for l in L if l.get("beat") == 1), min(4, dur))
    hooks = [l["end"] for l in L if l.get("beat") == 1]
    hook_end = max(hooks) if hooks else hook_end
    q = first(5); tw = first(6)
    expl = None
    if q is not None:
        q_lines = [l for l in L if l.get("beat") == 5]
        expl = q_lines[0]["end"] if q_lines else None
    return {"hook_end": hook_end, "q": q, "expl": expl, "twist": tw, "end": dur}


def make_music(dur, sec, seed=3, bpm=116):
    rng = np.random.default_rng(seed)
    buf = np.zeros((2, int((dur + 3) * SR)))
    beat = 60 / bpm
    bars = int(dur / (beat * 4)) + 2
    prog = PROGS[seed % 2]
    # giai điệu: motif 2 ô nhịp trên ngũ cung, lặp có biến tấu
    penta = [0, 2, 4, 7, 9, 12, 14, 16]
    motif = [(int(rng.integers(0, 8)), r) for r in [0, 0.5, 1, 1.5, 2.5, 3, 4, 4.5, 5.5, 6, 7]]
    motif = [m for m in motif if rng.random() > 0.25]

    def layer(t):
        if t < sec["hook_end"]:
            return "intro"
        tw = sec.get("twist")
        if tw and tw - 0.25 <= t < tw:
            return "stop"
        if tw and t >= tw:
            return "full"
        q, ex = sec.get("q"), sec.get("expl")
        if q and q <= t < (ex or q + 3):
            return "question"
        if ex and t >= ex:
            return "explain"
        return "full"

    for b in range(bars):
        root, q = prog[b % 4]
        ch = chord(root, q)
        for k in range(8):  # nốt móc đơn
            t = (b * 4 + k * 0.5) * beat
            if t > dur:
                break
            ly = layer(t)
            if ly == "stop":
                continue
            # bass pizzicato: nốt gốc / quãng 5 mỗi phách
            if k % 2 == 0 and ly != "intro":
                n = root - 24 + (7 if k in (2, 6) else 0)
                place(buf, pizz(hz(n), beat * 0.9, 0.55 if ly != "question" else 0.5), t, -0.1)
            # marimba rải hợp âm
            if ly in ("intro", "full"):
                pat = [0, 1, 2, 1, 3, 2, 1, 2]
                notes = ch + [ch[0] + 12]
                vel = 0.32 if ly == "intro" else 0.26
                if not (ly == "intro" and k % 2):
                    place(buf, marimba(hz(notes[pat[k]]), 0.6, vel * (1.1 if k % 2 == 0 else 0.8)), t, -0.35)
            if ly == "explain":
                if k % 2 == 0:
                    notes = ch + [ch[0] + 12]
                    place(buf, kalimba(hz(notes[(k // 2) % 4] + 12), 1.2, 0.2), t, 0.25)
            # trống nhẹ
            if ly in ("full",):
                if k in (0, 4):
                    place(buf, kick(0.5), t)
                if k in (2, 6):
                    place(buf, snap(rng, 0.7), t, 0.1)
            if ly in ("full", "question", "explain"):
                place(buf, shaker(rng, 1.0 if k % 2 else 0.6), t, 0.3)
        # giai điệu xylophone
        if layer(b * 4 * beat) == "full" and b % 4 in (0, 1, 2):
            half = b % 2
            for (deg, pos) in motif:
                if (pos >= 4) != bool(half):
                    continue
                t = (b * 4 + pos - half * 4) * beat
                if t > dur or layer(t) != "full":
                    continue
                n = root + 12 + penta[(deg + (b // 4) % 2) % len(penta)]
                place(buf, xylo(hz(n), 0.5, 0.2), t, 0.35)
    # kết: một hợp âm ngân
    root, q = prog[0]
    for i, n in enumerate(chord(root, q) + [root + 12]):
        place(buf, marimba(hz(n), 2.5, 0.35), dur - 0.05 + i * 0.03, -0.2 + i * 0.13)
    place(buf, pizz(hz(root - 24), 1.5, 0.6), dur - 0.05)
    buf = buf[:, : int((dur + 2.2) * SR)]
    buf = np.stack([reverb(buf[0], rng), reverb(buf[1], rng)])
    buf /= (np.abs(buf).max() or 1)
    return buf * 0.8


def write_stereo(p, buf):
    with wave.open(str(p), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(buf.T, -1, 1) * 32767).astype(np.int16).tobytes())


def write_mono(p, a):
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(a / (np.abs(a).max() or 1) * 0.9, -1, 1) * 32767).astype(np.int16).tobytes())


def make_sfx():
    """Tiếng động hài tổng hợp, không bản quyền."""
    SFX_DIR.mkdir(exist_ok=True)
    rng = np.random.default_rng(1)
    def T(d):
        return np.arange(int(d * SR)) / SR
    lib = {}
    t = T(0.5); f = 220 * (1 + 0.8 * np.exp(-t * 6)) * (1 + 0.06 * np.sin(2 * np.pi * 18 * t))
    lib["boing"] = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5)
    t = T(0.12); lib["bonk"] = (np.sin(2 * np.pi * 180 * t) + 0.5 * np.sin(2 * np.pi * 420 * t)) * np.exp(-t * 40)
    t = T(0.7); f = np.linspace(500, 1500, len(t)); lib["slide-up"] = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t * 20) * np.exp(-t * 1.5)
    t = T(0.7); f = np.linspace(1400, 400, len(t)); lib["slide-down"] = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t * 20) * np.exp(-t * 1.5)
    t = T(0.25); lib["pop"] = np.sin(2 * np.pi * np.cumsum(900 * np.exp(-t * 18) + 300) / SR) * np.exp(-t * 25)
    t = T(0.35); lib["ding"] = (np.sin(2 * np.pi * 1320 * t) + 0.4 * np.sin(2 * np.pi * 2640 * t)) * np.exp(-t * 9)
    t = T(1.2); lib["tiiit"] = np.sin(2 * np.pi * 3200 * t) * np.minimum(1, t * 30) * np.minimum(1, (1.2 - t) * 30) * 0.6
    t = T(0.08); lib["tick"] = rng.standard_normal(len(t)) * np.exp(-t * 90) * 0.5
    t = T(0.6); n = rng.standard_normal(len(t)); n = np.convolve(n, np.ones(40) / 40, "same"); lib["whoosh-soft"] = n * np.sin(np.pi * t / 0.6) ** 2 * 6
    t = T(0.9); lib["sad-trombone"] = np.concatenate([np.sin(2 * np.pi * f0 * T(0.22)) * np.exp(-T(0.22) * 3) for f0 in (392, 370, 349)] + [np.sin(2 * np.pi * (330 + 6 * np.sin(2 * np.pi * 6 * T(0.6))) * T(0.6)) * np.exp(-T(0.6) * 2)])
    for k, v in lib.items():
        f = SFX_DIR / f"{k}.wav"
        if not f.exists():
            write_mono(f, v)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    make_sfx()
    if len(sys.argv) < 2:
        return
    proj = Path(sys.argv[1]).resolve()
    args = sys.argv[2:]
    seed = int(args[args.index("--seed") + 1]) if "--seed" in args else 3
    bpm = float(args[args.index("--bpm") + 1]) if "--bpm" in args else 116
    timing = json.loads((proj / "timing.json").read_text(encoding="utf-8"))
    V = json.loads((proj / "video.json").read_text(encoding="utf-8"))
    dur = timing["duration"] + V.get("tail", 0.6)
    sec = sections(timing)
    buf = make_music(dur, sec, seed=V.get("music", {}).get("seed", seed), bpm=V.get("music", {}).get("bpm", bpm))
    (proj / "audio").mkdir(exist_ok=True)
    write_stereo(proj / "audio" / "nhac.wav", buf)
    print(f"Nhạc {dur:.1f} giây, các mốc {sec} -> {proj / 'audio' / 'nhac.wav'}")


if __name__ == "__main__":
    main()
