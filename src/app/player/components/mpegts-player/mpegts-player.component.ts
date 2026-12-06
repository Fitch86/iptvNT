import {
    Component,
    ElementRef,
    Input,
    OnChanges,
    OnDestroy,
    OnInit,
    SimpleChanges,
    ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import mpegts from 'mpegts.js';

@Component({
    selector: 'app-mpegts-player',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './mpegts-player.component.html',
    styleUrl: './mpegts-player.component.scss',
})
export class MpegtsPlayerComponent implements OnInit, OnChanges, OnDestroy {
    @Input() url = '';
    @Input() volume = 1;

    @ViewChild('videoPlayer', { static: true })
    videoPlayer!: ElementRef<HTMLVideoElement>;

    errorMessage = '';
    private player: ReturnType<typeof mpegts.createPlayer> | null = null;
    private initialized = false;

    private readonly onVolumeChange = (): void => {
        localStorage.setItem(
            'volume',
            this.videoPlayer.nativeElement.volume.toString()
        );
    };

    ngOnInit(): void {
        this.initialized = true;
        this.videoPlayer.nativeElement.addEventListener(
            'volumechange',
            this.onVolumeChange
        );
        this.startPlayer();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes.url && this.initialized) {
            this.startPlayer();
        }

        if (changes.volume && this.videoPlayer) {
            this.videoPlayer.nativeElement.volume = this.volume;
        }
    }

    private startPlayer(): void {
        this.stopPlayer();
        this.errorMessage = '';

        if (!this.url) {
            return;
        }

        if (!mpegts.isSupported() || !mpegts.getFeatureList().mseLivePlayback) {
            this.errorMessage =
                'This browser does not support MPEG-TS live playback through Media Source Extensions.';
            return;
        }

        const video = this.videoPlayer.nativeElement;
        video.autoplay = true;
        video.playsInline = true;
        video.volume = this.volume;

        try {
            this.player = mpegts.createPlayer(
                {
                    type: 'mpegts',
                    isLive: true,
                    url: this.url,
                    cors: true,
                    withCredentials: false,
                },
                {
                    enableWorker: false,
                    enableWorkerForMSE: false,
                    enableStashBuffer: true,
                    stashInitialSize: 256 * 1024,
                    liveBufferLatencyChasing: true,
                }
            );

            this.player.on(
                mpegts.Events.ERROR,
                (errorType, errorDetail, errorInfo) => {
                    console.error(
                        'MPEG-TS playback error:',
                        errorType,
                        errorDetail,
                        errorInfo
                    );
                    this.errorMessage = `MPEG-TS playback error: ${errorDetail || errorType}`;
                }
            );

            this.player.attachMediaElement(video);
            this.player.load();
            Promise.resolve(this.player.play()).catch((error: unknown) => {
                console.warn('MPEG-TS autoplay was not started:', error);
            });
        } catch (error) {
            console.error('Failed to initialize MPEG-TS player:', error);
            this.errorMessage = 'Failed to initialize MPEG-TS playback.';
            this.stopPlayer();
        }
    }

    private stopPlayer(): void {
        if (!this.player) {
            return;
        }

        try {
            this.player.pause();
            this.player.unload();
            this.player.detachMediaElement();
            this.player.destroy();
        } catch (error) {
            console.warn('Error while disposing MPEG-TS player:', error);
        } finally {
            this.player = null;
        }
    }

    ngOnDestroy(): void {
        this.videoPlayer.nativeElement.removeEventListener(
            'volumechange',
            this.onVolumeChange
        );
        this.stopPlayer();
    }
}
