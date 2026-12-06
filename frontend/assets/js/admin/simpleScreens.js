/** Categories, coupons and banners are plain create/edit/delete screens built with crudScreen(). */
import { html, formatPrice, formatDate } from '../ui.js';
import { crudScreen, yesNo } from './common.js';

export const categories = crudScreen({
  title: 'Categories', endpoint: '/admin/categories', listKey: 'categories', singular: 'category',
  columns: [
    { label: 'Name', cell: (c) => html`<span aria-hidden="true">${c.icon}</span> <strong>${c.name}</strong>` },
    { label: 'Products', cell: (c) => c.productCount },
    { label: 'Order', cell: (c) => c.sortOrder },
    { label: 'Active', cell: (c) => yesNo(c.isActive) },
  ],
  fields: [
    { name: 'name', label: 'Name', required: true },
    { name: 'icon', label: 'Icon (emoji)', hint: 'Shown in menus' },
    { name: 'description', label: 'Description', type: 'textarea', span2: true, max: 300 },
    { name: 'sortOrder', label: 'Display order', type: 'number', default: 0, min: 0 },
    { name: 'isActive', label: 'Visible in the store', type: 'checkbox', default: true },
  ],
});

export const coupons = crudScreen({
  title: 'Coupons', endpoint: '/admin/coupons', listKey: 'coupons', singular: 'coupon',
  intro: 'Discounts are always calculated on the server when a customer applies a code.',
  columns: [
    { label: 'Code', cell: (c) => html`<code><strong>${c.code}</strong></code>` },
    { label: 'Discount', cell: (c) => (c.type === 'percent' ? `${c.value}%${c.maxDiscount ? ` (max ${formatPrice(c.maxDiscount)})` : ''}` : formatPrice(c.value)) },
    { label: 'Min order', cell: (c) => formatPrice(c.minOrderValue) },
    { label: 'Used', cell: (c) => `${c.usedCount}${c.usageLimit ? ` / ${c.usageLimit}` : ''}` },
    { label: 'Expires', cell: (c) => (c.expiresAt ? formatDate(c.expiresAt) : 'Never') },
    { label: 'Active', cell: (c) => yesNo(c.isActive) },
  ],
  fields: [
    { name: 'code', label: 'Code', required: true, hint: 'Letters, numbers, - and _ (3-20)' },
    { name: 'type', label: 'Type', type: 'select', options: [['percent', 'Percentage off'], ['flat', 'Flat amount off']], default: 'percent' },
    { name: 'value', label: 'Value (% or ₹)', type: 'number', required: true, min: 1, default: 10 },
    { name: 'maxDiscount', label: 'Max discount ₹ (0 = none)', type: 'number', default: 0, min: 0 },
    { name: 'minOrderValue', label: 'Minimum order ₹', type: 'number', default: 0, min: 0 },
    { name: 'perUserLimit', label: 'Uses per customer (0 = unlimited)', type: 'number', default: 1, min: 0 },
    { name: 'usageLimit', label: 'Total uses (0 = unlimited)', type: 'number', default: 0, min: 0 },
    { name: 'startsAt', label: 'Starts on', type: 'date' },
    { name: 'expiresAt', label: 'Expires on', type: 'date', endOfDay: true },
    { name: 'description', label: 'Description shown to customers', span2: true },
    { name: 'isPublic', label: 'Show in public offers list', type: 'checkbox', default: true },
    { name: 'isActive', label: 'Active', type: 'checkbox', default: true },
  ],
});

export const banners = crudScreen({
  title: 'Promotional banners', endpoint: '/admin/banners', listKey: 'banners', singular: 'banner',
  columns: [
    { label: 'Title', cell: (b) => html`<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${b.bgColor};vertical-align:middle"></span> <strong>${b.title}</strong><br><span class="small muted">${b.subtitle}</span>` },
    { label: 'Link', cell: (b) => b.linkUrl },
    { label: 'Order', cell: (b) => b.sortOrder },
    { label: 'Active', cell: (b) => yesNo(b.isActive) },
  ],
  fields: [
    { name: 'title', label: 'Headline', required: true, span2: true },
    { name: 'subtitle', label: 'Sub-headline', span2: true },
    { name: 'imageUrl', label: 'Image URL (https://… or /uploads/…)', span2: true },
    { name: 'linkUrl', label: 'Button link', default: '/pages/products.html' },
    { name: 'ctaText', label: 'Button text', default: 'Shop now' },
    { name: 'bgColor', label: 'Background colour', type: 'color', default: '#0e6f78' },
    { name: 'sortOrder', label: 'Display order', type: 'number', default: 0, min: 0 },
    { name: 'isActive', label: 'Visible on the home page', type: 'checkbox', default: true },
  ],
});
