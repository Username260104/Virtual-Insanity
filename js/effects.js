export class Effects {
    constructor() {
        this.canvas = document.getElementById('output_canvas');
        this.ctx = this.canvas.getContext('2d');
        this.scale = 1.0;
        this.zoomSpeed = 0.005; // Reduced speed for smoother effect
        this.maskCanvas = undefined;
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawWebcam(video) {
        this.ctx.save();
        this.ctx.translate(this.canvas.width, 0);
        this.ctx.scale(-1, 1);
        this.drawVideoAspectFill(video);
        this.ctx.restore();
    }

    drawVirtualInsanity(video, segmentationResult) {
        // 1. Fill background with white
        this.ctx.fillStyle = '#FFFFFF';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 2. Prepare Mask if result exists
        if (segmentationResult && segmentationResult.categoryMask) {
            this.ctx.save();

            const videoWidth = video.videoWidth;
            const videoHeight = video.videoHeight;

            // Recreate mask canvas if needed
            if (!this.maskCanvas || this.maskCanvas.width !== videoWidth || this.maskCanvas.height !== videoHeight) {
                this.maskCanvas = document.createElement('canvas');
                this.maskCanvas.width = videoWidth;
                this.maskCanvas.height = videoHeight;
            }

            const maskCtx = this.maskCanvas.getContext('2d');
            const maskData = maskCtx.createImageData(videoWidth, videoHeight);

            // Extract mask logic
            // Assuming categoryMask has getAsUint8Array() or similar
            const rawMask = segmentationResult.categoryMask.getAsUint8Array();

            for (let i = 0; i < rawMask.length; i++) {
                // Category 1 is usually person in selfie_segmenter
                const isPerson = rawMask[i] === 1;
                // Alternatively, float32 confidence masks might be returned depending on config.
                // We configured outputCategoryMask: true, so it should be uint8.

                const p = i * 4;
                maskData.data[p] = 0;
                maskData.data[p + 1] = 0;
                maskData.data[p + 2] = 0;
                maskData.data[p + 3] = isPerson ? 255 : 0; // Alpha
            }

            maskCtx.putImageData(maskData, 0, 0);

            // 3. Zoom Transform
            const centerX = this.canvas.width / 2;
            const centerY = this.canvas.height / 2;

            this.ctx.translate(centerX, centerY);
            this.ctx.scale(this.scale, this.scale);
            this.ctx.translate(-centerX, -centerY);

            this.ctx.translate(this.canvas.width, 0);
            this.ctx.scale(-1, 1); // Mirror

            // 4. Draw Masked Video
            // Compute dimensions
            const screenRatio = this.canvas.width / this.canvas.height;
            const videoRatio = videoWidth / videoHeight;
            let drawW, drawH, startX, startY;

            if (screenRatio > videoRatio) {
                drawW = this.canvas.width;
                drawH = drawW / videoRatio;
                startX = 0;
                startY = (this.canvas.height - drawH) / 2;
            } else {
                drawH = this.canvas.height;
                drawW = drawH * videoRatio;
                startX = (this.canvas.width - drawW) / 2;
                startY = 0;
            }

            // Draw video first
            this.ctx.drawImage(video, startX, startY, drawW, drawH);

            // Composite Mask (Destination-In: Keep existing content only where new content overlaps)
            this.ctx.globalCompositeOperation = 'destination-in';
            this.ctx.drawImage(this.maskCanvas, startX, startY, drawW, drawH);

            // Reset composite
            this.ctx.globalCompositeOperation = 'source-over';

            this.ctx.restore();

            // Increase Zoom
            this.scale = Math.min(this.scale + this.zoomSpeed, 5.0); // Cap max zoom
        }
    }

    drawVideoAspectFill(video) {
        const screenRatio = this.canvas.width / this.canvas.height;
        const videoRatio = video.videoWidth / video.videoHeight;

        let drawWidth, drawHeight, startX, startY;

        if (screenRatio > videoRatio) {
            drawWidth = this.canvas.width;
            drawHeight = drawWidth / videoRatio;
            startX = 0;
            startY = (this.canvas.height - drawHeight) / 2;
        } else {
            drawHeight = this.canvas.height;
            drawWidth = drawHeight * videoRatio;
            startX = (this.canvas.width - drawWidth) / 2;
            startY = 0;
        }

        this.ctx.drawImage(video, startX, startY, drawWidth, drawHeight);
    }

    resetScale() {
        this.scale = 1.0;
    }
}
