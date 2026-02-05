export class Vision {
    constructor() {
        this.poseLandmarker = null;
        this.imageSegmenter = null;
        this.runningMode = "VIDEO";
        this.lastVideoTime = -1;
        this.poseData = null;

        // Threshold for pose matching (85% match = 15% error margin allowed)
        this.angleThreshold = 30; // degrees
        this.ratioThreshold = 0.5;
    }

    async init() {
        try {
            const response = await fetch('./pose_data.json');
            this.poseData = await response.json();
            console.log("Pose Data Loaded:", this.poseData);
        } catch (e) {
            console.error("Failed to load pose_data.json", e);
        }

        const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );

        this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
                delegate: "GPU"
            },
            runningMode: this.runningMode,
            numPoses: 1
        });

        this.imageSegmenter = await ImageSegmenter.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
                delegate: "GPU"
            },
            runningMode: this.runningMode,
            outputCategoryMask: true,
            outputConfidenceMasks: false
        });

        console.log("Vision Models Loaded");
    }

    async process(video) {
        if (!this.poseLandmarker || !this.imageSegmenter) return null;

        let startTimeMs = performance.now();
        let result = {
            pose: null,
            segmentation: null,
            stats: null,
            isMatch: false
        };

        if (video.currentTime !== this.lastVideoTime) {
            this.lastVideoTime = video.currentTime;

            // 1. Pose Detection
            const poseResult = this.poseLandmarker.detectForVideo(video, startTimeMs);
            result.pose = poseResult;

            // 2. Segmentation
            // Handling async callback for segmentation
            await new Promise(resolve => {
                this.imageSegmenter.segmentForVideo(video, startTimeMs, (segmentationResult) => {
                    result.segmentation = segmentationResult;
                    resolve();
                });
            });

            // 3. Calculate Stats & Check Match
            if (poseResult.landmarks && poseResult.landmarks.length > 0) {
                const landmarks = poseResult.landmarks[0]; // 2D landmarks 
                const worldLandmarks = poseResult.worldLandmarks[0]; // 3D world landmarks

                result.stats = this.calculatePoseStats(landmarks, worldLandmarks);
                result.isMatch = this.checkTrigger(result.stats);
            }
        }
        return result;
    }

    checkTrigger(currentStats) {
        if (!this.poseData || !currentStats) return false;

        let matchCount = 0;
        let totalChecks = 0;

        for (const [key, targetValue] of Object.entries(this.poseData)) {
            if (currentStats[key] !== undefined) {
                totalChecks++;
                const diff = Math.abs(currentStats[key] - targetValue);

                let isPass = false;
                if (key.includes('Angle') || key.includes('Tilt')) {
                    if (diff <= this.angleThreshold) isPass = true;
                } else if (key.includes('Ratio')) {
                    if (diff <= this.ratioThreshold) isPass = true;
                }

                if (isPass) matchCount++;
            }
        }

        if (totalChecks === 0) return false;

        const matchRate = matchCount / totalChecks;
        return matchRate >= 0.85;
    }

    calculatePoseStats(landmarks, worldLandmarks) {
        // MediaPipe Pose Indices:
        // 11: L_Shoulder, 12: R_Shoulder
        // 13: L_Elbow, 14: R_Elbow
        // 15: L_Wrist, 16: R_Wrist

        const L_Shoulder = worldLandmarks[11];
        const R_Shoulder = worldLandmarks[12];
        const L_Elbow = worldLandmarks[13];
        const R_Elbow = worldLandmarks[14];
        const L_Wrist = worldLandmarks[15];
        const R_Wrist = worldLandmarks[16];

        const L_Shoulder_2D = landmarks[11];
        const R_Shoulder_2D = landmarks[12];
        const L_Wrist_2D = landmarks[15];
        const R_Wrist_2D = landmarks[16];

        // 1. Arm Angles (Elbow Extension) - Using 3D landmarks for accuracy
        const leftArmAngle = this.getAngle(L_Shoulder, L_Elbow, L_Wrist);
        const rightArmAngle = this.getAngle(R_Shoulder, R_Elbow, R_Wrist);

        // 2. Shoulder Tilt
        // Use 2D angle relative to screen horizon
        const dy = R_Shoulder_2D.y - L_Shoulder_2D.y;
        const dx = R_Shoulder_2D.x - L_Shoulder_2D.x;
        const shoulderTilt = Math.abs((Math.atan2(dy, dx) * 180 / Math.PI));

        // 3. Wrist Ratios
        // Wrist Distance from Shoulder / Shoulder Width (2D)
        const shoulderWidth = Math.hypot(dx, dy);

        const leftWristDist = Math.hypot(L_Wrist_2D.x - L_Shoulder_2D.x, L_Wrist_2D.y - L_Shoulder_2D.y);
        const rightWristDist = Math.hypot(R_Wrist_2D.x - R_Shoulder_2D.x, R_Wrist_2D.y - R_Shoulder_2D.y);

        const leftWristRatio = leftWristDist / shoulderWidth;
        const rightWristRatio = rightWristDist / shoulderWidth;

        return {
            leftArmAngle,
            rightArmAngle,
            shoulderTilt,
            leftWristRatio,
            rightWristRatio
        };
    }

    getAngle(a, b, c) {
        if (!a || !b || !c) return 0;

        const v1 = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
        const v2 = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };

        const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y + v1.z * v1.z);
        const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y + v2.z * v2.z);

        const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;

        let angle = Math.acos(dot / (mag1 * mag2));
        return angle * (180.0 / Math.PI);
    }
}
