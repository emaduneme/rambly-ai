# Waitlist page: instructions for Claude Code

This folder is the Rambly waitlist site. It is a separate Vercel project (Root Directory = `landing`). Read the root `CLAUDE.md` and `docs/BRAND.md` first.

## The page today

Cruip-style layout in Rambly's black, white and Mauve, top to bottom:

1. Floating header: logo tile + "Rambly", and a black "Join the waitlist" button that jumps to the form.
2. Hero, centred: "Your first draft is already in your **head.**" (the last word is Mauve; the word after "Your first" switches between "idea" and "outline" every 5s, underlined in Mauve, and the slot eases to each word's width, `src/rotateWord.ts`), "Say it. Rambly writes it down.", the email form and the founding-member line.
3. The turning phone (`src/phone.ts`), on the page background: a 320vh section (200vh on phones) with a sticky stage. As you scroll, the 3D CSS phone turns (angle from `--p`) and the three steps (Talk, Rambly organizes it, Edit and keep going) cross-fade beside it. The app demo (`public/video/rambly-screen.mp4`) plays on the phone's screen on its own, muted and looped while on screen, with a play/pause button. Reduced motion: the phone faces front and the demo waits for play.
4. Why talking it through helps: an icon and one short claim per finding, each with a footnote number; the full sources sit in small print in the footer (Chi et al. 1994 on self-explanation; Masicampo & Baumeister 2011 on plan making). Rambly is for thinking ideas through, not drafting, so do not cite drafting studies such as mind-to-paper, and do not claim talking produces more ideas than writing (the one direct study found the opposite).
5. FAQ (native `details`).
6. Closing call to action on the dark stage, with a second signup form.
7. Footer: Privacy link, contact email (rearguardonline@gmail.com), "© 2026 Emmanuel Maduneme", and the big faint "Rambly" wordmark.

The page follows the device's light or dark setting. Dark colours are in `src/styles.css` and `docs/BRAND.md`.

After signup, the hero form is replaced by the optional step 2 panel ("Optional: two taps") with role and use-case chips.

The phone's screen video is cut from `Documents/Awesome_videos_Opus/projects/rambly-demo/rambly-walkthrough.mp4`: first 30.4s, `crop=656:1300:212:278`, scaled to 480px wide, no sound. Re-export it the same way if the walkthrough changes. The scroll pattern follows Nate Herk's Scrollcraft skill (`Documents/scroll-craft`), without its engine.

## Design tokens

All tokens live in `src/styles.css` inside `@theme`. Tailwind's default colours, spacing, radius and text sizes are switched off (`--color-*: initial` etc.), so only these utilities exist:

| Kind | Tokens |
|---|---|
| Colour | `bg` `surface` `ink` `muted` `line` `accent` `accent-tint` `error` `white` `transparent` |
| Spacing | `0` `1` (4px) `2` (8px) `3` (12px) `4` (16px) `6` (24px) `8` (32px) `10` (40px) `12` (48px) `16` (64px) `24` (96px) |
| Radius | `rounded-ui` (12px), `rounded-full` |
| Text | `text-small` `text-body` `text-lead` `text-title` `text-hero` |
| Font | `font-sans` (Geist), `font-mono` (Geist Mono) |

If a class like `p-3`, `text-gray-500` or `rounded-lg` does nothing, that is why. Use a token or add one on purpose.

## Accent rule

Mauve appears in exactly these places. Do not add more without asking:

- Submit buttons (`bg-accent`).
- The last word of the headline (`text-accent`).
- The underline under the rotating headline word (idea, outline).
- Selected step-2 chips (`.choice:has(:checked)`).
- Focus outline.
- Inside the phone's demo video (it is baked into the footage).

The hero glow and the footer wordmark are grey on purpose, not Mauve.

## Things the tests rely on

`tests/form.test.ts` loads `index.html` and checks the form (`tests/phone.test.ts` covers the scroll maths). Keep:

- `form[data-signup]` (the first one is the main form), `#email`, the hidden `website` honeypot field.
- `[data-step2]`, `[data-step2-form]`, `[data-step2-status]`, `[data-step2-save]`, `[data-step2-skip]`, and a focusable `legend` (tabindex="-1") as the first legend in step 2.
- `[data-status]` inside each signup form.
- Radio `name`/`value` pairs: `role` = masters, phd, faculty, staff_researcher, other. `use_case` = drafting, ideas, teaching, personal, other. Kit tags and fields depend on these values.


## Checks

```bash
npm test && npm run typecheck && npm run build
```

Then look at the page at 1440×900 and 390×844.

## Deploy notes

- `vercel.json` sets `cleanUrls`, so `/privacy` and `/confirmed` work without `.html`.
- Env vars: `KIT_API_KEY`, `KIT_FORM_ID`, `KIT_ROLE_TAGS`, `SIGNUP_TOKEN_SECRET`, `VITE_UMAMI_WEBSITE_ID` (optional). Details in `README.md`. Copy `.env.example` to `.env.local` for `npx vercel dev`.
- Fonts load from Google Fonts (Geist, Geist Mono). If they fail, the page falls back to the system sans.
