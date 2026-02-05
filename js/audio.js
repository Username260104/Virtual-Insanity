export class AudioPlayer {
    constructor() {
        this.audio = new Audio();
        // Placeholder URL - User needs to replace this
        this.audio.src = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
        this.audio.loop = true;
    }

    play() {
        if (this.audio.paused) {
            this.audio.play().catch(e => console.error("Audio play failed (interaction required?):", e));
        }
    }

    stop() {
        if (!this.audio.paused) {
            this.audio.pause();
            this.audio.currentTime = 0;
        }
    }
}
