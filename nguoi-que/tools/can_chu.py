"""Lấy mốc thời gian từng chữ cho từng câu đã đọc. Chạy bằng python của Voice Studio (có torch CUDA + transformers).

python can_chu.py jobs.json out.json
jobs.json: [{"wav": "...", "text": "..."}]   (mỗi phần tử là 1 câu)
out.json:  [{"words": [{"w", "start", "end"}]}]  thời gian tính từ đầu file wav của câu.

Chữ hiển thị lấy từ kịch bản (đúng chính tả). Whisper chỉ dùng để lấy thời gian;
chữ nào không khớp thì chia thời gian theo độ dài chữ.
"""
import json, sys, re, unicodedata, difflib, os
import numpy as np, soundfile as sf, torch
from transformers import pipeline

os.environ.setdefault("HF_HOME", r"D:\hf-cache")


def norm(s):
    s = unicodedata.normalize("NFC", s).lower()
    return re.sub(r"[^\w]", "", s)


def load16k(path):
    a, sr = sf.read(path, dtype="float32", always_2d=True)
    a = a.mean(1)
    if sr != 16000:
        n = int(len(a) * 16000 / sr)
        a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype("float32")
    return a


def main():
    sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    jobs = json.load(open(sys.argv[1], encoding="utf-8"))
    dev = "cuda:0" if torch.cuda.is_available() else "cpu"
    asr = pipeline("automatic-speech-recognition", model="openai/whisper-large-v3-turbo",
                   torch_dtype=torch.float16 if dev != "cpu" else torch.float32, device=dev)
    out = []
    for j in jobs:
        audio = load16k(j["wav"])
        dur = len(audio) / 16000
        try:
            r = asr({"raw": audio, "sampling_rate": 16000}, return_timestamps="word",
                    generate_kwargs={"language": "vi", "task": "transcribe"})
            hw = [(c["text"].strip(), c["timestamp"][0], c["timestamp"][1] if c["timestamp"][1] is not None else dur) for c in r.get("chunks", []) if c["text"].strip()]
        except Exception as e:  # noqa
            print("whisper lỗi:", e, file=sys.stderr); hw = []
        sw = j["text"].split()
        a = [norm(w) for w in sw]
        b = [norm(w[0]) for w in hw]
        times = [None] * len(sw)
        sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                _, s, e = hw[blk.b + k]
                times[blk.a + k] = [s, e]
        # nội suy chữ không khớp theo độ dài ký tự
        first = next((t[0] for t in times if t), 0.0)
        last = next((t[1] for t in reversed(times) if t), dur)
        i = 0
        while i < len(sw):
            if times[i] is not None:
                i += 1; continue
            k = i
            while k < len(sw) and times[k] is None:
                k += 1
            t0 = times[i - 1][1] if i > 0 else min(first, 0.05)
            t1 = times[k][0] if k < len(sw) else max(last, dur - 0.05)
            if t1 <= t0:
                t1 = t0 + 0.12 * (k - i)
            L = sum(len(w) + 1 for w in sw[i:k]); acc = t0
            for m in range(i, k):
                d = (t1 - t0) * (len(sw[m]) + 1) / L
                times[m] = [acc, acc + d]; acc += d
            i = k
        # chặn chồng lấn, đảm bảo tăng dần
        for m in range(1, len(times)):
            if times[m][0] < times[m - 1][0]:
                times[m][0] = times[m - 1][0]
            if times[m][1] < times[m][0] + 0.04:
                times[m][1] = times[m][0] + 0.04
        out.append({"words": [{"w": w, "start": round(t[0], 3), "end": round(t[1], 3)} for w, t in zip(sw, times)],
                    "whisper": " ".join(w[0] for w in hw)})
        print(f"{len(out)}/{len(jobs)} khớp {sum(1 for blk in sm.get_matching_blocks() for _ in range(blk.size))}/{len(sw)} chữ", file=sys.stderr)
    json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
