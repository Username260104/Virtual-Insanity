import { Camera } from './camera.js';
import { Vision } from './vision.js?v=speed2';
import { Effects } from './effects.js';
import { AudioPlayer } from './audio.js';

class App {
    constructor() {
        this.camera = new Camera();
        this.vision = new Vision();
        this.effects = new Effects();
        this.audio = new AudioPlayer();

        this.isVirtualInsanityMode = false;
        this.isVirtualInsanityMode = false;
        this.isTransitioning = false;
        this.zoomCenter = null; // [NEW] Normalized Zoom Center (x, y)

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
        // Debug Overlay
        // Debug Overlay
        const debugEl = document.getElementById('debug-overlay');
        const scoreEl = document.getElementById('debug-score');

        if (visionResult && visionResult.stats) {
            // Show debug info
            debugEl.style.display = 'block';

            // Only Update Score Number
            scoreEl.innerText = visionResult.matchScore;

            if (visionResult.isMatch) {
                // console.log("DEBUG: Triggering Virtual Insanity"); // Removed Log
                this.startVirtualInsanity();
            } else {
                this.stopVirtualInsanity();
            }
        }

        // Draw
        this.effects.clear();

        // Store last valid segmentation to prevent flickering when visionResult is null (between frames)
        if (visionResult && visionResult.segmentation) {
            this.lastSegmentation = visionResult.segmentation;
        }

        // [NEW] Update Zoom Center with Smoothing (LPF)
        if (visionResult && visionResult.poseCenter) {
            if (!this.zoomCenter) {
                this.zoomCenter = visionResult.poseCenter;
            } else {
                // Smooth factor 0.1
                this.zoomCenter.x += (visionResult.poseCenter.x - this.zoomCenter.x) * 0.1;
                this.zoomCenter.y += (visionResult.poseCenter.y - this.zoomCenter.y) * 0.1;
            }
        }

        if (this.isVirtualInsanityMode) {
            // Use current or cached segmentation
            const segToUse = (visionResult && visionResult.segmentation) ? visionResult.segmentation : this.lastSegmentation;
            this.effects.drawVirtualInsanity(this.camera.videoElement, segToUse, this.zoomCenter); // [NEW] Pass zoomCenter
        } else if (this.isTransitioning) {
            // Use cached LAST segmentation
            this.effects.drawTransitionOut(this.camera.videoElement, this.lastSegmentation, this.zoomCenter);
        } else {
            this.effects.drawWebcam(this.camera.videoElement);
        }
    }

    startVirtualInsanity() {
        if (!this.isVirtualInsanityMode) {
            console.log("Starting Virtual Insanity");
            console.log("Starting Virtual Insanity");
            this.isVirtualInsanityMode = true;
            this.isTransitioning = false; // Ensure transition is off
            this.audio.play();
        }
    }

    stopVirtualInsanity() {
        if (this.isVirtualInsanityMode) {
            console.log("Stopping Virtual Insanity -> Starting Transition");

            this.isVirtualInsanityMode = false;
            this.isTransitioning = true; // Flag for loop to render transition

            // Start Visual Transition
            this.effects.startTransitionOut(() => {
                console.log("Transition Complete -> Full Reset");
                this.isTransitioning = false;
                this.lastSegmentation = null; // Clear cache finally
                this.zoomCenter = null; // Reset Center
                this.effects.resetScale();
            }, this.zoomCenter); // [NEW] Pass current center for interpolation

            // Stop Audio immediately (or fade out? logic says Stop)
            this.audio.stop();
        }
    }
}

new App();
