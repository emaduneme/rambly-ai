// The launch video: plays muted and looped while on screen, with a play/pause button.
// People who ask for reduced motion see the poster until they press play.
export function initVideo(root: HTMLElement): void {
    const video = root.querySelector('video');
    const toggle = root.querySelector<HTMLButtonElement>('[data-video-toggle]');
    if (!video || !toggle) return;

    const playIcon = toggle.querySelector<SVGElement>('[data-icon-play]');
    const pauseIcon = toggle.querySelector<SVGElement>('[data-icon-pause]');
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let pausedByUser = reduceMotion;

    const sync = () => {
        const playing = !video.paused;
        toggle.setAttribute('aria-label', playing ? 'Pause the demo' : 'Play the demo');
        playIcon?.toggleAttribute('hidden', playing);
        pauseIcon?.toggleAttribute('hidden', !playing);
    };
    const play = () => video.play().catch(() => sync());

    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    toggle.addEventListener('click', () => {
        pausedByUser = !video.paused;
        if (video.paused) play();
        else video.pause();
    });

    // Play only while the video is on screen, so it doesn't run (or download) out of view.
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !pausedByUser) play();
            else if (!entry.isIntersecting) video.pause();
        }, { threshold: 0.3 }).observe(video);
    } else if (!pausedByUser) {
        play();
    }
    sync();
}
