import { html, formatPrice, formatPrice2 } from '../ui.js';

/** Price breakdown. Every number comes from the server - the browser never calculates totals. */
export const priceSummary = (cart) => {
  const p = cart.pricing;
  return html`
    <div class="summary__row"><span>Price (${cart.itemCount} ${cart.itemCount === 1 ? 'item' : 'items'})</span><span class="num">${formatPrice(p.mrpTotal)}</span></div>
    ${p.productDiscount > 0 ? html`<div class="summary__row"><span>Product discount</span><span class="num discount-text">− ${formatPrice(p.productDiscount)}</span></div>` : ''}
    ${p.couponDiscount > 0 ? html`<div class="summary__row"><span>Coupon (${p.couponCode})</span><span class="num discount-text">− ${formatPrice(p.couponDiscount)}</span></div>` : ''}
    <div class="summary__row"><span>Delivery</span><span class="num">${p.shipping === 0 ? html`<span class="discount-text">Free</span>` : formatPrice(p.shipping)}</span></div>
    <div class="summary__row summary__row--total"><span>Total payable</span><span class="num">${formatPrice(p.total)}</span></div>
    <div class="summary__row muted"><span>Includes GST</span><span class="num">${formatPrice2(p.taxIncluded)}</span></div>
    ${p.totalSavings > 0 ? html`<div class="summary__save">You will save ${formatPrice(p.totalSavings)} on this order</div>` : ''}
    ${p.amountToFreeShipping > 0 ? html`<p class="small" style="margin:var(--space-3) 0 0">Add ${formatPrice(p.amountToFreeShipping)} more for free delivery</p><div class="free-ship" aria-hidden="true"><span style="width:${Math.min(100, Math.round(((p.freeShippingThreshold - p.amountToFreeShipping) / p.freeShippingThreshold) * 100))}%"></span></div>` : ''}`;
};

export const couponBox = (cart, availableCoupons = []) => html`
  <div class="coupon-box">
    ${cart.pricing.couponCode ? html`<div class="alert alert--success row row--between" style="margin:0"><span>Coupon <strong>${cart.pricing.couponCode}</strong> applied</span><button class="link-btn" data-action="remove-coupon">Remove</button></div>`
      : html`<form id="coupon-form" novalidate><label class="visually-hidden" for="coupon-code">Coupon code</label><input class="input" id="coupon-code" name="code" placeholder="Have a coupon?" maxlength="20" autocomplete="off"><button class="btn btn--outline" type="submit">Apply</button></form>`}
    ${cart.coupon.error ? html`<p class="field__error">${cart.coupon.error}</p>` : ''}
    ${!cart.pricing.couponCode && availableCoupons.length ? html`<p class="small muted" style="margin:var(--space-2) 0 0">Try ${availableCoupons.slice(0, 3).map((c, i) => html`${i ? ', ' : ''}<button type="button" class="link-btn" data-use-coupon="${c.code}">${c.code}</button>`)}</p>` : ''}
  </div>`;
