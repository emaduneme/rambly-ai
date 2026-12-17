// The turning phone. While the reader scrolls through [data-phone-act], this writes
// --p (0 to 1) on the sticky stage and CSS turns the phone from it. The app demo on
// the phone's screen plays on its own, muted and looped, while the section is on
// screen. Pattern from Scrollcraft: scroll sets a target and a rAF loop eases toward
// it, so uneven wheel events glide instead of stutter.

/** Scroll progress through a section that is taller than the viewport, clamped to 0..1. */
export function actProgress(top: number, height: number, viewport: number): number {
    const travel = Math.max(height - viewport, 1);
    return Math.min(1, Math.max(0, -top / travel));
}

/** Which of `count` steps is showing at progress p. */
export function stepAt(p: number, count: number): number {
    return Math.min(count - 1, Math.floor(p * count));
}

export function initPhone(act: HTMLElement): void {
    const stage = act.querySelector<HTMLElement>('.phone-sticky');
    const video = act.querySelector<HTMLVideoElement>('[data-phone-video]');
    const toggle = act.querySelector<HTMLButtonElement>('[data-phone-toggle]');
    const steps = Array.from(act.querySelectorAll<HTMLElement>('[data-phone-step]'));
    if (!stage || !video) return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const ease = reduceMotion ? 1 : 0.18;
    let progress = 0;
    let shown = 0;
    let activeStep = -1;
    let frame = 0;

    // --- The phone's angle and the step copy follow the scroll. ---
    const render = () => {
        frame = 0;
        shown += (progress - shown) * ease;
        if (Math.abs(progress - shown) < 0.0005) shown = progress;
        stage.style.setProperty('--p', shown.toFixed(4));

        const step = stepAt(shown, steps.length);
        if (step !== activeStep) {
            steps.forEach((el, i) => el.classList.toggle('is-active', i === step));
            activeStep = step;
        }
        if (shown !== progress) frame = requestAnimationFrame(render);
    };
    const update = () => {
        const box = act.getBoundingClientRect();
        progress = actProgress(box.top, box.height, window.innerHeight);
        if (!frame) frame = requestAnimationFrame(render);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // --- The demo plays normally while on screen, with a pause button. ---
    // Reduced-motion readers start paused and can press play.
    let pausedByUser = reduceMotion;
    const sync = () => {
        if (!toggle) return;
        const playing = !video.paused;
        toggle.setAttribute('aria-label', playing ? 'Pause the demo' : 'Play the demo');
        toggle.querySelector('[data-icon-play]')?.toggleAttribute('hidden', playing);
        toggle.querySelector('[data-icon-pause]')?.toggleAttribute('hidden', !playing);
    };
    const play = () => video.play().catch(sync);
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    toggle?.addEventListener('click', () => {
        pausedByUser = !video.paused;
        if (video.paused) play();
        else video.pause();
    });
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !pausedByUser) play();
            else if (!entry.isIntersecting) video.pause();
        }, { threshold: 0.25 }).observe(video);
    } else if (!pausedByUser) {
        play();
    }
    sync();
}
