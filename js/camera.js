export class Camera {
    constructor() {
        this.videoElement = document.getElementById('webcam');
        this.stream = null;
    }

    async init() {
        if (!this.videoElement) {
            throw new Error('Video element not found');
        }

        const constraints = {
            video: {
                width: 1280,
                height: 720,
                facingMode: 'user'
            },
            audio: false
        };

        try {
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.videoElement.srcObject = this.stream;
            
            return new Promise((resolve) => {
                this.videoElement.onloadedmetadata = () => {
                    this.videoElement.play();
                    resolve(this.videoElement);
                };
            });
        } catch (error) {
            console.error('Error accessing webcam:', error);
            throw error;
        }
    }

    getVideo() {
        return this.videoElement;
    }
}
