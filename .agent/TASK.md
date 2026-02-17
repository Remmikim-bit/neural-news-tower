# 🎯 Neural News Tower - 엔지니어링 고도화 및 기능 완성

> **시니어 프로그래머의 피드백을 반영한 리팩토링 및 기능 완성 로드맵**

## 🧭 Product North Star (절대 변경 금지)
아래 원칙은 제품 방향성의 고정 조건이며, 임의 변경하지 않는다.

1. Ground News 모티브를 유지한다.
2. 본문 중심의 뉴스 소비 경험을 해치지 않는다.
3. 과도한 카드/블록/키워드 나열로 시선을 분산시키지 않는다.
4. 데이터 시각화는 "의미 전달"이 최우선이며 장식 목적의 대시보드화를 금지한다.

### 고정 목표 A: 언론 편향/정보 오염도 분석
- 각 언론사의 시각 차이 + 다룬 비중을 기반으로 편향도와 정보 오염도를 분석한다.
- Hexagon 그래프/관계형 시각화처럼 맥락을 압축 전달하는 방식은 유지/고도화한다.
- 단순 키워드 나열형 UI는 지양한다.

### 고정 목표 B: 공급자 중심 -> 소비자 중심 전환
- 단편 기사 나열이 아니라, AI가 기사/단신을 수집해 "사건(Event) 묶음"으로 재구성한다.
- 기존 기사 이력을 연결해 타임라인 형태로 제공하여 이해 비용을 낮춘다.
- 메인의 Top 10은 "현재 시점(1시간 단위) 가장 핫한 사건" 중심으로 제공한다.
- 핫니스 알고리즘은 추후 개발(후보: Google Trends + X/Twitter + RSS 신호).
- 단신은 상단 티커 + 하단 짧은 목록으로 요약 제공한다.

### 고정 정보 구조 (IA)
- 메인 피드에 기사 카드를 길게 무한 나열하지 않는다.
- 핵심 10개 사건을 먼저 보여주고, 각 사건 진입 시 타임라인+본문으로 이어진다.
- 분석 모듈은 본문을 보조해야 하며 본문보다 앞에서 소비 흐름을 방해하지 않는다.

## 📌 핵심 목표
1. **아키텍처 개선**: 'God Component'(`App.tsx`) 분리 및 관심사 분리(SoC) 실현
2. **상태 관리 현대화**: 중앙 집중식 상태 관리 및 라우팅 도입
3. **기능 완성**: 미구현된 시각화 모듈 및 인터랙티브 요소 실제 동작 구현
4. **유지보수성 향상**: 설정 데이터 분리 및 타입 시스템 고도화

---

## 🏗️ Phase 0: 아키텍처 및 인프라 (Refactoring) - **우선 순위: 최고**

### 0.1 God Component (`App.tsx`) 분해
- [x] UI 컴포넌트 추출 및 파일 분리
  - `Header`, `Footer`, `MobileMenu`, `SearchModal`, `BreakingTicker`
  - `NewsFeed`, `ArticleCard`, `HeroCard`
- [x] 유틸리티 컴포넌트 추출
  - `BiasMeter`, `MarkdownViewer`, `WorldMap`, `EntityNetworkBlock`

### 0.2 설정 및 상수 데이터 분리 (`src/config/`)
- [x] 다국어 레이블(`LABELS`) 및 카테고리 맵(`CATEGORY_MAP`) 추출
- [x] 시스템 설정값(`CONFIG`) 및 정적 상수 데이터 이동

### 0.3 상태 관리 및 라우팅 시스템 도입
- [x] **중앙 상태 관리**: Zustand 또는 Context API를 활용한 전역 UI/데이터 상태 관리
- [x] **라우팅**: `react-router-dom` 도입 (게시글 상세, 그래프View 등 URL 연동)

### 0.4 타입 시스템 및 에러 핸들링
- [x] `types.ts` 파일을 도메인별로 분리 (`article.ts`, `ui.ts` 등)
- [x] `ErrorBoundary` 도입 및 전역 에러 UI/로깅 시스템 구축

---

## 🔍 Phase 1: 데이터 구조 및 모델링 (Data Architecture)

### 1.1 뉴스 데이터 모델 확장
- [x] `NewsArticle` 인터페이스 확장 (태그/키워드, 관련 기사 링크, 멀티미디어 지원)
- [ ] 작성자/편집자 및 출처 신뢰도 데이터 추가

### 1.2 사용자 및 반응 데이터
- [x] 북마크 및 읽기 기록 데이터 모델 설계
- [x] 개인화 설정 (테마, 관심 카테고리) 모델링

---

## 🛠️ Phase 2: 미구현 기능 완성 (Functional Completion)

### 2.1 인터랙티브 요소 구현
- [x] **Bookmark**: LocalStorage 기반 북마크 시스템 완성
- [x] **Share**: Web Share API 연동
- [x] **Search**: 실제 검색 알고리즘 연동

### 2.2 시각화 모듈 구현
- [x] **Entity Network**: D3.js 또는 React-Force-Graph 실제 데이터 매핑 및 인터랙션 구현
- [x] **Bias Analyzer**: 실제 감성 분석 알고리즘 고도화 및 시각화 반영

---

## ✅ 2026-02-16 진행 업데이트
- 북마크 전용 페이지(`/bookmarks`) 추가 및 기사/이벤트 단계 북마크 분리 조회 구현
- 인물 노드 맵(`/people-map`) 추가: 기사 엔티티 기반 노드/링크 생성 + ForceGraph 물리 파라미터 구성
- 그래프 페이지에서 인물 노드 맵으로 전환 버튼 제공

## ✅ 2026-02-17 진행 업데이트
- KR/EN 언어 토글을 전역 상태(`locale`)와 실제 뉴스 조회에 연결
- Supabase locale RPC(`get_latest_articles_localized`) + `ko -> en` fallback 조회 반영
- Supabase 목업 시드 SQL(`supabase/mock_seed.sql`) 추가 및 스키마 동기화 원칙 문서화
- `useNews` 훅을 locale별 상태 맵 구조로 개선하여 effect 내 동기 setState 경고 제거
- `TimelinePage` 분석 모듈을 본문 보조 영역으로 재배치 및 톤앤매너 정리
- `article_localizations`에 `ai_insight`, `contention_points` JSONB 컬럼 추가 (schema + seed 동시 반영)
- 사용자 피드백 반영: 본문 우선 레이아웃으로 재조정, 분석 모듈 톤다운, 테마 초기화 일관성 보정
- 메인 Top 10 카드 슬라이드 자동 순환/썸네일 스트립/전환 애니메이션 반영
- 로그인 기능 준비: `auth` REST 서비스 + `useAuthStore` + 앱 부트스트랩(hydrate) 추가

---

## 🧪 Phase 3: 테스트 및 안정화

### 3.1 성능 및 접근성
- [ ] 번들 최적화 (Code Splitting)
- [ ] 이미지 Lazy Loading 및 웹 최적화
- [ ] 접근성(A11y) 레이블 및 키보드 네비게이션 검증

### 3.2 배포 안정성
- [ ] Supabase RLS 정책 고도화
- [ ] Vercel 빌드 최적화 및 에러 트래킹 적용

---

## 🌐 Phase 4: 다국어(한국어/영어) + Supabase + N8N 연동

### 4.1 언어 선택 기능 작동
- [x] 전역 UI 상태에 `locale(ko/en)` 추가 및 로컬 저장
- [x] Header의 `KR | EN` 토글을 실제 상태 변경과 연결
- [x] 고정 `TEXT` 상수를 런타임 언어 선택 구조로 전환

### 4.2 Supabase 스키마 확장
- [x] `articles` 다국어 확장 전략 확정 (`article_localizations` 분리 구조 우선)
- [x] 마이그레이션 SQL 작성 및 문서 반영
- [x] 언어별 조회 + fallback(`ko -> en`) 쿼리 설계
- [x] 목업 시드 SQL(`supabase/mock_seed.sql`) 추가 및 스키마 동기화 원칙 문서화

### 4.3 n8n 파이프라인 정리
- [x] Firestore 용어/절차 제거 및 Supabase 업서트 절차로 통일
- [ ] 원문 언어 + 번역 결과(`ko`, `en`) 저장 플로우 정의
- [ ] 중복 방지 키(`source_url + published_at`) 정책 정의

### 4.4 인텔리전스 리포트 UI 고도화
- [x] `TimelinePage` 분석 모듈을 본문 보조 섹션으로 재배치
- [x] `BiasChart`를 실제 분석 데이터 연동형(Radar)으로 전환
- [x] `Contention Points`(Fact/Left/Right/AI Verdict) 비교 UI 구현
- [x] 키워드 클라우드 + 프레임 요약 + VS 카드 구성 적용

---

## 🧹 효율성 점검 메모
- [x] `useNews`의 불필요한 동기 상태 갱신 제거 (렌더링 안정화)
- [ ] 미사용 컴포넌트/타입 정리 후보 점검 (`src/components/report/DeepDiveReport.tsx`, `src/types/ui.ts` 일부 타입)
- [ ] 피드/타임라인 라우트 단위 코드 스플리팅 적용 (현재 번들 500KB+ 경고)

---

## 🧱 UX 리빌드 체크리스트 (North Star 준수)
- [x] 메인 피드: "Top 10 사건" 중심 레이아웃으로 재설계 (긴 기사 나열 제거)
- [x] 단신: 상단 티커 + 하단 압축 목록 2단 구성으로 재정렬
- [x] 타임라인 상세: 본문 중심 읽기 흐름 유지, 분석 모듈은 보조 패널로 축소
- [ ] 편향/오염도 시각화: 핵심 그래프 1~2개로 집중, 장식성 블록 제거
- [ ] 언어/테마 동작 품질: KO/EN, Light/Dark 초기 상태 및 전환 일관성 검증
- [x] Top 10 중앙 슬라이드: 자동 순환 + 썸네일 스트립 + 전환 애니메이션 적용

---

## 🔐 Auth 준비 체크리스트
- [x] Supabase Auth REST 기반 유틸 (`src/lib/auth.ts`) 준비
- [x] 전역 인증 상태 스토어 (`src/store/useAuthStore.ts`) 준비
- [x] 앱 시작 시 세션 복구(hydrate) 부트스트랩 연결
- [ ] 로그인/회원가입 UI 페이지 연결
- [ ] 보호 라우트 및 사용자 메뉴 연동

---

## 🚀 실행 우선순위 (Updated)

### 🔥 High (Phase 0 - 즉시 실행)
1. `App.tsx` 컴포넌트 파일 단위 분리
2. `src/config` 설정 데이터 추출
3. `react-router-dom` 라우팅 기본 구조 잡기

### ⚡ Medium (Phase 1 & 2)
1. Zustand를 활용한 전역 상태 관리 전환
2. Entity Network 실제 데이터 연동
3. 북마크 및 공유 기능 완성

### 🧊 Low
1. 애니메이션 디테일 조정
2. 추가 다국어 지원 (예: JP, CN)
3. 관리자 전용 데이터 업로드 도구

---

## 📦 최종 성과물 (Deliverables)

1. **클린 아키텍처**: 컴포넌트 중심의 모듈화된 폴더 구조
2. **확장된 데이터 모델**: 실제 서비스 운영 가능한 수준의 스키마
3. **완성된 서비스**: 모든 버튼과 시각화 요소가 실제 데이터와 연동됨
4. **구조화된 문서**: `DATA_STRUCTURE.md` 및 `ARCHITECTURE.md`
