#!/usr/bin/env python3
"""GED 실라버스 생성기.

입력:
    data/parsed/<course>.json     scrape_khan.py 산출물 (코스→유닛→레슨→영상)
    config/ged_scope.json         GED 범위 필터 (들을 영상 / 뺄 영상 규칙)
    config/durations.json         기간별 트랙 배치 (6m/1y/2y/3y)
    config/video_overrides.json   (선택) 영상 단위 수동 포함/제외 오버라이드

출력:
    docs/syllabus/영상선별_<course>.md      코스별 영상 선별표 (포함/제외 + 사유 + 집계)
    docs/syllabus/실라버스_<기간>_<방식>_<레벨>.md   주차·일자별 상세 실라버스
    data/syllabus/<duration>.json           앱 시딩용 JSON (roadmap_days 원형)
    docs/syllabus/_검증_리포트.md            분량 vs 주차 배분 검증 (§6-3)

사용법:
    python scripts/generate_syllabus.py            # 전체 기간
    python scripts/generate_syllabus.py 6m 1y      # 특정 기간만
"""

import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARSED = ROOT / "data" / "parsed"
OUT_MD = ROOT / "docs" / "syllabus"
OUT_JSON = ROOT / "data" / "syllabus"

TIER_ORDER = {"T0": 0, "T1": 1, "T2": 2, "T3": 3}
TIER_NAMES = ["T0", "T1", "T2", "T3"]


def bump_tier(tier, bonus):
    return TIER_NAMES[min(TIER_ORDER[tier] + bonus, len(TIER_NAMES) - 1)]
DEFAULT_VIDEO_SEC = 7 * 60  # duration 누락 시 칸 평균치로 가정
SUBJECT_LABEL = {"math": "수학", "rla": "RLA(영어)", "science": "과학", "social": "사회"}


def load_json(path, default=None):
    if not path.exists():
        return default
    return json.loads(path.read_text())


def fmt_min(sec):
    return f"{round(sec / 60)}분"


def yt_link(v):
    if v.get("youtube_url"):
        return f"[{v['title']}]({v['youtube_url']})"
    return f"{v['title']} (youtube_id 미수집)"


# ---------------------------------------------------------------- 필터링

def unit_decision(course_key, unit_title, scope, duration_tier):
    """유닛 포함 여부: (action, priority, reason). action: include|exclude"""
    t = (unit_title or "").lower().strip()
    for entry in scope.get("global_exclude", []):
        if re.search(entry["match"], t):
            return "exclude", "normal", entry["reason"]
    rules = scope["courses"].get(course_key)
    if not rules:
        return "include", "normal", "필터 규칙 없음 → 기본 포함"

    if rules.get("default_action") == "exclude_unless_listed":
        for entry in rules.get("include", []):
            if re.search(entry["match"], t):
                tier_min = entry.get("tier_min", "T0")
                if TIER_ORDER[tier_min] > TIER_ORDER[duration_tier]:
                    return "exclude", "normal", f"{tier_min} 이상 기간에서만 포함 ({entry['reason']})"
                return "include", entry.get("priority", "normal"), entry["reason"]
        return "exclude", "normal", rules.get("exclude_reason_default", "GED 범위 밖")

    for entry in rules.get("exclude", []):
        if re.search(entry["match"], t):
            if duration_tier in entry.get("except_tiers", []):
                continue            # 기초 과정에서는 이 유닛이 바로 학습 대상이다
            return "exclude", "normal", entry["reason"]
    for entry in rules.get("optional", []):
        if re.search(entry["match"], t):
            return "include", "low", entry["reason"]
    return "include", "normal", "GED 범위 내"


def slice_course(courses_by_key, item):
    """재생목록 항목 → 코스. "arithmetic#4-12" 처럼 쓰면 4~12번째 유닛만 잘라 쓴다.

    한 코스를 여러 단계에 나눠 배치하기 위함 (기초 과정이 산수·VOA 코스를 단계별로 나눠 듣는다).
    """
    key, _, rng = item.partition("#")
    course = courses_by_key.get(key)
    if not course or not rng:
        return course
    a, _, b = rng.partition("-")
    lo, hi = int(a), int(b or a)
    out = dict(course)
    out["units"] = course["units"][lo - 1:hi]
    return out


def filter_course(course, scope, overrides, duration_tier, level_skips=None):
    """코스를 순회하며 영상별 결정 리스트 생성. 반환: (포함, GED범위 제외, 레벨배치 스킵)"""
    ov = (overrides or {}).get(course["key"], {})
    skips = (level_skips or {}).get(course["key"], [])
    included, excluded, level_skipped = [], [], []
    for unit in course["units"]:
        action, priority, reason = unit_decision(course["key"], unit["title"], scope, duration_tier)
        skip_hit = next((s for s in skips
                         if re.search(s["match"], (unit["title"] or "").lower().strip())), None)
        for lesson in unit["lessons"]:
            for rank, v in enumerate(lesson["videos"]):
                v_action, v_reason = action, reason
                if v.get("slug") in ov.get("exclude", {}):
                    v_action, v_reason = "exclude", ov["exclude"][v["slug"]]
                elif v.get("slug") in ov.get("include", {}):
                    v_action, v_reason = "include", ov["include"][v["slug"]]
                rec = {
                    "course": course["key"], "course_title": course["course_title"],
                    "subject": course["subject"],
                    "source": course.get("source_org", "khan"),
                    "unit": unit["title"], "lesson": lesson["title"],
                    "title": v["title"], "slug": v.get("slug"),
                    "youtube_id": v.get("youtube_id"), "youtube_url": v.get("youtube_url"),
                    "duration_sec": v.get("duration_sec") or DEFAULT_VIDEO_SEC,
                    "priority": priority, "reason": v_reason, "rank": rank,
                }
                if v_action == "include" and skip_hit:
                    rec["trim_reason"] = skip_hit["reason"]
                    level_skipped.append(rec)
                elif v_action == "include":
                    included.append(rec)
                else:
                    excluded.append(rec)
    return included, excluded, level_skipped


# ---------------------------------------------------------------- 스케줄링

def build_slot_map(dur, session):
    """(week, dow) -> {track_name: minutes}

    track['daily_min']은 고정 분량이 아니라 **비중**으로 쓴다. 같은 날 여러 트랙이
    겹칠 때 고정값을 그대로 더하면 하루 합계가 약속한 daily_total_min을 넘어버리므로
    (예: 2년 과정 1~20주 = 45분 약속에 실제 85분), 활성 트랙의 비중대로 예산을 나눈다.
    track['days']가 있으면 해당 요일에만 배치한다 (병렬형의 과학/사회 격일 배치).
    """
    budget = dur["daily_total_min"] - session["warmup_min"] - session["checkin_min"]
    int_start, int_end = dur["integration"]["weeks"]
    slots = {}
    for week in range(1, dur["weeks"] + 1):
        for dow in range(1, dur["study_days_per_week"] + 1):
            if int_start <= week <= int_end:
                slots[(week, dow)] = {}
                continue
            active = [t for t in dur["tracks"]
                      if t["weeks"][0] <= week <= t["weeks"][1]
                      and (not t.get("days") or dow in t["days"])]
            if not active:
                slots[(week, dow)] = {}
                continue
            wsum = sum(t["daily_min"] for t in active)
            alloc = {t["name"]: round(budget * t["daily_min"] / wsum) for t in active}
            # 반올림 잔여는 비중이 가장 큰 트랙이 흡수 (하루 합계 = budget 보장)
            top = max(active, key=lambda t: t["daily_min"])["name"]
            alloc[top] += budget - sum(alloc.values())
            slots[(week, dow)] = alloc
    return slots


def schedule_duration(dur_key, dur, courses_by_key, scope, overrides, session, level):
    weeks_total = dur["weeks"]
    days_per_week = dur["study_days_per_week"]
    video_ratio = session["video_ratio"]
    tier = bump_tier(dur["tier"], level.get("tier_bonus", 0))
    level_skips = level.get("skips", {})
    tag = f"{dur['label']}·{level['label']}"
    slots = build_slot_map(dur, session)
    track_minutes = {}          # 트랙별 총 배정 분 (용량 산출·문서 표기용)
    for alloc in slots.values():
        for name, m in alloc.items():
            track_minutes[name] = track_minutes.get(name, 0) + m

    # 트랙별 영상 큐 구성
    warnings = []
    queues, selections, track_trims, track_playlists = {}, {}, {}, {}
    for track in dur["tracks"]:
        playlist = list(track["playlist"])
        for extra in level.get("extra_playlist", {}).get(track["name"], []):
            if extra not in playlist:
                playlist.append(extra)
        q, skipped = [], []
        # 코스 간 중복 제거: 같은 영상이 여러 코스에 들어 있는 경우가 있다
        # (예: sat-reading-writing의 Get Ready = sat-rw-full의 Foundations,
        #  두 코스의 SAT Grammar practice도 동일). 앞선 코스 것을 남긴다.
        seen_ids: set[str] = set()
        for key in playlist:
            course = slice_course(courses_by_key, key)
            if not course:
                continue
            inc, exc, lvl_skip = filter_course(course, scope, overrides, tier, level_skips)
            # 선별표는 코스 단위로 남긴다 (유닛 범위 항목은 같은 코스 표에 합친다)
            base = key.partition("#")[0]
            prev = selections.get(base, ([], []))
            selections[base] = (prev[0] + inc, prev[1] + exc)
            fresh = []
            for v in inc:
                vid = v.get("youtube_id")
                if vid and vid in seen_ids:
                    continue
                if vid:
                    seen_ids.add(vid)
                fresh.append(v)
            q.extend(fresh)
            skipped.extend(lvl_skip)
        # 트랙 용량(영상 예산)에 맞춰 자동 선별:
        #   1) low-priority 유닛 영상부터 제외
        #   2) 그래도 초과하면 레슨 대표(1번째) 영상을 전부 지키고,
        #      남는 용량만큼 2번째·3번째… 예제 영상을 순서대로 채움 (breadth-first)
        ratio = track.get("video_ratio", video_ratio)
        capacity_sec = track_minutes.get(track["name"], 0) * 60 * ratio
        total_sec = sum(v["duration_sec"] for v in q)
        trimmed = list(skipped)  # 레벨 배치로 건너뛴 영상도 제외 목록에 기록
        if total_sec > capacity_sec:
            low = [v for v in q if v["priority"] == "low"]
            if low:
                for v in low:
                    v = dict(v); v["trim_reason"] = "우선순위 낮은 유닛 (기간 내 시간 제약)"
                    trimmed.append(v)
                q = [v for v in q if v["priority"] != "low"]
                total_sec = sum(v["duration_sec"] for v in q)
        if total_sec > capacity_sec:
            kept_idx, used = set(), 0.0
            for rank_level in range(0, max(v["rank"] for v in q) + 1):
                layer = [(i, v) for i, v in enumerate(q) if v["rank"] == rank_level]
                if rank_level == 0:  # 레슨 대표 영상은 무조건 포함
                    for i, v in layer:
                        kept_idx.add(i); used += v["duration_sec"]
                    continue
                for i, v in layer:
                    if used + v["duration_sec"] <= capacity_sec:
                        kept_idx.add(i); used += v["duration_sec"]
            for i, v in enumerate(q):
                if i not in kept_idx:
                    v = dict(v); v["trim_reason"] = "레슨 내 추가 예제 영상 (대표 영상 우선, 시간 제약)"
                    trimmed.append(v)
            q = [v for i, v in enumerate(q) if i in kept_idx]
            total_sec = used
        if trimmed:
            n_lvl = sum(1 for v in trimmed if "배치" in v["trim_reason"])
            warnings.append(
                f"[{tag}/{track['label']}] 선별: {len(q)}개 유지 "
                f"({round(total_sec / 60)}분 / 용량 {round(capacity_sec / 60)}분), "
                f"레벨 스킵 {n_lvl}개 + 시간제약 제외 {len(trimmed) - n_lvl}개")
        track_trims[track["name"]] = trimmed
        track_playlists[track["name"]] = playlist
        queues[track["name"]] = q

    days = []
    cursors = {name: 0 for name in queues}
    # 큐가 용량보다 짧으면(B1+ 영어처럼) 앞에서 다 써버려 뒤쪽이 텅 빈다.
    # 그런 트랙은 하루 영상 예산을 남은 분량 기준으로 낮춰 전 기간에 고르게 편다.
    essay_dow = session.get("essay_weekday")
    spread, slots_left, remain_sec, debt = set(), {}, {}, {}
    for track in dur["tracks"]:
        name = track["name"]
        q = queues[name]
        if not q:
            continue
        n_days = sum(1 for (w, d0), a in slots.items() if name in a
                     and not (name == "english" and essay_dow and d0 == essay_dow))
        if not n_days:
            continue
        total_sec = sum(v["duration_sec"] for v in q)
        nominal = track_minutes.get(name, 0) * 60 * track.get("video_ratio", video_ratio)
        if total_sec < nominal:
            spread.add(name)
            slots_left[name] = n_days
            remain_sec[name] = total_sec
            # 첫날에 새 영상이 반드시 나오도록 이월분을 채워서 시작한다
            # (0에서 시작하면 하루 0.6편 페이스일 때 1일차가 영상 없이 비어버린다)
            debt[name] = max(0.0, 1.0 - len(q) / n_days)
    int_start, int_end = dur["integration"]["weeks"]
    review_only = dur["integration"].get("kind") == "review"
    if review_only:      # 기초 과정: 이 단계에서 배운 과목만 돌며 복습
        mock_cycle = list(dict.fromkeys(
            {"english": "rla"}.get(t["name"], t["name"]) for t in dur["tracks"]))
    else:
        mock_cycle = ["math", "rla", "science", "social"]
    last_vids = {}        # 트랙별 직전 레슨 영상 — 새 영상이 없는 날 복습용

    for week in range(1, weeks_total + 1):
        for dow in range(1, days_per_week + 1):
            day = {"week": week, "day": dow, "blocks": []}
            day["blocks"].append({"type": "warmup", "minutes": session["warmup_min"],
                                  "note": "복습 큐 5문항 (오답 간격 반복)"})
            if int_start <= week <= int_end:
                subj = mock_cycle[(dow - 1) % len(mock_cycle)]
                total_min = dur["daily_total_min"] - session["warmup_min"] - session["checkin_min"]
                last_two = week > int_end - 2 and not review_only
                day["blocks"].append({
                    "type": "mock" if last_two else "integration",
                    "subject": subj, "minutes": total_min,
                    "note": ("풀-모의고사 + 오답 분석" if last_two
                             else f"{SUBJECT_LABEL[subj]} 단계 복습 — 이 단계에서 배운 내용 다시 풀기" if review_only
                             else f"{SUBJECT_LABEL[subj]} 취약 스킬 복습 + 실전 문항 세트"),
                })
            else:
                alloc = slots[(week, dow)]
                essay_today = bool(session.get("essay_weekday")) and dow == session["essay_weekday"]
                for track in dur["tracks"]:
                    track_min = alloc.get(track["name"])
                    if not track_min:
                        continue
                    if essay_today and track["name"] == "english":
                        # 그날 영어 시간은 통째로 서술형 작성. 영상 큐는 건드리지 않는다.
                        day["blocks"].append({
                            "type": "essay", "subject": "rla", "track": "english",
                            "label": track["label"], "minutes": track_min,
                            "note": "GED 서술형(Extended Response) 작성 + AI 채점·피드백",
                        })
                        continue
                    q, cur = queues[track["name"]], cursors[track["name"]]
                    t_ratio = track.get("video_ratio", video_ratio)
                    name = track["name"]
                    vids, used = [], 0
                    if name in spread:
                        # 콘텐츠가 기간보다 적은 트랙: 시간이 아니라 '편수'로 페이싱한다.
                        # 시간 기준으로 하루 최소 1편을 강제하면 계획보다 빨리 소진돼
                        # 뒤쪽 수십 일이 통째로 비어버린다. 소수점은 이월해 정확히 맞춘다.
                        left = len(q) - cur
                        debt[name] += left / max(1, slots_left[name])
                        take = int(debt[name])
                        debt[name] -= take
                        slots_left[name] -= 1
                        for _ in range(take):
                            if cur >= len(q):
                                break
                            vids.append(q[cur]); used += q[cur]["duration_sec"]; cur += 1
                    else:
                        budget = track_min * 60 * t_ratio
                        # 마지막 영상은 예산을 약간 초과해도 배치 (빈틈 방지)
                        while cur < len(q) and (not vids or used < budget):
                            vids.append(q[cur])
                            used += q[cur]["duration_sec"]
                            cur += 1
                    if name in spread:
                        remain_sec[name] = max(0, remain_sec[name] - used)
                    cursors[track["name"]] = cur
                    practice_min = round(track_min * (1 - t_ratio))
                    block = {"type": "study", "track": track["name"], "label": track["label"],
                             "minutes": track_min, "videos": vids,
                             "practice_minutes": practice_min}
                    if vids:
                        last_vids[name] = [v for v in vids if v["lesson"] == vids[-1]["lesson"]]
                    elif track.get("review_on_empty") and last_vids.get(name):
                        block["videos"] = last_vids[name]
                        block["review"] = True
                        block["note"] = "복습 — 지난 강의를 다시 보고 따라 말하기"
                    else:
                        block["note"] = "영상 큐 소진 → 문항 연습·복습으로 대체"
                    day["blocks"].append(block)
            if dow == days_per_week:
                day["blocks"].append({"type": "weekly_test", "note": f"위클리 테스트 (이번 주 범위 문항)"})
                if week % 4 == 0:
                    day["blocks"].append({"type": "monthly_test", "note": "먼슬리 테스트 (최근 4주 누적 범위)"})
            day["blocks"].append({"type": "checkin", "minutes": session["checkin_min"],
                                  "note": "이해도 자가평가 + 질문 등록"})
            days.append(day)

    # 큐 소진/초과 검증 (§6-3)
    for track in dur["tracks"]:
        q, cur = queues[track["name"]], cursors[track["name"]]
        if cur < len(q):
            remain = q[cur:]
            remain_min = round(sum(v["duration_sec"] for v in remain) / 60)
            slot_days = sum(1 for a in slots.values() if track["name"] in a) or 1
            per_day = (track_minutes.get(track["name"], 0) / slot_days) \
                * track.get("video_ratio", video_ratio)
            extra_days = math.ceil(remain_min / per_day) if per_day else 0
            extra_weeks = math.ceil(extra_days / days_per_week)
            warnings.append(
                f"[{tag}/{track['label']}] 영상 {len(remain)}개({remain_min}분) 미배치 — "
                f"트랙 주차를 약 {extra_weeks}주 늘리거나 범위 축소 필요")
        else:
            # 소진 시점 계산
            total = len(q)
            warnings.append(
                f"[{tag}/{track['label']}] 영상 {total}개 전부 배치 완료") if total else None

    return {"days": days, "selections": selections, "warnings": [w for w in warnings if w],
            "track_trims": track_trims, "track_playlists": track_playlists, "tier": tier,
            "track_minutes": track_minutes, "slots": slots,
            "track_labels": {t["name"]: t["label"] for t in dur["tracks"]}}


# ---------------------------------------------------------------- 출력

def write_selection_docs(all_selections, courses_by_key):
    OUT_MD.mkdir(parents=True, exist_ok=True)
    for key, (inc, exc) in all_selections.items():
        course = courses_by_key[key]
        lines = [f"# 영상 선별표 — {course['course_title']}", "",
                 f"- 코스: `{course.get('slug', key)}` / 과목: {SUBJECT_LABEL.get(course['subject'], course['subject'])} / 티어: {course.get('tier')}",
                 f"- **들을 영상: {len(inc)}개 ({fmt_min(sum(v['duration_sec'] for v in inc))})** / "
                 f"뺄 영상: {len(exc)}개 ({fmt_min(sum(v['duration_sec'] for v in exc))})", ""]
        for section, videos in (("## ✅ 들을 영상", inc), ("## ❌ 뺄 영상", exc)):
            lines += ["", section, ""]
            cur_unit = None
            for v in videos:
                if v["unit"] != cur_unit:
                    cur_unit = v["unit"]
                    lines += ["", f"### {cur_unit}", ""]
                excluded = videos is exc
                mark = "❌" if excluded else ("🔹" if v["priority"] == "low" else "✅")
                note = f" · _{v['reason']}_" if excluded or v["priority"] == "low" else ""
                lines.append(f"- {mark} {yt_link(v)} — {fmt_min(v['duration_sec'])} · {v['lesson']}{note}")
        (OUT_MD / f"영상선별_{key}.md").write_text("\n".join(lines))


SESSION: dict = {}
ENG_RATIO: float = 0.4


def write_syllabus_md(dur_key, dur, result, level, style):
    name = f"{dur['label']}_{style['label']}_{level['label']}"
    lines = [f"# GED 실라버스 — {dur['label']} 과정 · {style['label']} · {level['label']} 레벨", "",
             f"> {style['summary']}", "",
             f"- 총 {dur['weeks']}주 / 주 {dur['study_days_per_week']}일 학습 / 티어 {result['tier']}",
             f"- 하루 {dur['daily_total_min']}분: 워밍업 {SESSION['warmup_min']}분 → 트랙 학습 → "
             f"체크인 {SESSION['checkin_min']}분",
             f"- 트랙 학습은 영상 {round(SESSION['video_ratio'] * 100)}% + 문항 {round((1 - SESSION['video_ratio']) * 100)}% "
             f"(영어는 영상 {round(ENG_RATIO * 100)}% — B1 이상 전제로 읽기·문항·서술형 비중을 높임)",
             f"- 주 {SESSION.get('essay_weekday', 0) and 1}회 서술형 작성 (금요일 영어 시간)"
             if SESSION.get("essay_weekday") else "",
             f"- 레벨: **{level['label']}** — 배치 테스트 결과에 따라 결정 (docs/배치테스트_설계.md)",
             ""]
    if dur.get("milestone"):
        lines += [f"> 📌 {dur['milestone']}", ""]
    lines += ["## 트랙 배치", "", "| 트랙 | 주차 | 1일 배정 | 코스 순서 | 배치 영상 | 스킵·제외 |", "|---|---|---|---|---|---|"]
    dow_names = ["월", "화", "수", "목", "금", "토", "일"]
    for t in dur["tracks"]:
        q_n = sum(1 for d in result["days"] for b in d["blocks"]
                  if b.get("track") == t["name"] for _ in b.get("videos", []))
        trims = result["track_trims"].get(t["name"], [])
        playlist = result["track_playlists"].get(t["name"], t["playlist"])
        mins = sorted({a[t["name"]] for a in result["slots"].values() if t["name"] in a})
        span = f"{mins[0]}분" if len(mins) < 2 else f"{mins[0]}~{mins[-1]}분"
        when = f"{t['weeks'][0]}–{t['weeks'][1]}주"
        if t.get("days"):
            when += " (" + "·".join(dow_names[d - 1] for d in t["days"]) + ")"
        lines.append(f"| {t['label']} | {when} | {span} | "
                     f"{' → '.join(playlist)} | {q_n}개 | {len(trims)}개 |")
    lines += [f"| 실전 통합 | {dur['integration']['weeks'][0]}–{dur['integration']['weeks'][1]}주 | 전체 | 4과목 순환 + 모의고사 | — | — |", ""]
    if any(result["track_trims"].values()):
        lines += [f"> ⚠️ 레벨 배치 스킵·시간 제약으로 제외된 영상 목록: [제외목록_{name}.md](제외목록_{name}.md)", ""]

    cur_week = None
    for day in result["days"]:
        if day["week"] != cur_week:
            cur_week = day["week"]
            lines += ["", f"## {cur_week}주차", ""]
        parts = []
        for b in day["blocks"]:
            if b["type"] == "study":
                if b["videos"]:
                    vids = "<br>".join(f"▸ {yt_link(v)} ({fmt_min(v['duration_sec'])})" for v in b["videos"])
                    parts.append(f"**{b['label']} {b['minutes']}분** — 영상 {len(b['videos'])}개 + 문항 {b['practice_minutes']}분<br>{vids}")
                else:
                    parts.append(f"**{b['label']} {b['minutes']}분** — {b.get('note', '문항 연습')}")
            elif b["type"] in ("integration", "mock"):
                icon = "📝" if b["type"] == "mock" else "🔄"
                parts.append(f"{icon} **{SUBJECT_LABEL[b['subject']]} {b['minutes']}분** — {b['note']}")
            elif b["type"] == "weekly_test":
                parts.append("🧪 위클리 테스트")
            elif b["type"] == "monthly_test":
                parts.append("🏁 먼슬리 테스트")
        lines.append(f"**Day {day['day']}**")
        lines.append("")
        for p in parts:
            lines.append(f"- {p}")
        lines.append("")
    # name에 방식이 들어 있다. 여기서 빠뜨리면 집중형이 병렬형에 덮어써진다.
    (OUT_MD / f"실라버스_{name}.md").write_text("\n".join(lines))


def write_trim_md(dur, result, level, style):
    """기간·레벨별 제외 영상 목록 (레벨 배치 스킵 + 시간 제약)."""
    if not any(result["track_trims"].values()):
        return
    lines = [f"# 제외 목록 — {dur['label']} 과정 · {style['label']} · {level['label']} 레벨", "",
             "레벨 배치(배치 테스트 통과 가정)로 건너뛰었거나, 하루 학습시간 안에 배치할 수 없어 제외된 영상.",
             "취약 스킬 보충 계획 수립 시 우선 복원 대상.", ""]
    for name, trims in result["track_trims"].items():
        if not trims:
            continue
        lines += [f"## {result['track_labels'].get(name, name)} 트랙 — {len(trims)}개 "
                  f"({fmt_min(sum(v['duration_sec'] for v in trims))})", ""]
        cur = None
        for v in trims:
            head = (v["course_title"], v["unit"])
            if head != cur:
                cur = head
                lines += [f"### {v['course_title']} › {v['unit']}", ""]
            lines.append(f"- {yt_link(v)} — {fmt_min(v['duration_sec'])} · {v['lesson']} · _{v['trim_reason']}_")
        lines.append("")
    (OUT_MD / f"제외목록_{dur['label']}_{style['label']}_{level['label']}.md").write_text("\n".join(lines))


def main():
    only = set(sys.argv[1:])
    scope = load_json(ROOT / "config" / "ged_scope.json")
    durations_cfg = load_json(ROOT / "config" / "durations.json")
    overrides = load_json(ROOT / "config" / "video_overrides.json", {})

    courses_by_key = {}
    for f in PARSED.glob("*.json"):
        if f.name.startswith("_"):
            continue
        c = load_json(f)
        if c and c.get("units"):
            courses_by_key[c["key"]] = c
    if not courses_by_key:
        sys.exit("data/parsed/ 에 코스 데이터가 없습니다. 먼저 scripts/scrape_khan.py 를 실행하세요.")

    OUT_JSON.mkdir(parents=True, exist_ok=True)
    OUT_MD.mkdir(parents=True, exist_ok=True)
    all_warnings, merged_selections = [], {}

    levels = load_json(ROOT / "config" / "levels.json")["levels"]
    dur_filter = only & set(durations_cfg["durations"])   # 인자: 기간 키(6m 등)·레벨 키(adv 등) 혼용 가능
    level_filter = only & set(levels)
    global SESSION, ENG_RATIO
    SESSION = durations_cfg["session"]
    ENG_RATIO = next(
        (t.get("video_ratio", SESSION["video_ratio"])
         for d0 in durations_cfg["durations"].values()
         for st in d0.get("styles", {}).values()
         for t in st["tracks"] if t["name"] == "english"),
        SESSION["video_ratio"])
    styles = durations_cfg["styles"]
    style_filter = only & set(styles)
    for dur_key, dur_base in durations_cfg["durations"].items():
        if dur_filter and dur_key not in dur_filter:
            continue
        for style_key, style in styles.items():
            if style_filter and style_key not in style_filter:
                continue
            # 커리큘럼 방식은 트랙 배치만 갈아끼운다 (주차·하루 분량·티어는 공통)
            dur = dict(dur_base)
            override = dur_base.get("styles", {}).get(style_key)
            if not override:
                continue
            dur["tracks"] = override["tracks"]
            dur["integration"] = override["integration"]
            missing = [k for t in dur["tracks"] for k in t["playlist"]
                       if k.partition("#")[0] not in courses_by_key]
            if missing:
                all_warnings.append(
                    f"[{dur['label']}/{style['label']}] 코스 데이터 누락: {sorted(set(missing))} — 해당 코스 없이 생성됨")
            # 과정별 세션 설정 덮어쓰기 (기초 과정은 워밍업·체크인이 짧고 서술형이 없다)
            session = {**durations_cfg["session"], **dur.get("session", {})}
            SESSION = session
            for level_key, level in levels.items():
                if level_filter and level_key not in level_filter:
                    continue
                if dur.get("levels") and level_key not in dur["levels"]:
                    continue            # 기초 과정은 레벨 구분 없이 한 벌만 만든다
                result = schedule_duration(dur_key, dur, courses_by_key, scope, overrides,
                                           session, level)
                if level_key == "basic":
                    merged_selections.update(result["selections"])
                write_syllabus_md(dur_key, dur, result, level, style)
                write_trim_md(dur, result, level, style)
                (OUT_JSON / f"{dur_key}_{level_key}_{style_key}.json").write_text(json.dumps(
                    {"duration": dur_key, "label": dur["label"], "level": level_key,
                     "level_label": level["label"], "style": style_key,
                     "style_label": style["label"], "days": result["days"]},
                    ensure_ascii=False))
                all_warnings.extend(result["warnings"])
                print(f"{dur['label']}·{style['label']}·{level['label']}: {len(result['days'])}일 생성")

    write_selection_docs(merged_selections, courses_by_key)

    report = ["# 분량 검증 리포트 (§6-3)", "",
              "생성 시각 기준, 트랙별 영상 배치 결과와 조정 필요 사항.", ""]
    report += [f"- {w}" for w in all_warnings]
    (OUT_MD / "_검증_리포트.md").write_text("\n".join(report))
    print("검증 리포트 -> docs/syllabus/_검증_리포트.md")


if __name__ == "__main__":
    main()
