"""Chạy cả quy trình video người que cho 1 project.

python lam_video.py <project_dir> [buoc ...] [--nhap] [--mo]
  buoc: giong · hinh · nhac · am · xem   (bỏ trống = chạy hết theo thứ tự)
  --nhap  render nửa độ phân giải (540x960) để duyệt nhanh
  --mo    mở video khi xong
Kết quả: out/<slug>.mp4 và out/xem-truoc.jpg (12 khung hình rải đều để kiểm tra bằng mắt).
"""
import json, os, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
STEPS = ["giong", "hinh", "nhac", "am", "xem"]


def sh(cmd):
    print("$", " ".join(map(str, cmd)), flush=True)
    r = subprocess.run([str(c) for c in cmd])
    if r.returncode:
        raise SystemExit(f"Bước lỗi: {' '.join(map(str, cmd))}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    a = sys.argv[1:]
    proj = Path(a[0]).resolve()
    steps = [s for s in a[1:] if s in STEPS] or STEPS
    draft = "--nhap" in a
    V = json.loads((proj / "video.json").read_text(encoding="utf-8"))
    slug = V.get("slug") or proj.name
    t0 = time.time()
    if "giong" in steps:
        sh([sys.executable, HERE / "giong.py", proj])
    if "hinh" in steps:
        cmd = ["node", HERE / "render.mjs", proj]
        if draft:
            cmd += ["--scale", "0.5"]
        sh(cmd)
    if "nhac" in steps and not V.get("music", {}).get("file"):
        sh([sys.executable, HERE / "nhac.py", proj])
    if "am" in steps:
        sh([sys.executable, HERE / "tron_am.py", proj])
    out = proj / "out" / f"{slug}.mp4"
    if "xem" in steps and out.exists():
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)], capture_output=True, text=True)
        d = float(r.stdout.strip()); n = 12
        sh(["ffmpeg", "-y", "-loglevel", "error", "-i", out, "-vf", f"fps={n / d:.4f},scale=270:-1,tile=6x2", "-frames:v", "1", proj / "out" / "xem-truoc.jpg"])
    print(f"Xong sau {time.time() - t0:.0f} giây: {out}")
    if "--mo" in a and out.exists() and os.name == "nt":
        os.startfile(out)


if __name__ == "__main__":
    main()
