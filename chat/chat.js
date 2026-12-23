/* Corvelle website chat. One file, no accounts, no monthly service.
   It answers from a written list of questions and takes enquiries. It is not AI.

   Settings live in window.CORVELLE_CHAT, set before this script loads:
     name      business name, shown at the top
     short     short name for the button
     colour    button and header colour          ink   text colour on top of it
     hello     first message
     chips     up to 4 suggested questions
     answers   [["word|other word", "answer"], ...]  first match with the most hits wins
     ask       { need: "What do you need?", when: "When suits you?" }
     phone     shown when the chat can't answer or can't send
     email     the business's own inbox
     endpoint  where enquiries are posted, e.g. https://formsubmit.co/ajax/<your address>
     privacy   link to the site's privacy policy (optional)
     openOnLoad  true = the chat is already open when the page loads
     demo      true = nothing is sent anywhere; the chat shows what the owner would receive,
               and the button and chat sit above our host's corner badge */
(() => {
  const C = window.CORVELLE_CHAT;
  if (!C || document.getElementById('cvc-root')) return;

  const root = document.createElement('div');
  root.id = 'cvc-root';
  document.body.append(root);
  const shadow = root.attachShadow({ mode: 'open' });
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const style = el('style');
  style.textContent = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button,input{font:inherit}
.open{position:fixed;right:16px;bottom:${C.demo ? 72 : 16}px;z-index:2147483000;min-height:52px;padding:0 20px;border:2px solid #fff;border-radius:26px;background:var(--c);color:var(--i);font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.28)}
.box{position:fixed;right:16px;bottom:${C.demo ? 72 : 16}px;z-index:2147483001;width:min(380px,calc(100vw - 32px));height:min(580px,calc(100dvh - ${C.demo ? 88 : 32}px));display:none;flex-direction:column;background:#fff;color:#1b1b1b;border-radius:14px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.32)}
.box.on{display:flex}
.head{display:flex;align-items:center;gap:8px;padding:12px 8px 12px 16px;background:var(--c);color:var(--i)}
.head b{flex:1;font-size:16px;line-height:1.3}
.head button{width:44px;height:44px;border:0;background:none;color:inherit;font-size:24px;cursor:pointer}
.log>*{flex-shrink:0}
.log{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}
.m{max-width:86%;padding:10px 13px;border-radius:12px;font-size:15px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
.bot{align-self:flex-start;background:#f0f0ee}
.me{align-self:flex-end;background:var(--c);color:var(--i)}
.opts{display:flex;flex-wrap:wrap;gap:8px}
.opts button{min-height:40px;padding:8px 13px;border:1px solid #8a8a86;border-radius:20px;background:#fff;color:#1b1b1b;font-size:14px;text-align:left;cursor:pointer}
.card{border:1px solid #c9c9c4;border-radius:12px;font-size:14px;line-height:1.45;overflow:hidden}
.card h2{margin:0;padding:9px 13px;background:#1b1b1b;color:#fff;font-size:13px;font-weight:600}
.card dl{margin:0;padding:11px 13px;display:grid;grid-template-columns:auto 1fr;gap:5px 12px}
.card dt{color:#5c5c58}.card dd{margin:0;overflow-wrap:anywhere}
form{display:flex;gap:8px;padding:12px 12px 8px;border-top:1px solid #dededa}
input{flex:1;min-width:0;height:46px;padding:0 13px;border:1px solid #767672;border-radius:10px;background:#fff;color:#1b1b1b;font-size:16px}
form button{height:46px;padding:0 17px;border:0;border-radius:10px;background:var(--c);color:var(--i);font-size:15px;font-weight:600;cursor:pointer}
.note{margin:0;padding:0 12px 11px;font-size:12px;line-height:1.4;color:#5c5c58}
a{color:inherit}
:focus-visible{outline:3px solid #1a73e8;outline-offset:2px}`;

  const wrap = el('div');
  wrap.style.setProperty('--c', C.colour || '#1b1b1b');
  wrap.style.setProperty('--i', C.ink || '#fff');
  const open = el('button', 'open', 'Ask ' + (C.short || C.name));
  open.type = 'button';
  open.setAttribute('aria-expanded', 'false');
  const box = el('section', 'box');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Chat with ' + C.name);
  const head = el('div', 'head');
  const close = el('button', '', '\u00d7');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close chat');
  head.append(el('b', '', C.name), close);
  const log = el('div', 'log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  const form = el('form');
  const input = el('input');
  input.setAttribute('aria-label', 'Your message');
  input.placeholder = 'Type a question';
  input.maxLength = 500;
  form.append(input, el('button', '', 'Send'));
  const note = el('p', 'note', 'Automatic answers. Details you leave go to ' + C.name + '. ');
  if (C.privacy) {
    const p = el('a', '', 'Privacy policy');
    p.href = C.privacy;
    p.target = '_blank';
    p.rel = 'noopener';
    note.append(p);
  }
  box.append(head, log, form, note);
  wrap.append(open, box);
  shadow.append(style, wrap);

  const bottom = () => { log.scrollTop = log.scrollHeight; };
  const say = (text, who = 'bot') => { const m = el('div', 'm ' + who, text); log.append(m); bottom(); return m; };
  const options = list => {
    const o = el('div', 'opts');
    list.forEach(t => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => take(t); o.append(b); });
    log.append(o);
    bottom();
  };

  const LEAVE = 'Leave my details';
  const reach = [C.phone && 'call ' + C.phone, C.email && 'email ' + C.email].filter(Boolean).join(' or ');
  const rules = (C.answers || []).map(([words, answer]) => [new RegExp('\\b(?:' + words + ')', 'gi'), answer]);
  const steps = [
    ['Name', () => 'What\u2019s your name?'],
    ['Contact', () => 'What\u2019s the best phone number or email to reach you on?'],
    ['Need', () => (C.ask && C.ask.need) || 'What do you need?'],
    ['When', () => (C.ask && C.ask.when) || 'When suits you?']
  ];
  let lead = null;
  let step = 0;

  const validContact = t => /\S+@\S+\.\S+/.test(t) || t.replace(/\D/g, '').length >= 7;

  function start() {
    lead = {};
    step = 0;
    say('Happy to pass that on. What\u2019s your name?');
  }

  function answer(q) {
    if (/\b(leave my details|call me|contact me|book|booking|reserv|ask about|appointment|quote|estimate|enquir|inquir|tour|visit)/i.test(q)) {
      const hit = best(q);
      if (hit && /\?|\b(how|what|do you|can i|is|are)\b/i.test(q) && q !== LEAVE) return reply(hit);
      return start();
    }
    const hit = best(q);
    if (hit) return reply(hit);
    say('I don\u2019t have an answer to that one. Leave your details and the team will reply' + (reach ? ', or ' + reach : '') + '.');
    options([LEAVE]);
  }

  function best(q) {
    let top = null;
    let score = 0;
    for (const [re, a] of rules) {
      const n = new Set((q.match(re) || []).map(x => x.toLowerCase())).size;
      if (n > score) { top = a; score = n; }
    }
    return top;
  }

  function reply(text) { say(text); options([LEAVE]); }

  async function finish() {
    const d = lead;
    lead = null;
    if (C.demo) {
      say('Thanks, ' + d.Name + '. The team will get back to you.');
      const card = el('div', 'card');
      card.append(el('h2', '', 'Demo: the email ' + C.name + ' would get'));
      const dl = el('dl');
      Object.entries({ Name: d.Name, Contact: d.Contact, Need: d.Need, When: d.When }).forEach(([k, v]) => dl.append(el('dt', '', k), el('dd', '', v)));
      card.append(dl);
      log.append(card);
      bottom();
      return;
    }
    const wait = say('Sending\u2026');
    try {
      const r = await fetch(C.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ _subject: 'New enquiry from your website chat', ...d, Page: location.href })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || String(j.success) === 'false') throw new Error('not sent');
      wait.textContent = 'Thanks, ' + d.Name + '. That\u2019s sent, and the team will get back to you.';
    } catch (e) {
      wait.textContent = 'Sorry, that didn\u2019t send.' + (reach ? ' Please ' + reach + '.' : '');
    }
    bottom();
  }

  function take(text) {
    const q = text.trim();
    if (!q) return;
    log.querySelectorAll('.opts').forEach(o => o.remove());
    say(q, 'me');
    if (!lead) return answer(q);
    if (/^(cancel|stop|never ?mind)$/i.test(q)) { lead = null; return say('No problem. Ask me anything else.'); }
    const key = steps[step][0];
    if (key === 'Contact' && !validContact(q)) return say('That doesn\u2019t look complete. Please give a full phone number or email address.');
    lead[key] = q;
    step += 1;
    if (step < steps.length) return say(steps[step][1]());
    finish();
  }

  form.addEventListener('submit', e => { e.preventDefault(); const t = input.value; input.value = ''; take(t); });
  const toggle = (on, focus = true) => {
    box.classList.toggle('on', on);
    open.style.display = on ? 'none' : '';
    open.setAttribute('aria-expanded', String(on));
    if (focus) (on ? input : open).focus({ preventScroll: true });
  };
  open.onclick = () => toggle(true);
  close.onclick = () => toggle(false);
  box.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  document.querySelectorAll('[data-open-chat]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); toggle(true); }));

  say(C.hello || 'Hi. Ask a question, or leave your details and the team will reply.');
  options((C.chips || []).slice(0, 4));
  if (C.openOnLoad) toggle(true, false);
})();
