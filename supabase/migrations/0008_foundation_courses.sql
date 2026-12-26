-- 0008: 기초 과정(f1~f3) + 미얀마어 + 선별 밴드 확장
-- 대상 학생(미얀마 난민 아동 등 영어·학습 기반이 없는 학생)을 위해
-- GED 과정 앞에 기초 과정 3단계를 둔다. 여러 번 실행해도 안전하다.

-- 과정 키: 기초 과정 추가 (기존 2y·3y 값이 있어도 깨지지 않게 남겨 둔다)
alter table public.profiles drop constraint if exists profiles_target_duration_check;
alter table public.profiles add constraint profiles_target_duration_check
  check (target_duration in ('f1', 'f2', 'f3', '6m', '1y', '2y', '3y'));

alter table public.roadmaps drop constraint if exists roadmaps_target_duration_check;
alter table public.roadmaps add constraint roadmaps_target_duration_check
  check (target_duration in ('f1', 'f2', 'f3', '6m', '1y', '2y', '3y'));

alter table public.syllabus_templates drop constraint if exists syllabus_templates_duration_check;
alter table public.syllabus_templates add constraint syllabus_templates_duration_check
  check (duration in ('f1', 'f2', 'f3', '6m', '1y', '2y', '3y'));

-- 모국어: 미얀마어 추가
alter table public.profiles drop constraint if exists profiles_native_lang_check;
alter table public.profiles add constraint profiles_native_lang_check
  check (native_lang in ('en', 'ko', 'zh', 'th', 'my'));

-- 선별 밴드: 기초 단계 구분(pre_a1 → 기초1, a1 → 기초2, a2 → 기초3)
alter table public.profiles add column if not exists cefr_band text;
alter table public.profiles add column if not exists cefr_pct int;
alter table public.profiles add column if not exists curriculum_style text not null default 'parallel';
alter table public.profiles drop constraint if exists profiles_cefr_band_check;
alter table public.profiles add constraint profiles_cefr_band_check
  check (cefr_band in ('pre_a1', 'a1', 'a2', 'pre_a2', 'pre_b1', 'b1', 'b2', 'c1'));
alter table public.profiles drop constraint if exists profiles_curriculum_style_check;
alter table public.profiles add constraint profiles_curriculum_style_check
  check (curriculum_style in ('focus', 'parallel'));
