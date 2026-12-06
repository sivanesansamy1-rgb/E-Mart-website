import { post, put } from '../api.js';
import { html, openModal, toast, withLoading } from '../ui.js';
import { field, validateForm, rules, formAlert, showServerErrors } from '../forms.js';

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other'];

/** Opens an add/edit address dialog. Calls onSaved(address) after a successful save. */
export function openAddressModal(address = null, onSaved = () => {}) {
  const a = address || {};
  const { dialog, close } = openModal({
    title: address ? 'Edit address' : 'Add a new address',
    body: html`<form id="address-form" novalidate><div id="addr-alert"></div>
      <div class="form-grid">
        ${field({ id: 'a-name', name: 'fullName', label: 'Full name', value: a.fullName || '', autocomplete: 'name', required: true, maxlength: 80 })}
        ${field({ id: 'a-phone', name: 'phone', label: 'Mobile number', value: a.phone || '', type: 'tel', autocomplete: 'tel-national', required: true, inputmode: 'numeric', maxlength: 10 })}
        ${field({ id: 'a-pin', name: 'pincode', label: 'Pincode', value: a.pincode || '', autocomplete: 'postal-code', required: true, inputmode: 'numeric', maxlength: 6 })}
        <div class="field"><label for="a-state">State <span aria-hidden="true" style="color:var(--chili-600)">*</span></label>
          <select class="select" id="a-state" name="state" required><option value="">Select state</option>${STATES.map((s) => html`<option ${a.state === s ? 'selected' : ''}>${s}</option>`)}</select><div class="field__error" id="a-state-err" role="alert"></div></div>
        <div class="span-2">${field({ id: 'a-line1', name: 'line1', label: 'Flat, house no., building, street', value: a.line1 || '', autocomplete: 'address-line1', required: true, maxlength: 150 })}</div>
        <div class="span-2">${field({ id: 'a-line2', name: 'line2', label: 'Area, locality (optional)', value: a.line2 || '', autocomplete: 'address-line2', maxlength: 150 })}</div>
        ${field({ id: 'a-city', name: 'city', label: 'City', value: a.city || '', autocomplete: 'address-level2', required: true, maxlength: 60 })}
        ${field({ id: 'a-landmark', name: 'landmark', label: 'Landmark (optional)', value: a.landmark || '', maxlength: 100 })}
        <div class="field"><label for="a-type">Address type</label><select class="select" id="a-type" name="type">${['home', 'work', 'other'].map((t) => html`<option value="${t}" ${(a.type || 'home') === t ? 'selected' : ''}>${t[0].toUpperCase() + t.slice(1)}</option>`)}</select></div>
        <div class="field" style="align-self:end"><label class="check"><input type="checkbox" name="isDefault" ${a.isDefault ? 'checked' : ''}> Make this my default address</label></div>
      </div></form>`,
    footer: html`<button class="btn btn--ghost" data-modal-close>Cancel</button><button class="btn btn--primary" id="save-address">Save address</button>`,
  });

  const form = dialog.querySelector('#address-form');
  const save = async () => {
    const { ok, values } = validateForm(form, {
      fullName: [rules.required('Name'), rules.minLength(2, 'Name')], phone: [rules.phone()], pincode: [rules.pincode()],
      state: [rules.required('State')], line1: [rules.required('Address'), rules.minLength(3, 'Address')], city: [rules.required('City')],
    });
    if (!ok) return;
    const payload = { ...values, line2: form.line2.value.trim(), landmark: form.landmark.value.trim(), type: form.type.value, isDefault: form.isDefault.checked };
    await withLoading(dialog.querySelector('#save-address'), async () => {
      try {
        const res = address ? await put(`/users/me/addresses/${address._id}`, payload) : await post('/users/me/addresses', payload);
        toast(res.message, 'success');
        close();
        onSaved(res.data.address);
      } catch (err) { formAlert(dialog.querySelector('#addr-alert'), err.message); showServerErrors(form, err.details); }
    });
  };
  dialog.querySelector('#save-address').addEventListener('click', save);
  form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
}

export const addressLines = (a) => html`<strong>${a.fullName}</strong> <span class="badge">${a.type}</span><br>${a.line1}${a.line2 ? `, ${a.line2}` : ''}${a.landmark ? `, near ${a.landmark}` : ''}<br>${a.city}, ${a.state} - ${a.pincode}<br><span class="muted small">Phone: ${a.phone}</span>`;
