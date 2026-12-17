import './styles.css';
import { loadAnalytics } from './analytics';
import { initSignupForm } from './form';
import { initPhone } from './phone';
import { initHeaderCta } from './headerCta';
import { initRotateWord } from './rotateWord';

loadAnalytics(import.meta.env.VITE_UMAMI_WEBSITE_ID);

const step2 = document.querySelector<HTMLElement>('[data-step2]');
if (step2) {
    document.querySelectorAll<HTMLFormElement>('form[data-signup]').forEach((form) => initSignupForm(form, step2));
}
const phone = document.querySelector<HTMLElement>('[data-phone-act]');
if (phone) initPhone(phone);

const headerCta = document.querySelector<HTMLElement>('[data-header-cta]');
if (headerCta) initHeaderCta(headerCta, Array.from(document.querySelectorAll('form[data-signup], [data-step2]')));

const rotateWord = document.querySelector<HTMLElement>('[data-rotate]');
if (rotateWord) initRotateWord(rotateWord);
