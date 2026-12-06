import { initLayout } from '../components/layout.js';
import { html, mount, toast } from '../ui.js';
import { getUser } from '../state.js';

const root = document.getElementById('contact-root');

function render() {
  const user = getUser();
  mount(root, html`
    <div class="breadcrumb"><a href="/">Home</a> / <a href="/pages/help.html">Help Center</a> / <span>Contact Us</span></div>
    
    <div class="page-title">
      <div>
        <h1>Contact Customer Support</h1>
        <p class="muted">Have questions about an order or need assistance? Send us a message and our team will get back to you promptly.</p>
      </div>
    </div>

    <div class="contact-layout">
      <section class="card" style="padding:var(--space-5)" aria-label="Support form">
        <div id="form-container">
          <form id="contact-form" novalidate>
            <div class="form-grid">
              <div class="field">
                <label for="c-name">Your Name</label>
                <input class="input" id="c-name" name="name" type="text" required placeholder="e.g. John Doe" value="${user?.name || ''}">
              </div>
              <div class="field">
                <label for="c-email">Your Email Address</label>
                <input class="input" id="c-email" name="email" type="email" required placeholder="e.g. name@example.com" value="${user?.email || ''}">
              </div>
              <div class="field">
                <label for="c-topic">What can we help you with?</label>
                <select class="input" id="c-topic" name="topic" required>
                  <option value="order">Order Tracking & Delivery</option>
                  <option value="return">Returns & Refund Request</option>
                  <option value="payment">Payment & Billing Issue</option>
                  <option value="product">Product Details & Availability</option>
                  <option value="other">General Feedback / Other</option>
                </select>
              </div>
              <div class="field">
                <label for="c-order">Order ID <span class="muted small">(optional)</span></label>
                <input class="input" id="c-order" name="orderId" type="text" placeholder="e.g. ORD-10294">
              </div>
              <div class="field span-2">
                <label for="c-message">Message</label>
                <textarea class="textarea" id="c-message" name="message" rows="5" required minlength="10" placeholder="Please describe how we can assist you..."></textarea>
              </div>
            </div>
            <div style="margin-top:var(--space-4)">
              <button class="btn btn--primary btn--lg" type="submit" id="submit-contact">Send message</button>
            </div>
          </form>
        </div>
      </section>

      <aside class="panel" aria-label="Support details">
        <h2 style="font-size:1.25rem;margin-bottom:var(--space-4)">Get in touch directly</h2>
        <div class="contact-info-list">
          <div class="contact-item">
            <div class="ci-icon">✉️</div>
            <div>
              <h4>Email Support</h4>
              <p><a href="mailto:support@e-mart.example">support@e-mart.example</a></p>
              <p class="small muted">Average reply time: under 24 hrs</p>
            </div>
          </div>
          <div class="contact-item">
            <div class="ci-icon">🕒</div>
            <div>
              <h4>Operating Hours</h4>
              <p>Monday – Saturday</p>
              <p class="small muted">9:00 AM – 6:00 PM IST</p>
            </div>
          </div>
          <div class="contact-item">
            <div class="ci-icon">⚡</div>
            <div>
              <h4>Fast Answers</h4>
              <p>Looking for quick answers?</p>
              <p class="small"><a href="/pages/help.html" class="link-btn">Visit our Help Center & FAQs →</a></p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  `);

  const form = document.getElementById('contact-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const name = form.name.value.trim();
      const topic = form.topic.options[form.topic.selectedIndex].text;
      
      const container = document.getElementById('form-container');
      container.innerHTML = `
        <div class="alert alert--success" style="padding:var(--space-5);text-align:center">
          <div style="font-size:2.5rem;margin-bottom:var(--space-2)">✓</div>
          <h3 style="margin-bottom:var(--space-2)">Message Received!</h3>
          <p style="margin:0 0 var(--space-4)">Thank you <strong>${name}</strong>. We have logged your inquiry regarding <em>${topic}</em> and our customer support team will reply to your email within 24 business hours.</p>
          <a class="btn btn--outline btn--sm" href="/pages/help.html">Return to Help Center</a>
        </div>
      `;
      toast('Message sent successfully!', 'success');
    });
  }
}

(async () => {
  await initLayout();
  render();
})();
