// SSOT Phase 166 §10.1 (Task 13) — accessibility audit (zero new deps).
// Run: pnpm exec playwright test e2e/a11y.spec.ts
// - Checks the rules axe would flag most often (alt text, accessible names,
//   label association, one h1, landmarks, positive tabindex, dangling aria refs)
//   without adding @axe-core/playwright to the dependency tree.
// - Authenticated pages run only when E2E_USER_JWT is provided.
import { expect, test, type Page } from '@playwright/test';

interface Violation {
  rule: string;
  detail: string;
}

async function audit(page: Page): Promise<Violation[]> {
  return page.evaluate(() => {
    const out: Array<{ rule: string; detail: string }> = [];
    const accessibleName = (el: Element): string =>
      (
        el.getAttribute('aria-label') ??
        el.getAttribute('title') ??
        (el.textContent ?? '')
      ).trim();

    for (const img of Array.from(document.querySelectorAll('img'))) {
      if (!img.hasAttribute('alt')) out.push({ rule: 'image-alt', detail: img.getAttribute('src') ?? 'img' });
    }
    for (const el of Array.from(document.querySelectorAll('button, a[href]'))) {
      if (!accessibleName(el)) {
        out.push({ rule: 'accessible-name', detail: `${el.tagName.toLowerCase()} ${el.outerHTML.slice(0, 80)}` });
      }
    }
    for (const input of Array.from(document.querySelectorAll('input, select, textarea'))) {
      const id = input.getAttribute('id');
      const labelled =
        input.hasAttribute('aria-label') ||
        input.hasAttribute('aria-labelledby') ||
        (id !== null && document.querySelector(`label[for="${CSS.escape(id)}"]`) !== null) ||
        input.closest('label') !== null;
      if (!labelled) out.push({ rule: 'label', detail: input.outerHTML.slice(0, 80) });
    }
    const h1 = document.querySelectorAll('h1');
    if (h1.length !== 1) out.push({ rule: 'h1-count', detail: String(h1.length) });
    if (document.querySelector('main') === null) out.push({ rule: 'landmark-main', detail: 'missing <main>' });
    for (const el of Array.from(document.querySelectorAll('[tabindex]'))) {
      const value = Number(el.getAttribute('tabindex'));
      if (value > 0) out.push({ rule: 'tabindex-positive', detail: el.outerHTML.slice(0, 80) });
    }
    for (const el of Array.from(document.querySelectorAll('[aria-controls], [aria-labelledby], [aria-describedby]'))) {
      for (const attr of ['aria-controls', 'aria-labelledby', 'aria-describedby']) {
        const ref = el.getAttribute(attr);
        if (!ref) continue;
        for (const id of ref.split(/\s+/)) {
          if (id && document.getElementById(id) === null) {
            out.push({ rule: 'aria-ref', detail: `${attr}="${id}"` });
          }
        }
      }
    }
    return out;
  });
}

const PUBLIC_PAGES = ['/', '/storefront', '/catalog', '/login'];
const PROTECTED_PAGES = ['/orders', '/profile', '/affiliate', '/wallet', '/checkout'];

test.describe('accessibility audit', () => {
  for (const path of PUBLIC_PAGES) {
    test(`public ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      // Boot/splash frames are not the page under review: wait for the main
      // landmark (a missing one still fails the audit below).
      await page.locator('main').first().waitFor({ state: 'attached', timeout: 20_000 }).catch(() => undefined);
      const violations = await audit(page);
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    });
  }

  for (const path of PROTECTED_PAGES) {
    test(`protected ${path}`, async ({ page }) => {
      test.skip(!process.env.E2E_USER_JWT, 'E2E_USER_JWT not set');
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.locator('main').first().waitFor({ state: 'attached', timeout: 20_000 }).catch(() => undefined);
      const violations = await audit(page);
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    });
  }
});
