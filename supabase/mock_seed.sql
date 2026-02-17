-- Neural News Tower: mock data seed for Supabase
-- Keep this file in sync with supabase/schema.sql whenever schema changes.

BEGIN;

WITH generated_articles AS (
  INSERT INTO public.articles (
    slug,
    title,
    summary,
    content_markdown,
    category,
    source,
    author,
    editor,
    source_trust_score,
    "timestamp",
    published_at,
    original_locale,
    reading_time,
    bias,
    tags,
    image_url,
    priority,
    featured,
    source_url
  )
  SELECT
    'news-' || to_char(now(), 'YYYYMMDD') || '-' || s.i || '-' || substr(md5(random()::text), 1, 6),
    CASE
      WHEN random() > 0.5 THEN 'Global Tech Trends Report 2026 #' || s.i
      ELSE '2026년 글로벌 기술 동향 보고서 #' || s.i
    END,
    '자동 생성된 요약문입니다. This is an auto-generated summary.',
    E'## 본문 내용\n\n이곳은 마크다운 형식의 본문입니다.\n\n* 중요 포인트 1\n* 중요 포인트 2',
    (ARRAY['WORLD', 'TECH', 'BUSINESS', 'SCIENCE', 'ENTERTAINMENT'])[floor(random() * 5 + 1)],
    (ARRAY['Neural News', 'Tech Daily', 'Global Times'])[floor(random() * 3 + 1)],
    (ARRAY['Alex Kim', 'Jordan Lee', 'Taylor Park'])[floor(random() * 3 + 1)],
    (ARRAY['Casey Choi', 'Morgan Han', 'Jamie Yoon'])[floor(random() * 3 + 1)],
    round((random() * 40 + 60)::numeric, 2),
    now() - (random() * interval '30 days'),
    now() - (random() * interval '30 days'),
    CASE WHEN random() > 0.5 THEN 'en' ELSE 'ko' END,
    floor(random() * 10 + 1)::int,
    (random() * 100)::numeric(5,2),
    ARRAY['AI', 'Future', 'Tech'],
    'https://picsum.photos/seed/' || s.i || '/800/600',
    floor(random() * 5)::int,
    (random() > 0.8),
    'https://example.com/news/' || s.i
  FROM generate_series(1, 25) AS s(i)
  RETURNING id, title, original_locale
)
INSERT INTO public.article_localizations (
  article_id,
  locale,
  title,
  summary,
  content_markdown,
  ai_summary,
  ai_insight,
  contention_points,
  translated_from_locale,
  quality_score
)
SELECT
  ga.id,
  CASE WHEN ga.original_locale = 'en' THEN 'ko' ELSE 'en' END,
  '[번역] ' || ga.title,
  '이것은 번역된 요약문입니다. Translated Summary.',
  E'## 번역된 본문\n\n내용이 번역되었습니다.',
  'AI가 요약한 내용입니다.',
  jsonb_build_object(
    'tilt_score', round((random() * 100)::numeric, 0),
    'polarization_index', round((random() * 100)::numeric, 0),
    'keywords', jsonb_build_array('위기', '대응', '정책')
  ),
  jsonb_build_array(
    jsonb_build_object(
      'fact', '공식 발표가 있었다.',
      'left_view', '사회적 안전망 강화 필요',
      'right_view', '재정 건전성 우선',
      'ai_verdict', '양측 쟁점 모두 근거 비교가 필요'
    )
  ),
  ga.original_locale,
  95.5
FROM generated_articles ga;

COMMIT;
