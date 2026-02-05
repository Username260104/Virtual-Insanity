import { FilesetResolver, PoseLandmarker, ImageSegmenter } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";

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
            const response = await fetch('./assets/pose_data.json');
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
            outputCategoryMask: false,
            outputConfidenceMasks: true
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
            poseCenter: null, // [NEW] Center of the user
            matchScore: 0,
            isMatch: false
        };

        if (video.currentTime !== this.lastVideoTime) {
            this.lastVideoTime = video.currentTime;

            // 1. Pose Detection
            const poseResult = this.poseLandmarker.detectForVideo(video, startTimeMs);
            result.pose = poseResult;

            // 2. Segmentation (Synchronized with Promise)
            await new Promise((resolve) => {
                this.imageSegmenter.segmentForVideo(video, startTimeMs, (segmentationResult) => {
                    result.segmentation = segmentationResult;
                    resolve();
                });
            });

            // 3. Calculate Stats & Check Match
            if (poseResult.landmarks && poseResult.landmarks.length > 0) {
                const landmarks = poseResult.landmarks[0]; // 2D landmarks 

                // Use User's Logic
                result.stats = this.extractPoseFeatures(landmarks);
                result.poseCenter = this.getPoseCenter(landmarks); // [NEW] Calculate Center

                if (this.poseData && result.stats) {
                    result.matchScore = this.calculateSimilarity(this.poseData, result.stats);
                    result.isMatch = result.matchScore >= 80;
                }
            }
        }
        return result;
    }

    // --- User Provided Logic Below ---

    // 1. Math Utilities
    calculateDistance(p1, p2) {
        return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
    }

    calculateAngle(a, b, c) {
        // b is the center point (e.g., elbow)
        const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
        let angle = Math.abs(radians * 180.0 / Math.PI);

        if (angle > 180.0) {
            angle = 360.0 - angle;
        }
        return angle;
    }

    // [NEW] Calculate Center of the person (Midpoint of Shoulders)
    getPoseCenter(landmarks) {
        const leftShoulder = landmarks[11];
        const rightShoulder = landmarks[12];

        if (!leftShoulder || !rightShoulder) return null;

        return {
            x: (leftShoulder.x + rightShoulder.x) / 2,
            y: (leftShoulder.y + rightShoulder.y) / 2
        };
    }

    // 2. Feature Extraction
    extractPoseFeatures(landmarks) {
        // Landmarks Reference (MediaPipe Pose)
        // 11: left_shoulder, 12: right_shoulder
        // 13: left_elbow, 14: right_elbow
        // 15: left_wrist, 16: right_wrist

        const leftShoulder = landmarks[11];
        const rightShoulder = landmarks[12];
        const leftElbow = landmarks[13];
        const rightElbow = landmarks[14];
        const leftWrist = landmarks[15];
        const rightWrist = landmarks[16];

        // Basic Skeleton Confidence Check
        if (!leftShoulder || !rightShoulder || !leftElbow || !rightElbow || !leftWrist || !rightWrist) {
            return null;
        }

        // A. Angles (Degrees)
        const leftArmAngle = this.calculateAngle(leftShoulder, leftElbow, leftWrist);
        const rightArmAngle = this.calculateAngle(rightShoulder, rightElbow, rightWrist);

        // Shoulder Tilt (Angle relative to horizon)
        const shoulderTilt = Math.atan2(rightShoulder.y - leftShoulder.y, rightShoulder.x - leftShoulder.x) * 180 / Math.PI;

        // B. Ratios (Scale-Invariant)
        // Base Unit: Shoulder Width (Distance between shoulders)
        const shoulderWidth = this.calculateDistance(leftShoulder, rightShoulder);

        // Distance from Shoulder to Wrist (Normalized by Shoulder Width)
        const leftWristDist = this.calculateDistance(leftShoulder, leftWrist) / shoulderWidth;
        const rightWristDist = this.calculateDistance(rightShoulder, rightWrist) / shoulderWidth;

        return {
            leftArmAngle: parseFloat(leftArmAngle.toFixed(1)),
            rightArmAngle: parseFloat(rightArmAngle.toFixed(1)),
            shoulderTilt: parseFloat(Math.abs(shoulderTilt).toFixed(1)), // Absolute tilt
            leftWristRatio: parseFloat(leftWristDist.toFixed(2)),
            rightWristRatio: parseFloat(rightWristDist.toFixed(2))
        };
    }

    // 3. Similarity Calculation
    calculateSimilarity(target, current) {
        if (!target || !current) return 0;

        // Define weights for each feature (Total = 1.0)
        const weights = {
            leftArmAngle: 0.25,
            rightArmAngle: 0.25,
            shoulderTilt: 0.1,
            leftWristRatio: 0.2,
            rightWristRatio: 0.2
        };

        // Calculate absolute differences
        // For angles: 180 degrees is max difference, normalize to 0-1
        const diffLeftAngle = Math.abs(target.leftArmAngle - current.leftArmAngle) / 180.0;
        const diffRightAngle = Math.abs(target.rightArmAngle - current.rightArmAngle) / 180.0;

        // For Tilt: 45 degrees nice max, normalize
        const diffTilt = Math.min(Math.abs(target.shoulderTilt - current.shoulderTilt) / 45.0, 1.0);

        // For Ratios: Diff of 1.0 (full shoulder width) is huge. Let's cap at 1.0
        const diffLeftRatio = Math.min(Math.abs(target.leftWristRatio - current.leftWristRatio), 1.0);
        const diffRightRatio = Math.min(Math.abs(target.rightWristRatio - current.rightWristRatio), 1.0);

        // Weighted Error Sum
        const error =
            (diffLeftAngle * weights.leftArmAngle) +
            (diffRightAngle * weights.rightArmAngle) +
            (diffTilt * weights.shoulderTilt) +
            (diffLeftRatio * weights.leftWristRatio) +
            (diffRightRatio * weights.rightWristRatio);

        // Similarity = 1 - Error
        // Clamp between 0 and 1
        const similarity = Math.max(0, 1 - error);

        return Math.floor(similarity * 100);
    }
}
