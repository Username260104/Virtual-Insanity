export class Effects {
    constructor() {
        this.canvas = document.getElementById('output_canvas');
        this.ctx = this.canvas.getContext('2d');
        this.scale = 1.0;
        this.zoomSpeed = 0.002; // Zoom speed (Even slower)

        // Intermediate canvases for buffering
        this.maskCanvas = document.createElement('canvas');
        this.personCanvas = document.createElement('canvas');

        // Transition State
        this.isTransitioning = false;
        this.transitionStartTime = 0;
        this.transitionDuration = 200; // 0.2s (Fast)
        this.onTransitionComplete = null;
        this.transitionStartScale = 1.0;
        this.transitionStartCenter = null;
    }

    startTransitionOut(onComplete, startCenter) {
        this.isTransitioning = true;
        this.transitionStartTime = performance.now();
        this.onTransitionComplete = onComplete;
        this.transitionStartScale = this.scale;
        // Copy center or default to middle
        this.transitionStartCenter = startCenter ? { ...startCenter } : { x: 0.5, y: 0.5 };
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    clear() {
        // Clearing is not strictly needed if we draw over everything, 
        // but good for safety.
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawWebcam(video) {
        this.ctx.save();
        this.ctx.translate(this.canvas.width, 0);
        this.ctx.scale(-1, 1);
        this.drawVideoAspectFill(this.ctx, video, this.canvas.width, this.canvas.height);
        this.ctx.restore();
    }

    drawVirtualInsanity(video, segmentationResult, zoomCenter) {
        // 1. Draw Background (Persistent Original Video)
        this.drawWebcam(video);

        // Check if we have valid float segmentation data
        if (segmentationResult && segmentationResult.confidenceMasks && segmentationResult.confidenceMasks.length > 0) {
            const mask = segmentationResult.confidenceMasks[0];
            const videoWidth = video.videoWidth;
            const videoHeight = video.videoHeight;
            const maskWidth = mask.width;
            const maskHeight = mask.height;

            // Ensure intermediate canvases match video dimensions
            if (this.maskCanvas.width !== videoWidth || this.maskCanvas.height !== videoHeight) {
                this.maskCanvas.width = videoWidth;
                this.maskCanvas.height = videoHeight;
                this.personCanvas.width = videoWidth;
                this.personCanvas.height = videoHeight;
            }

            // 2. Prepare Mask (Scale independent)
            const rawMaskCanvas = document.createElement('canvas');
            rawMaskCanvas.width = maskWidth;
            rawMaskCanvas.height = maskHeight;
            const rawMaskCtx = rawMaskCanvas.getContext('2d');
            const rawMaskData = rawMaskCtx.createImageData(maskWidth, maskHeight);

            const rawMask = mask.getAsFloat32Array();
            let personPixels = 0;

            // Thresholding: Relaxed to 0.1 (10%) based on user feedback
            for (let i = 0; i < rawMask.length; i++) {
                const confidence = rawMask[i];
                const isPerson = confidence > 0.1;
                if (isPerson) personPixels++;

                const p = i * 4;
                rawMaskData.data[p] = 0;
                rawMaskData.data[p + 1] = 0;
                rawMaskData.data[p + 2] = 0;
                rawMaskData.data[p + 3] = isPerson ? 255 : 0;
            }

            // Update Debug Text
            // Update Debug Text - REMOVED

            rawMaskCtx.putImageData(rawMaskData, 0, 0);

            // Scale up (Smooth)
            const maskCtx = this.maskCanvas.getContext('2d');
            // Enable smoothing for better upscaling
            maskCtx.imageSmoothingEnabled = true;
            maskCtx.imageSmoothingQuality = 'high';
            maskCtx.clearRect(0, 0, videoWidth, videoHeight);
            maskCtx.drawImage(rawMaskCanvas, 0, 0, videoWidth, videoHeight);


            // 3. Create Person Layer (on personCanvas)
            const personCtx = this.personCanvas.getContext('2d');
            personCtx.clearRect(0, 0, videoWidth, videoHeight);

            // A. Draw original video on Person Canvas
            personCtx.globalCompositeOperation = 'source-over';
            personCtx.drawImage(video, 0, 0, videoWidth, videoHeight);

            // B. Apply Mask logic
            personCtx.globalCompositeOperation = 'destination-in';
            personCtx.drawImage(this.maskCanvas, 0, 0);

            // Reset composite
            personCtx.globalCompositeOperation = 'source-over';

            // 4. Draw Zoomed Person Layer onto Main Canvas (Composite)
            this.ctx.save();

            // Mirroring setup for main canvas
            this.ctx.translate(this.canvas.width, 0);
            this.ctx.scale(-1, 1);

            // Calculate Zoom & Center transform
            // [NEW] Use Dynamic Zoom Center
            let centerX, centerY;
            if (zoomCenter) {
                // zoomCenter is normalized (0-1)
                centerX = zoomCenter.x * this.canvas.width;
                centerY = zoomCenter.y * this.canvas.height;
            } else {
                centerX = this.canvas.width / 2;
                centerY = this.canvas.height / 2;
            }

            this.ctx.translate(centerX, centerY);
            this.ctx.scale(this.scale, this.scale);
            this.ctx.translate(-centerX, -centerY);

            // Draw the extracted person layer
            this.drawVideoAspectFill(this.ctx, this.personCanvas, this.canvas.width, this.canvas.height);

            this.ctx.restore();

            // Increment Zoom
            this.scale += this.zoomSpeed;
            if (this.scale > 5.0) this.scale = 5.0; // Cap zoom
        } else {
            // NO SEGMENTATION DATA debug removed
        }
    }

    // Cubic Bezier Easing (p1x, p1y, p2x, p2y)
    // Simplified version for specific curve if needed, or generic solver.
    // Here we use a concrete EaseInOut-like curve function directly for performance.
    // Or a simple helper.
    cubicBezier(t, p1x, p1y, p2x, p2y) {
        // Very basic approximation for 1D cubic bezier (only solving for Y given X=t is complex)
        // For simplicity and performance, lets use standard EaseInOutCubic or Quintic logic 
        // OR use a pre-calculated formula for specific control points.
        // User asked for "Sticky" / "Elastic" feel -> EaseInOutBack or similar? 
        // "쫀득한" usually means EaseOutElastic or EaseInOutExpo.
        // But "Bezier Curve" was requested. Code: cubic-bezier(0.65, 0, 0.35, 1) [EaseInOutCubic-ish]

        // Let's implement EaseInOutCubic for smoother, stickier feel than Linear.
        // t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    drawTransitionOut(video, segmentationResult, zoomCenter) {
        if (!this.isTransitioning) return;

        const now = performance.now();
        const elapsed = now - this.transitionStartTime;
        const t = Math.min(elapsed / this.transitionDuration, 1.0);

        // Easing: EaseInOutCubic (Sticky feel)
        const progress = this.cubicBezier(t, 0.65, 0, 0.35, 1);

        // DO NOT Return early here. Draw first, then check completion.

        // Interpolate Scale: Start -> 1.0
        const currentScale = this.transitionStartScale + (1.0 - this.transitionStartScale) * progress;

        // Interpolate Center: Start -> 0.5 (Middle)
        let currentCenter = { x: 0.5, y: 0.5 };
        if (this.transitionStartCenter) {
            currentCenter.x = this.transitionStartCenter.x + (0.5 - this.transitionStartCenter.x) * progress;
            currentCenter.y = this.transitionStartCenter.y + (0.5 - this.transitionStartCenter.y) * progress;
        }

        // --- Render Logic (Clean, High-Res) ---

        // 1. Draw Background
        this.drawWebcam(video);

        // 2. Draw Person Layer (if available)
        if (segmentationResult && segmentationResult.confidenceMasks && segmentationResult.confidenceMasks.length > 0) {
            const mask = segmentationResult.confidenceMasks[0];
            const videoWidth = video.videoWidth;
            const videoHeight = video.videoHeight;
            const maskWidth = mask.width;
            const maskHeight = mask.height;

            // Ensure buffers size
            if (this.maskCanvas.width !== videoWidth) {
                this.maskCanvas.width = videoWidth;
                this.maskCanvas.height = videoHeight;
                this.personCanvas.width = videoWidth;
                this.personCanvas.height = videoHeight;
            }

            // Prepare Mask
            const rawMaskCanvas = document.createElement('canvas'); // Optimization: Could be member variable
            rawMaskCanvas.width = maskWidth;
            rawMaskCanvas.height = maskHeight;
            const rawMaskCtx = rawMaskCanvas.getContext('2d');
            const rawMaskData = rawMaskCtx.createImageData(maskWidth, maskHeight);
            const rawMask = mask.getAsFloat32Array();

            for (let i = 0; i < rawMask.length; i++) {
                const isPerson = rawMask[i] > 0.1;
                const p = i * 4;
                rawMaskData.data[p + 3] = isPerson ? 255 : 0;
            }
            rawMaskCtx.putImageData(rawMaskData, 0, 0);

            // Scale Mask
            const maskCtx = this.maskCanvas.getContext('2d');
            maskCtx.imageSmoothingEnabled = true;
            maskCtx.clearRect(0, 0, videoWidth, videoHeight);
            maskCtx.drawImage(rawMaskCanvas, 0, 0, videoWidth, videoHeight);

            // Create Person Layer
            const personCtx = this.personCanvas.getContext('2d');
            personCtx.clearRect(0, 0, videoWidth, videoHeight);
            personCtx.globalCompositeOperation = 'source-over';
            personCtx.drawImage(video, 0, 0, videoWidth, videoHeight);
            personCtx.globalCompositeOperation = 'destination-in';
            personCtx.drawImage(this.maskCanvas, 0, 0);

            // Draw onto Main Canvas with Interpolated Transform
            this.ctx.save();
            // Mirroring
            this.ctx.translate(this.canvas.width, 0);
            this.ctx.scale(-1, 1);
            // Calc Center in Pixels
            const cx = currentCenter.x * this.canvas.width;
            const cy = currentCenter.y * this.canvas.height;

            // Debug text removed
            this.ctx.translate(cx, cy);
            this.ctx.scale(currentScale, currentScale); // Use Interpolated Scale
            this.ctx.translate(-cx, -cy);

            this.drawVideoAspectFill(this.ctx, this.personCanvas, this.canvas.width, this.canvas.height);
            this.ctx.restore();
        }

        // Debug
        this.ctx.save();
        this.ctx.restore();

        // Check Completion AFTER drawing the final frame
        if (t >= 1.0) {
            this.isTransitioning = false;
            if (this.onTransitionComplete) {
                this.onTransitionComplete();
            }
        }
    }

    drawVideoAspectFill(ctx, source, destW, destH) {
        const screenRatio = destW / destH;

        // Handle both Video (videoWidth) and Canvas (width)
        const srcW = source.videoWidth || source.width;
        const srcH = source.videoHeight || source.height;

        if (!srcW || !srcH) return; // Avoid divide by zero

        const sourceRatio = srcW / srcH;

        let drawW, drawH, startX, startY;

        if (screenRatio > sourceRatio) {
            drawW = destW;
            drawH = drawW / sourceRatio;
            startX = 0;
            startY = (destH - drawH) / 2;
        } else {
            drawH = destH;
            drawW = drawH * sourceRatio;
            startX = (destW - drawW) / 2;
            startY = 0;
        }

        ctx.drawImage(source, startX, startY, drawW, drawH);
    }

    resetScale() {
        this.scale = 1.0;
    }
}
