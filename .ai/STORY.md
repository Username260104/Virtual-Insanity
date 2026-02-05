# Project Story & Changelog

## 2026-02-05
- **[Fix] Transition Flicker & UI Polish**
    - **Context**: 전환 효과 시작 시 화면이 깜빡이는 문제와 디버그 UI 가독성 개선 필요.
    - **Change**:
        - `Effects.drawTransitionOut`: 조기 리턴(Early Return) 로직을 수정하여 마지막 프레임(t=1.0)까지 확실히 렌더링되도록 개선.
        - `index.html`: 디버그 오버레이 스타일 수정 (볼드 제거, 투명 배경, 흰색 폰트).
        - `app.js`: 불필요한 로그 제거.
    - **Result**: 깜빡임 없는 매끄러운 전환과 깔끔한 디버그 UI(점수만 표시) 완성.

- **[Improvement] Debug UI Cleanup**
    - **Context**: 화면을 가리는 불필요한 디버그 정보 제거 요청.
    - **Change**:
        - **Score Only**: 매치 스코어(숫자)를 제외한 모든 디버그 텍스트 및 체크박스 제거.
        - **Clean Canvas**: 캔버스 중앙에 출력되던 임시 디버그 텍스트 삭제.
    - **Result**: 사용자 몰입을 방해하지 않는 최소한의 정보만 표시.

- **[Feature] Transition Effect Refinement**
    - **Context**: `Virtual Insanity` 모드 종료 시 효과가 뚝 끊기지 않고 자연스럽게 사라지길 원함.
    - **Change**: 
        - **Fast Bezier Return**: 0.2초의 빠른 속도로 쫀득하게(Bezier Easing) 원상복구되는 효과 구현.
        - *Pixelation 시도 및 철회*: 초기엔 화질 열화(Glitch) 효과를 고려했으나, 깔끔한 복귀를 위해 선명한 고해상도 유지 방식으로 최종 결정.
    - **Result**: 포즈 해제 시 0.2초 만에 쫀득하고 깔끔하게 원상복구되는 고품질 전환 효과 완성.

- **[UI] UI Modernization**
    - **Context**: 기존 UI 디자인 개선 필요 (Glassmorphism).
    - **Change**: 사이드바 통합 및 Glassmorphism 스타일 적용.

- **[Feature] Reverse Initial Direction**
    - **Change**: 초기 방향 설정 로직 반전 적용.

- **[Doc] Project Initialization**
    - `.ai` 폴더의 `GEMINI.md`, `SPEC.md`, `CONVENTION.md` 학습 완료.
    - `task.md` 생성 및 작업 관리 시작.
