# N8N News Intelligence Pipeline Guide

이 문서는 n8n으로 수집한 뉴스를 현재 Supabase 스키마(`articles`, `article_localizations`)에 맞춰 저장하는 기준입니다.

## 1. Workflow

```mermaid
graph LR
    Trigger[RSS/Webhook Trigger] --> Fetch[HTTP Request: Source Fetch]
    Fetch --> Normalize[Code Node: Normalize payload]
    Normalize --> Analyze[AI Agent: Extract entities/bias/summary]
    Analyze --> UpsertArticle[HTTP Request: Upsert articles]
    UpsertArticle --> UpsertLocKO[HTTP Request: Upsert ko localization]
    UpsertArticle --> UpsertLocEN[HTTP Request: Upsert en localization]
```

## 2. Canonical Fields

`public.articles` 업서트 시 최소 필드:

- `title`
- `summary`
- `content_markdown`
- `category`
- `source`
- `author` (선택)
- `editor` (선택)
- `source_trust_score` (선택, 0-100)
- `timestamp`
- `published_at`
- `source_url`
- `original_locale` (`ko` 또는 `en`)
- `bias`
- `tags` (text[])
- `entities` (text[])
- `event_id` (선택)

`public.article_localizations` 업서트 시 최소 필드:

- `article_id`
- `locale` (`ko` 또는 `en`)
- `title`
- `summary`
- `content_markdown`
- `translated_from_locale`
- `ai_summary` (선택)
- `ai_insight` (선택, jsonb)
- `contention_points` (선택, jsonb)

## 3. Dedup Policy

중복 방지는 아래 순서를 권장합니다.

1. 1차 키: `(source, source_external_id)`  
   소스가 고유 ID를 주는 경우.
2. 2차 키: `(source_url, published_at)`  
   고유 ID가 없을 때 fallback.

현재 `supabase/schema.sql`에는 `(source_url, published_at)` 유니크 인덱스가 포함됩니다.

## 4. Upsert Endpoint Example

n8n `HTTP Request` 노드에서 Supabase REST 사용:

- URL: `https://<project-ref>.supabase.co/rest/v1/articles?on_conflict=source_url,published_at`
- Method: `POST`
- Headers:
  - `apikey: <service_role_or_secure_server_key>`
  - `Authorization: Bearer <service_role_or_secure_server_key>`
  - `Prefer: resolution=merge-duplicates,return=representation`
  - `Content-Type: application/json`

본문은 배열 payload로 업서트:

```json
[
  {
    "title": "Example headline",
    "summary": "Example summary",
    "content_markdown": "## Body",
    "category": "WORLD",
    "source": "Example News",
    "timestamp": "2026-02-17T09:10:00Z",
    "published_at": "2026-02-17T09:00:00Z",
    "source_url": "https://example.com/news/123",
    "original_locale": "en",
    "bias": 48.5,
    "tags": ["diplomacy", "summit"],
    "entities": ["UN", "EU"]
  }
]
```

## 5. Localization Upsert

`article_localizations` 업서트:

- URL: `https://<project-ref>.supabase.co/rest/v1/article_localizations?on_conflict=article_id,locale`
- Method: `POST`
- Header `Prefer: resolution=merge-duplicates`

권장 순서:

1. `articles` 업서트 결과에서 `id` 확보
2. 원문 로케일이 아닌 번역 로케일(`ko` 또는 `en`) 먼저 업서트
3. 원문 로케일도 동일 구조로 기록하면 조회 일관성 확보 가능

## 6. Frontend Read Contract

프론트는 우선 RPC `get_latest_articles_localized`를 사용해 조회합니다.

- `p_locale`: 사용자 선택 언어
- `p_fallback_locale`: 기본 fallback (`ko -> en`, `en -> ko`)

따라서 n8n은 기사 저장 시 `original_locale`과 `article_localizations`를 함께 관리해야 언어 전환 시 품질이 유지됩니다.
