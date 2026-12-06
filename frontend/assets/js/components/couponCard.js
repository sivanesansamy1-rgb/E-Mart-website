import { html, formatPrice, toast } from '../ui.js';

/**
 * Modern voucher / coupon ticket component
 * Features:
 * - High-contrast savings badge (e.g. 10% OFF / ₹200 OFF)
 * - Clear minimum spend / terms
 * - Distinct ticket perforation with authentic cutout notches
 * - Interactive copy code button with checkmark feedback
 */
export function couponTicket(c) {
  const isPercent = c.type === 'percent' || c.type === 'percentage';
  const valText = isPercent ? `${c.value}%` : `₹${c.value}`;
  const minSpend = c.minOrderValue ? `Min. spend ${formatPrice(c.minOrderValue)}` : 'No min. spend';

  return html`
    <div class="coupon-ticket" data-code="${c.code}" role="region" aria-label="Coupon offer ${c.code}">
      <div class="coupon-ticket__accent-bar" aria-hidden="true"></div>
      
      <div class="coupon-ticket__stub">
        <div class="coupon-ticket__hero">
          <div class="coupon-ticket__amount">
            <span class="coupon-ticket__value">${valText}</span>
            <span class="coupon-ticket__unit">OFF</span>
          </div>
          <span class="coupon-ticket__pill">${minSpend}</span>
        </div>
        <p class="coupon-ticket__desc" title="${c.description || ''}">${c.description || 'Special store promotion discount.'}</p>
      </div>

      <div class="coupon-ticket__perforation" aria-hidden="true">
        <span class="coupon-ticket__notch coupon-ticket__notch--top"></span>
        <span class="coupon-ticket__line"></span>
        <span class="coupon-ticket__notch coupon-ticket__notch--bottom"></span>
      </div>

      <div class="coupon-ticket__action">
        <span class="coupon-ticket__action-label">PROMO CODE</span>
        <code class="coupon-ticket__code">${c.code}</code>
        <button class="coupon-ticket__copy-btn" type="button" data-copy="${c.code}" title="Copy code ${c.code}" aria-label="Copy coupon code ${c.code}">
          <svg class="coupon-ticket__icon-copy" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          <span class="coupon-ticket__copy-label">Copy</span>
        </button>
      </div>
    </div>
  `;
}

/**
 * Attaches a unified click-to-copy handler to a container holding coupon tickets.
 */
export function attachCouponCopyHandler(container) {
  if (!container) return;
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-copy]') || e.target.closest('[data-copy-coupon]');
    const ticket = e.target.closest('.coupon-ticket');
    const code = btn?.dataset.copy || btn?.dataset.copyCoupon || ticket?.dataset.code;
    if (!code) return;

    const targetBtn = ticket ? ticket.querySelector('.coupon-ticket__copy-btn') : btn;

    navigator.clipboard.writeText(code).then(() => {
      if (targetBtn) {
        targetBtn.classList.add('is-copied');
        const label = targetBtn.querySelector('.coupon-ticket__copy-label') || targetBtn.querySelector('span');
        const icon = targetBtn.querySelector('.coupon-ticket__icon-copy');
        const origLabel = label ? label.textContent : 'Copy';
        if (label) label.textContent = 'Copied!';
        if (icon) {
          icon.dataset.origHtml = icon.innerHTML;
          icon.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';
        }
        setTimeout(() => {
          targetBtn.classList.remove('is-copied');
          if (label) label.textContent = origLabel;
          if (icon && icon.dataset.origHtml) icon.innerHTML = icon.dataset.origHtml;
        }, 1800);
      }
      toast(`Coupon "${code}" copied to clipboard!`, 'success');
    }).catch(() => {
      toast(`Coupon code: ${code}`, 'info');
    });
  });
}
