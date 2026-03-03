import { TrackData } from "./spotify";

export class Player {
    private audio: HTMLAudioElement | null = null;
    private currentTrack: TrackData | null = null;
    private container: HTMLElement;
    private isVisible = false;

    constructor() {
        this.container = document.getElementById("player-container")!;
        this.bindEvents();
    }

    play(track: TrackData) {
        // Always stop & reset existing audio first
        if (this.audio) {
            this.audio.pause();
            this.audio.src = "";
            this.audio = null;
        }

        this.currentTrack = track;
        this.updateUI(track);
        this.show();

        if (!track.previewUrl) {
            this.setStatus("No preview available");
            return;
        }

        this.audio = new Audio(track.previewUrl);
        this.audio.volume = 0.8;

        this.audio.addEventListener("timeupdate", () => this.updateProgress());
        this.audio.addEventListener("ended", () => this.onEnded());
        this.audio.addEventListener("error", () => this.setStatus("Preview unavailable"));

        this.audio.play().then(() => {
            this.setPlayingState(true);
        }).catch(() => {
            this.setStatus("Tap play to listen");
        });
    }

    private updateUI(track: TrackData) {
        const nameEl = this.container.querySelector<HTMLElement>("#player-track-name")!;
        const artistEl = this.container.querySelector<HTMLElement>("#player-artist-name")!;
        const artEl = this.container.querySelector<HTMLImageElement>("#player-art")!;
        const linkEl = this.container.querySelector<HTMLAnchorElement>("#player-spotify-link")!;

        nameEl.textContent = track.trackName;
        artistEl.textContent = track.artistName;
        if (track.coverUrl) artEl.src = track.coverUrl;
        linkEl.href = track.externalUrl;
    }

    private updateProgress() {
        if (!this.audio || !this.audio.duration) return;
        const bar = this.container.querySelector<HTMLElement>("#player-progress-bar")!;
        const pct = (this.audio.currentTime / this.audio.duration) * 100;
        bar.style.width = `${pct}%`;
    }

    private onEnded() {
        const bar = this.container.querySelector<HTMLElement>("#player-progress-bar")!;
        bar.style.width = "100%";
        this.setPlayingState(false);
    }

    private setPlayingState(playing: boolean) {
        const btn = this.container.querySelector<HTMLButtonElement>("#player-play-btn")!;
        btn.innerHTML = playing
            ? `<svg viewBox="0 0 24 24" fill="currentColor" class="w-5 h-5"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`
            : `<svg viewBox="0 0 24 24" fill="currentColor" class="w-5 h-5"><path d="M8 5v14l11-7z"/></svg>`;

        if (playing) {
            this.container.classList.add("player-playing");
        } else {
            this.container.classList.remove("player-playing");
        }

        const linkBtn = this.container.querySelector<HTMLAnchorElement>("#player-spotify-link");
        if (linkBtn) {
            // Only show the Spotify link button if we are not playing and there is no preview available.
            linkBtn.style.display = playing ? "none" : (this.currentTrack?.previewUrl ? "none" : "flex");
        }
    }

    private setStatus(msg: string) {
        const artistEl = this.container.querySelector<HTMLElement>("#player-artist-name")!;
        artistEl.textContent = msg;
        this.setPlayingState(false);
    }

    private show() {
        this.isVisible = true;
        this.container.classList.remove("player-hidden");
        this.container.classList.add("player-visible");
    }

    hide() {
        this.isVisible = false;
        this.container.classList.remove("player-visible");
        this.container.classList.add("player-hidden");
        if (this.audio) {
            this.audio.pause();
            this.audio = null;
        }
    }

    private bindEvents() {
        const playBtn = this.container.querySelector<HTMLButtonElement>("#player-play-btn")!;
        const closeBtn = this.container.querySelector<HTMLButtonElement>("#player-close-btn")!;

        playBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!this.audio && this.currentTrack?.previewUrl) {
                // Re-create audio if it was cleaned up
                this.play(this.currentTrack);
                return;
            }
            if (!this.audio) {
                // No preview available. DO NOT redirect. Inform user instead.
                this.setStatus("Preview restricted – play on Spotify");
                return;
            }
            if (this.audio.paused) {
                this.audio.play();
                this.setPlayingState(true);
            } else {
                this.audio.pause();
                this.setPlayingState(false);
            }
        });

        closeBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.hide();
        });

        // Progress bar seek
        const progressTrack = this.container.querySelector<HTMLElement>("#player-progress-track")!;
        progressTrack.addEventListener("click", (e) => {
            if (!this.audio) return;
            const rect = progressTrack.getBoundingClientRect();
            const pct = (e.clientX - rect.left) / rect.width;
            this.audio.currentTime = pct * (this.audio.duration || 30);
        });
    }
}
