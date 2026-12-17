// Hides the header's "Join the waitlist" button while any signup form (or the
// step 2 panel that replaces it) is on screen, so the page never shows two at once.
export function initHeaderCta(button: HTMLElement, targets: Element[]): void {
    if (!('IntersectionObserver' in window) || targets.length === 0) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) visible.add(entry.target);
            else visible.delete(entry.target);
        }
        button.classList.toggle('is-hidden', visible.size > 0);
    }, { rootMargin: '-72px 0px 0px 0px' }); // ignore what sits under the floating header
    targets.forEach((el) => observer.observe(el));
}
