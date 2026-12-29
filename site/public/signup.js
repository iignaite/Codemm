export function wire(form, send) {
  const status = form.querySelector('[role="status"]');
  const button = form.querySelector('button');
  form.hidden = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    let text = "That didn't save. Check your connection and try again.";
    try {
      const res = await send('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify({ email: form.elements.email.value, website: form.elements.website.value }),
      });
      if (res.ok) {
        text = "Saved. You'll get an email when a new version is out.";
        form.reset();
      } else if (res.status === 400) {
        text = "That address didn't save. Check it and try again.";
      } else {
        text = "That didn't save. Try again in a minute.";
      }
    } catch {}
    status.textContent = text;
    button.disabled = false;
  });
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('[data-signup]');
  if (form) wire(form, (url, init) => fetch(url, init));
}
