#!/usr/bin/env python3
"""VOA Learning English 초급 코스를 YouTube 재생목록에서 수집한다.

칸 아카데미에는 ESL(외국어로서의 영어) 과정이 없다. 영어 기초가 없는 학생을 위한
기초 과정은 VOA(Voice of America, 미국 정부 방송)의 무료 코스를 쓴다:

  voa-anna   Let's Learn English with Anna  — 어린이용 입문 (40레슨)
  voa-lle1   Let's Learn English Level 1    — 초급 (52레슨 + 말하기·발음 연습)
  voa-lle2   Let's Learn English Level 2    — 초중급 (30레슨)

산출물은 칸 코스와 같은 모양(data/parsed/<key>.json)이라 생성기가 그대로 읽는다.
영상 설명(요약 원문)도 함께 받아 data/video_summaries.json 에 합친다.

    python3 scripts/fetch_voa.py
"""
import json
import re
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARSED = ROOT / "data" / "parsed"
SUMMARIES = ROOT / "data" / "video_summaries.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36"

PLAYLISTS = {
    "anna": "PLd9hCvj34W5gfXecA2uPRsKv9q5L5nQng",
    "lle1": "PLd9hCvj34W5it4a-RMzhlwNJ-edf5HU3Q",
    "lle2": "PLd9hCvj34W5hWkRym8sljiEvEBJ1JGIu5",
}


def curl(args):
    return subprocess.run(
        ["curl", "-s", "--max-time", "40", "-H", "Accept-Language: en-US,en", "-A", UA] + args,
        capture_output=True).stdout.decode("utf-8", "ignore")


def seconds(txt):
    try:
        s = 0
        for part in txt.split(":"):
            s = s * 60 + int(part)
        return s
    except ValueError:
        return 0


def collect(node, vids, conts):
    if isinstance(node, dict):
        lock = node.get("lockupViewModel")
        if lock and lock.get("contentType", "").endswith("VIDEO"):
            title = (lock.get("metadata", {}).get("lockupMetadataViewModel", {})
                     .get("title", {}).get("content"))
            dur = 0
            for ov in lock.get("contentImage", {}).get("thumbnailViewModel", {}).get("overlays", []):
                for b in ov.get("thumbnailBottomOverlayViewModel", {}).get("badges", []):
                    dur = seconds(b.get("thumbnailBadgeViewModel", {}).get("text", "")) or dur
            vids.append({"youtube_id": lock.get("contentId"), "title": title, "duration_sec": dur})
        tok = node.get("continuationCommand", {}).get("token") if "continuationCommand" in node else None
        if tok:
            conts.append(tok)
        for v in node.values():
            collect(v, vids, conts)
    elif isinstance(node, list):
        for v in node:
            collect(v, vids, conts)


def fetch_playlist(pid):
    html = curl([f"https://www.youtube.com/playlist?list={pid}"])
    data = json.loads(re.search(r"var ytInitialData = (\{.*?\});</script>", html, re.S).group(1))
    key = re.search(r'"INNERTUBE_API_KEY":"([^"]+)"', html).group(1)
    ver = re.search(r'"INNERTUBE_CLIENT_VERSION":"([^"]+)"', html).group(1)
    vids, conts, seen_tok = [], [], set()
    collect(data, vids, conts)
    for _ in range(30):                      # 100편 넘는 목록은 이어 받기
        if not conts:
            break
        tok = conts.pop()
        if tok in seen_tok:
            continue
        seen_tok.add(tok)
        body = json.dumps({"context": {"client": {"clientName": "WEB", "clientVersion": ver,
                                                  "hl": "en", "gl": "US"}}, "continuation": tok})
        raw = curl(["-X", "POST", "-H", "Content-Type: application/json", "--data", body,
                    f"https://www.youtube.com/youtubei/v1/browse?key={key}&prettyPrint=false"])
        try:
            page = json.loads(raw)
        except json.JSONDecodeError:
            continue
        before, more = len(vids), []
        collect(page, vids, more)
        if len(vids) > before:
            conts.extend(more)
    out, seen = [], set()
    for v in vids:
        if v["youtube_id"] and v["youtube_id"] not in seen:
            seen.add(v["youtube_id"])
            out.append(v)
    return out


def description(youtube_id):
    html = curl([f"https://www.youtube.com/watch?v={youtube_id}"])
    m = re.search(r'"shortDescription":"((?:[^"\\]|\\.)*)"', html)
    if not m:
        return ""
    try:
        text = json.loads('"' + m.group(1) + '"')
    except json.JSONDecodeError:
        return ""
    # 첫 문단만 — 뒤쪽은 채널 홍보·링크
    first = re.split(r"\n\s*\n", text.strip())[0]
    first = re.sub(r"https?://\S+", "", first)
    first = re.sub(r"\s+", " ", first).strip()
    return first if len(first) >= 30 else ""


def lesson_no(title):
    m = re.search(r"Lesson\s*(\d+)", title, re.I)
    return int(m.group(1)) if m else None


def kind(title):
    if re.search(r"Speaking", title, re.I):
        return 1
    if re.search(r"Pronunc", title, re.I):
        return 2
    return 0


SKIP = re.compile(r"News Literacy|Bloopers|Introducing|Holiday|St\. Nicholas", re.I)


def clean_title(t):
    t = re.sub(r"\s*Let's Learn English with Anna Lesson \d+\s*$", "", t)
    t = re.sub(r"^Let's Learn English\s*[-–]?\s*(Level 2\s*[-–]?\s*)?", "", t).strip()
    return re.sub(r"\s+", " ", t)


def build(key, title, cefr, lessons, per_unit):
    """lessons: {번호: [영상…]} → 칸 코스와 같은 units/lessons/videos 구조"""
    nums = sorted(lessons)
    units = []
    for i in range(0, len(nums), per_unit):
        chunk = nums[i:i + per_unit]
        unit_lessons = []
        for n in chunk:
            vids = sorted(lessons[n], key=lambda v: (kind(v["title"]), -v["duration_sec"]))
            # 같은 종류의 재업로드는 하나만
            picked, seen_kind = [], set()
            for v in vids:
                k = kind(v["title"])
                if k in seen_kind:
                    continue
                seen_kind.add(k)
                picked.append(v)
            unit_lessons.append({
                "title": clean_title(picked[0]["title"]),
                "slug": f"{key}-lesson-{n}",
                "videos": [{
                    "title": clean_title(v["title"]),
                    "slug": f"voa/{v['youtube_id']}",
                    "youtube_id": v["youtube_id"],
                    "youtube_url": f"https://www.youtube.com/watch?v={v['youtube_id']}",
                    "duration_sec": v["duration_sec"],
                    "relative_url": "",
                } for v in picked],
            })
        units.append({"title": f"Lessons {chunk[0]}–{chunk[-1]}", "slug": f"{key}-u{len(units) + 1}",
                      "lessons": unit_lessons})
    return {
        "key": key, "tier": "T0", "subject": "rla", "slug": key,
        "scraped_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "voa-youtube", "source_org": "voa", "cefr": cefr,
        "course_title": title, "course_slug": key, "units": units,
    }


def main():
    raw = {k: fetch_playlist(pid) for k, pid in PLAYLISTS.items()}
    anna, l1, l2 = {}, {}, {}
    for v in raw["anna"]:
        n = lesson_no(v["title"])
        if n and not SKIP.search(v["title"]):
            anna.setdefault(n, []).append(v)
    pool = {v["youtube_id"]: v for k in ("lle1", "lle2") for v in raw[k]}
    for v in pool.values():           # Level 1 목록에 Level 2 영상이 섞여 있어 제목으로 가른다
        n = lesson_no(v["title"])
        if not n or SKIP.search(v["title"]):
            continue
        (l2 if re.search(r"Level\s*2", v["title"], re.I) else l1).setdefault(n, []).append(v)

    courses = [
        build("voa-anna", "Let's Learn English with Anna (VOA)", "A0–A1", anna, 10),
        build("voa-lle1", "Let's Learn English Level 1 (VOA)", "A1–A2", l1, 13),
        build("voa-lle2", "Let's Learn English Level 2 (VOA)", "A2–B1", l2, 10),
    ]
    PARSED.mkdir(parents=True, exist_ok=True)
    summaries = json.loads(SUMMARIES.read_text(encoding="utf-8")) if SUMMARIES.exists() else {}
    for c in courses:
        vids = [v for u in c["units"] for l in u["lessons"] for v in l["videos"]]
        got = 0
        for v in vids:
            if v["youtube_id"] in summaries:
                got += 1
                continue
            d = description(v["youtube_id"])
            if d:
                summaries[v["youtube_id"]] = {"en": d, "source": "voa"}
                got += 1
        (PARSED / f"{c['key']}.json").write_text(json.dumps(c, ensure_ascii=False, indent=2))
        lessons = sum(len(u["lessons"]) for u in c["units"])
        mins = round(sum(v["duration_sec"] for v in vids) / 60)
        print(f"{c['key']:<10} {lessons:>3}레슨 {len(vids):>4}편 {mins:>4}분 · 설명 {got}/{len(vids)}")
    SUMMARIES.write_text(json.dumps(summaries, ensure_ascii=False, sort_keys=True), encoding="utf-8")


if __name__ == "__main__":
    main()
