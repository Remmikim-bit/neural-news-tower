# UI State QA Checklist

디자인 변경 없이 상태 일관성만 검증하기 위한 체크리스트입니다.

## 1. Theme Initialization

1. 브라우저 Local Storage에서 `nn.theme.v1`, `theme` 키를 제거한다.
2. OS 테마가 Dark이면 첫 로드 시 Dark 클래스가 적용되는지 확인한다.
3. OS 테마가 Light이면 첫 로드 시 Light 클래스가 적용되는지 확인한다.

## 2. Theme Toggle Persistence

1. 헤더 테마 토글을 눌러 Dark로 전환한다.
2. 페이지 새로고침 후 Dark 유지 여부를 확인한다.
3. 다시 Light로 전환하고 새로고침 후 유지 여부를 확인한다.
4. Local Storage에 `nn.theme.v1`이 기록되고 `theme` 키가 제거되는지 확인한다.

## 3. Locale Persistence

1. 헤더에서 `KR` 선택 후 새로고침한다.
2. 메뉴/탭 텍스트가 한국어로 유지되는지 확인한다.
3. `EN` 선택 후 새로고침한다.
4. 메뉴/탭 텍스트가 영어로 유지되는지 확인한다.

## 4. Auth Guard Sanity

1. 로그아웃 상태에서 `/bookmarks` 진입 시 `/auth`로 리다이렉트되는지 확인한다.
2. 로그인 성공 후 이전 경로(`/bookmarks`)로 복귀되는지 확인한다.
