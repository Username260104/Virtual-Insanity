# Virtual Insanity 프로젝트 명세서 (SPEC)

## 1. 개요
사용자가 웹캠 앞에서 Jamiroquai의 'Virtual Insanity' 뮤직비디오 속 상징적인 포즈(손을 뻗는 동작)를 취하면, 배경이 사라지고 사용자가 카메라 쪽으로 미끄러져 오는 듯한 시각 효과와 음악이 재생되는 인터랙티브 웹 애플리케이션.

## 2. 기능 요구사항
### 2.1. 웹캠 및 비디오 처리
- 웹캠 스트림을 실시간으로 획득하여 분석 및 렌더링에 사용.
- 사용자는 화면에서 자신의 모습을 거울 모드로 확인 가능.

### 2.2. 포즈 인식 (Pose Detection)
- **기술**: MediaPipe Pose Landmarker.
- **트리거 조건**: `pose_data.json`에 정의된 5가지 각도 및비율 데이터와 85% 이상 일치 시 발동.
    - Left/Right Arm Angle (팔 각도)
    - Shoulder Tilt (어깨 기울기)
    - Left/Right Wrist Ratio (어깨 너비 대비 손목 거리 비율)
- **디버그 모드**: 현재 포즈 데이터와 타겟 데이터의 일치 여부를 실시간 텍스트 오버레이로 표시.

### 2.3. 시각 효과 (Visual Effects)
- **기술**: HTML5 Canvas API, MediaPipe Image Segmenter.
- **Normal 모드**: 일반 웹캠 피드 출력.
- **Virtual Insanity 모드**: 
    - 배경 제거 (White Background).
    - 사용자 세그멘테이션 마스크 추출.
    - 사용자 영역을 중앙 기준으로 점진적 확대 (Zoom-in/Sliding Effect).

### 2.4. 오디오 (Audio)
- 효과 발동 시 배경 음악 재생 (`play()`).
- 효과 해제 시 음악 정지 및 초기화 (`stop()`).

## 3. 기술 스택
- **Core**: HTML5, CSS3, Vanilla JavaScript (ES Modules).
- **AI/Vision**: MediaPipe Vision Tasks (Pose Landmarker, Image Segmenter).
- **Rendering**: HTML5 Canvas (2D Context).
