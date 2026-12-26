'use strict';

/* FormReady India — popup.
   Autofill runs only when the user clicks, only on the active tab
   (activeTab), fills only empty fields, and never submits anything.
   Sensitive fields (password, OTP, Aadhaar, PAN, card) are always skipped. */

function fillFormFromProfile(profile) {
  const KEYWORDS = {
    fullName: ['full name', 'candidate name', 'applicant name', 'your name', 'fullname', 'name of candidate'],
    firstName: ['first name', 'firstname', 'given name'],
    lastName: ['last name', 'lastname', 'surname', 'family name'],
    fatherName: ["father's name", 'father name', 'fathers name', 'father'],
    motherName: ["mother's name", 'mother name', 'mothers name', 'mother'],
    email: ['email', 'e-mail', 'mail id'],
    phone: ['mobile', 'phone', 'contact number', 'whatsapp number'],
    address: ['address', 'residential address', 'correspondence address', 'permanent address'],
    city: ['city', 'district'],
    state: ['state'],
    pinCode: ['pin code', 'pincode', 'postal code', 'zip'],
    qualification: ['qualification', 'highest qualification', 'education'],
    university: ['university', 'college', 'institute', 'board'],
    percentage: ['percentage', 'percent', 'marks obtained', 'cgpa'],
    category: ['category', 'caste category'],
    gender: ['gender', 'sex'],
  };
  const BLOCKED = ['password', 'otp', 'aadhaar', 'aadhar', 'pan card', 'pan number',
    'card number', 'cvv', 'captcha', 'one time', 'secret'];

  function haystack(el) {
    let label = '';
    if (el.id) {
      const l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (l) label = l.textContent || '';
    }
    if (!label && el.closest('label')) label = el.closest('label').textContent || '';
    return [el.name, el.id, el.placeholder, el.getAttribute('aria-label'),
      el.getAttribute('autocomplete'), label].join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  }

  function setValue(el, value) {
    const proto = el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) setter.set.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  let filled = 0, skippedFilled = 0;
  const fields = document.querySelectorAll('input, textarea, select');
  fields.forEach((el) => {
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (['hidden', 'password', 'file', 'checkbox', 'radio', 'submit', 'button', 'image'].includes(type)) return;
    if (el.disabled || el.readOnly || el.offsetParent === null) return;
    const hay = haystack(el);
    if (BLOCKED.some((b) => hay.includes(b))) return;

    // Longest keyword match wins, so "father name" beats plain "name".
    let bestKey = null, bestLen = 0;
    for (const [key, words] of Object.entries(KEYWORDS)) {
      if (!profile[key]) continue;
      for (const w of words) {
        if (hay.includes(w) && w.length > bestLen) { bestKey = key; bestLen = w.length; }
      }
    }
    if (!bestKey) return;
    const value = String(profile[bestKey]).trim();
    if (!value) return;

    if (el.tagName === 'SELECT') {
      const opt = Array.from(el.options).find((o) =>
        o.text.trim().toLowerCase() === value.toLowerCase() ||
        o.value.toLowerCase() === value.toLowerCase() ||
        o.text.trim().toLowerCase().includes(value.toLowerCase()));
      if (!opt) return;
      if (el.value && el.value !== opt.value) { skippedFilled++; return; }
      el.value = opt.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      if (el.value && el.value.trim()) { skippedFilled++; return; }
      setValue(el, value);
    }
    el.style.outline = '2px solid #16a34a';
    el.style.outlineOffset = '1px';
    filled++;
  });
  return { filled, skippedFilled };
}

if (typeof document !== 'undefined') {
  const status = document.getElementById('status');
  const fillBtn = document.getElementById('fillPage');

  document.getElementById('proBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('app.html#pro') });
  });

  document.getElementById('supportBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://github.com/sponsors/itspsr' });
  });

  document.getElementById('openApp').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('app.html') });
    window.close();
  });

  chrome.storage.local.get('profile', ({ profile }) => {
    const count = profile ? Object.values(profile).filter(Boolean).length : 0;
    status.textContent = count
      ? `Profile saved (${count} fields). Open a form, then tap Fill.`
      : 'Tip: open the resizer once and save your profile for autofill.';
  });

  fillBtn.addEventListener('click', async () => {
    fillBtn.disabled = true;
    status.textContent = 'Filling…';
    try {
      const { profile } = await chrome.storage.local.get('profile');
      if (!profile || !Object.values(profile).some(Boolean)) {
        status.textContent = 'No profile saved yet. Open the resizer → My Profile.';
        return;
      }
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !/^https?:/.test(tab.url || '')) {
        status.textContent = 'Open the application form tab first, then tap Fill.';
        return;
      }
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: fillFormFromProfile,
        args: [profile],
      });
      const { filled, skippedFilled } = result.result || { filled: 0, skippedFilled: 0 };
      status.textContent = filled
        ? `Filled ${filled} field${filled === 1 ? '' : 's'} (green outline). Review everything before you submit.` +
          (skippedFilled ? ` ${skippedFilled} already-filled field(s) left untouched.` : '')
        : 'No matching empty fields found on this page.';
    } catch (err) {
      status.textContent = 'Could not fill this page. Some sites block extensions — fill manually there.';
    } finally {
      fillBtn.disabled = false;
    }
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fillFormFromProfile };
}
