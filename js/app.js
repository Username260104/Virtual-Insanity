import { Camera } from './camera.js';
import { Vision } from './vision.js';
import { Effects } from './effects.js';
import { AudioPlayer } from './audio.js';

class App {
    constructor() {
        this.camera = new Camera();
        this.vision = new Vision();
        this.effects = new Effects();
        this.audio = new AudioPlayer();

        this.isVirtualInsanityMode = false;

        this.init();
    }

    async init() {
        this.effects.resize();
        window.addEventListener('resize', () => this.effects.resize());

        try {
            await this.vision.init();
            const video = await this.camera.init();

            console.log("App Initialized");
            this.loop();
        } catch (e) {
            console.error("Initialization failed:", e);
        }
    }

    async loop() {
        // Request next frame
        requestAnimationFrame(() => this.loop());

        const video = this.camera.getVideo();
        if (video.readyState < 2) return; // Wait for video data

        // Process Vision
        const visionResult = await this.vision.process(video);

        // Debug Overlay
        const debugEl = document.getElementById('debug-overlay');
        if (visionResult && visionResult.stats) {
            // Show debug info
            debugEl.style.display = 'block';
            const s = visionResult.stats;
            debugEl.innerHTML = `
                <b>Match: ${visionResult.isMatch ? 'YES' : 'NO'}</b><br>
                L_Arm: ${s.leftArmAngle.toFixed(0)} (Target: ${this.vision.poseData.leftArmAngle})<br>
                R_Arm: ${s.rightArmAngle.toFixed(0)} (Target: ${this.vision.poseData.rightArmAngle})<br>
                Tilt: ${s.shoulderTilt.toFixed(0)} (Target: ${this.vision.poseData.shoulderTilt})<br>
                L_Wrist: ${s.leftWristRatio.toFixed(2)} (Target: ${this.vision.poseData.leftWristRatio})<br>
                R_Wrist: ${s.rightWristRatio.toFixed(2)} (Target: ${this.vision.poseData.rightWristRatio})
            `;

            if (visionResult.isMatch) {
                this.startVirtualInsanity();
            } else {
                this.stopVirtualInsanity();
            }
        }

        // Draw
        this.effects.clear();

        if (this.isVirtualInsanityMode && visionResult && visionResult.segmentation) {
            this.effects.drawVirtualInsanity(video, visionResult.segmentation);
        } else {
            this.effects.drawWebcam(video);
        }
    }

    startVirtualInsanity() {
        if (!this.isVirtualInsanityMode) {
            console.log("Starting Virtual Insanity");
            this.isVirtualInsanityMode = true;
            this.audio.play();
        }
    }

    stopVirtualInsanity() {
        if (this.isVirtualInsanityMode) {
            console.log("Stopping Virtual Insanity");
            this.isVirtualInsanityMode = false;
            this.audio.stop();
            this.effects.resetScale();
        }
    }
}

new App();
