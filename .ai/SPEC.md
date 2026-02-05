# Virtual Insanity 프로젝트 명세서 (SPEC)

## 1. 개요
사용자가 웹캠 앞에서 Jamiroquai의 'Virtual Insanity' 뮤직비디오 속 상징적인 포즈(손을 뻗는 동작)를 취하면, 배경이 사라지고 사용자가 카메라 쪽으로 미끄러져 오는 듯한 시각 효과와 음악이 재생되는 인터랙티브 웹 애플리케이션.

## 2. 기능 요구사항
### 2.1. 웹캠 및 비디오 처리
- 웹캠 스트림을 실시간으로 획득하여 분석 및 렌더링에 사용.
- 사용자는 화면에서 자신의 모습을 거울 모드로 확인 가능.

### 2.2. 포즈 인식 (Pose Detection)
- **기술**: MediaPipe Pose Landmarker.
- **트리거 조건**: `pose_data.json`에 정의된 5가지 각도 및 비율 데이터와 **80점** 이상 일치 시 발동.
    - Left/Right Arm Angle (팔 각도)
    - Shoulder Tilt (어깨 기울기)
    - Left/Right Wrist Ratio (어깨 너비 대비 손목 거리 비율)
    - **Minimal UI**:
        - **Only Match Score**: 화면에 오직 현재 **매칭 점수(숫자)** 만 표시.
        - `Show Details` 및 기타 관절 데이터 표시 기능 제거.
    - **Visual**: `debug-overlay`는 우측 상단(또는 하단)에 작게 배치하여 방해 최소화.
    - **Cleaning**: 포즈 인식 시 화면에 출력되던 임시 디버그 텍스트(Mode Info, Transition Info 등) 및 불필요한 콘솔 로그 제거.

### 2.3. 시각 효과 (Visual Effects)
- **기술**: HTML5 Canvas API (Layered Rendering).
- **Normal 모드**: 일반 웹캠 피드 출력.
- **Virtual Insanity 모드**: 
    - **Background**: 원본 비디오 피드 유지 (Persistent Background).
    - **Foreground**: 
        - **Confidence Mask**: 확률 기반(Float32) 마스크 사용. 임계값 **0.1 (10%)** 로 설정하여 여유로운 누끼 영역 확보.
        - **Frame Persistence**: 프레임 드랍 시 이전 마스크 데이터를 유지하여 플리커링(Flickering) 방지.
    - **Animation**: 분리된 인물이 **사용자의 위치(Pose Center)**를 기준으로 매우 천천히(**Speed 0.002**) 점진적 확대 (Zoom-in). 사용자가 이동하면 줌 중심점도 따라 이동.
    - **Transition Out (Fast Bezier Return)**:
        - **지속 시간**: **0.2초** (Fast).
        - **Animation Curve**: **Bezier Curve (Ease-in-out)** 를 적용하여 쫀득한 속도 변화 연출.
        - **Visual Effect**: 화질 열화 없이 깔끔하게(High-res) 원본 상태로 복귀.

### 2.4. 오디오 (Audio)
- 효과 발동 시 배경 음악 재생 (`play()`).
- 효과 해제 시 음악 정지 및 초기화 (`stop()`).

## 3. 기술 스택
- **Core**: HTML5, CSS3, Vanilla JavaScript (ES Modules).
- **AI/Vision**: MediaPipe Vision Tasks (Pose Landmarker, Image Segmenter).
- **Rendering**: HTML5 Canvas (2D Context).
