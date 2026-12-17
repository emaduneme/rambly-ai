// Switches the word after "Your first" in the headline between "idea" and "outline".
// Both words are in the markup, stacked in one slot (see styles.css). The slot's
// width eases to the word on show, so there is no gap and nothing jumps. Each word
// holds for HOLD_MS. Screen readers get the fixed sentence; reduced-motion readers
// keep the first word.
export const HOLD_MS = 5000;

/** The index after `i`, wrapping round to the start. */
export function nextIndex(count: number, i: number): number {
    return (i + 1) % count;
}

export function initRotateWord(el: HTMLElement): void {
    const words = Array.from(el.children) as HTMLElement[];
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (words.length < 2 || reduceMotion) return;

    let i = 0;
    const fit = () => { el.style.width = `${words[i].offsetWidth}px`; };
    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener('resize', fit);

    window.setInterval(() => {
        if (document.hidden) return;
        words[i].classList.remove('is-active');
        i = nextIndex(words.length, i);
        words[i].classList.add('is-active');
        fit();
    }, HOLD_MS);
}
