// Corvelle AI front desk: a chat assistant that answers treatment questions and takes consultation requests.
// Uses Claude through the artifact's `sample` capability when available; otherwise falls back to
// scripted answers from the same facts, so it works for every visitor.
{
const C = window.FD;
const FACTS = C.facts;
const SYSTEM = `You are the front desk assistant on ${C.name}'s website. Answer in 1 to 3 short, warm sentences, plain text, no lists or markdown.
Use only these facts; if something is not in them, say the team will confirm it. Never give medical advice, diagnose, or promise results; for medical questions suggest a consultation. Never invent prices.
When the visitor wants to book, ask for anything missing among: ${C.bookWhat || 'name, phone or email, treatment, preferred day'}. When you have all four, reply starting with "BOOKED|" then a one-line summary.
FACTS:
${FACTS}`;
const CANNED = C.canned.map(([r,a])=>[new RegExp(r,'i'),a]);
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

const css = `
.fd-btn{position:fixed;right:20px;bottom:84px;z-index:60;display:flex;align-items:center;gap:10px;padding:12px 18px;border-radius:999px;border:0;background:var(--p-accent);color:var(--p-accent-ink);font:500 15px/1 var(--font-text);box-shadow:0 10px 30px rgba(0,0,0,.18);cursor:pointer;min-height:48px}
.fd-btn i{width:9px;height:9px;border-radius:50%;background:#7ee2a8;box-shadow:0 0 0 3px rgba(126,226,168,.3)}
.fd{position:fixed;right:20px;bottom:140px;z-index:61;width:min(380px,calc(100vw - 24px));height:min(560px,calc(100vh - 170px));display:none;flex-direction:column;background:var(--p-bg);color:var(--p-ink);border-radius:20px;box-shadow:0 24px 60px rgba(0,0,0,.25);overflow:hidden;border:1px solid rgba(0,0,0,.06)}
.fd.is-open{display:flex}
.fd__head{display:flex;align-items:center;gap:12px;padding:16px 18px;background:var(--p-inv-bg);color:var(--p-inv-ink)}
.fd__head img{width:36px;height:36px;border-radius:50%;background:#fff;object-fit:contain}
.fd__head b{display:block;font:500 15px/1.2 var(--font-text)}.fd__head small{font-size:12px;color:var(--p-inv-muted)}
.fd__x{margin-left:auto;background:none;border:0;color:inherit;font-size:22px;cursor:pointer;min-width:44px;min-height:44px}
.fd__log{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}
.fd__m{max-width:85%;padding:10px 14px;border-radius:16px;font:400 14.5px/1.45 var(--font-text);white-space:pre-wrap}
.fd__m--bot{background:var(--p-surface);align-self:flex-start;border-bottom-left-radius:4px}
.fd__m--me{background:var(--p-accent);color:var(--p-accent-ink);align-self:flex-end;border-bottom-right-radius:4px}
.fd__m--ok{background:#e6f2ea;border:1px solid #b9d8c4}
.fd__chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 10px}
.fd__chips button{border:1px solid rgba(0,0,0,.15);background:transparent;color:inherit;border-radius:999px;padding:8px 12px;font:13px var(--font-text);cursor:pointer;min-height:36px}
.fd__form{display:flex;gap:8px;padding:12px;border-top:1px solid rgba(0,0,0,.08)}
.fd__form input{flex:1;min-width:0;padding:12px 14px;border-radius:12px;border:1px solid #767676;background:#fff;font:16px var(--font-text)}
.fd__form button{border:0;border-radius:12px;padding:0 16px;background:var(--p-accent);color:var(--p-accent-ink);font:500 14px var(--font-text);cursor:pointer;min-height:44px}
.fd__chips[hidden]{display:none}
.fd__send{flex-shrink:0;align-self:flex-start;background:var(--p-accent);color:var(--p-accent-ink);text-decoration:none;border-radius:999px;padding:10px 16px;font:500 14px var(--font-text)}
.fd-tease{border:0;text-align:left;visibility:hidden;position:fixed;right:20px;bottom:140px;z-index:60;max-width:260px;background:#fff;color:#1d1b1f;padding:12px 14px;border-radius:14px 14px 4px 14px;box-shadow:0 12px 30px rgba(0,0,0,.18);font:14px/1.4 var(--font-text);cursor:pointer;opacity:0;transform:translateY(6px);transition:.35s}
.fd-tease.on{visibility:visible;opacity:1;transform:none}
.fd-tease b{display:block;font-weight:600;margin-bottom:2px}
.fd__owner{flex-shrink:0;align-self:stretch;border:1px solid rgba(0,0,0,.12);border-radius:14px;background:#fff;color:#1d1b1f;font:13px/1.45 var(--font-text);overflow:hidden}
.fd__owner header{background:#1d1b1f;color:#f6f3ee;padding:8px 12px;font-size:12px;letter-spacing:.02em}
.fd__owner dl{margin:0;padding:10px 12px;display:grid;grid-template-columns:auto 1fr;gap:4px 10px}
.fd__owner dt{color:#6b6670}.fd__owner dd{margin:0;font-weight:500}
.fd__owner p{margin:0;padding:8px 12px 10px;border-top:1px solid rgba(0,0,0,.08);color:#4a4650}
.fd__quick{flex-shrink:0;display:flex;flex-wrap:wrap;gap:6px;align-self:flex-start}
.fd__quick button{border:1px solid rgba(0,0,0,.15);background:#fff;color:inherit;border-radius:999px;padding:7px 11px;font:13px var(--font-text);cursor:pointer;min-height:34px}
@media (max-width:639px){.fd-tease{bottom:140px}}
@media (max-width:639px){.fd-btn{bottom:84px}.fd{bottom:140px;height:min(520px,calc(100vh - 170px))}}
`;
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));

const btn = el('button', 'fd-btn'); btn.type = 'button'; btn.append(el('i'), document.createTextNode('Ask '+C.short+', 24/7'));
btn.setAttribute('aria-expanded', 'false');
const box = el('section', 'fd'); box.setAttribute('aria-label', C.short+' front desk chat');
const head = el('div', 'fd__head'); const lg = el('img'); lg.src = C.logo || ''; if (!C.logo) lg.style.display = 'none'; lg.alt = '';
const ht = el('div'); ht.append(el('b', '', C.short+' front desk'), el('small', '', 'Answers in seconds, any hour'));
const x = el('button', 'fd__x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat'); x.replaceChildren(Object.assign(el('span', '', '×'), { ariaHidden: 'true' }));
head.append(lg, ht, x);
const log = el('div', 'fd__log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
const chips = el('div', 'fd__chips');
const form = el('form', 'fd__form'); const inp = el('input'); inp.placeholder = C.placeholder || 'Ask about a treatment or book'; inp.setAttribute('aria-label', 'Your message');
const send = el('button', '', 'Send'); send.type = 'submit'; form.append(inp, send);
box.append(head, log, chips, form); document.body.append(btn, box);

const tease = el('button', 'fd-tease'); tease.type = 'button';
tease.append(el('b', '', C.short + ' front desk'), document.createTextNode(C.tease || 'Questions about a treatment, or want to book? I answer any hour, even after closing.'));
document.body.append(tease);
setTimeout(() => { if (!box.classList.contains('is-open')) tease.classList.add('on'); }, 2500);
tease.onclick = () => { tease.remove(); toggle(true); };
if (C.autoOpen !== false && window.innerWidth >= 900) setTimeout(() => { if (!box.classList.contains('is-open')) { tease.remove(); toggle(true, false); } }, 1800);
const history = [];
const say = (text, who) => { const m = el('div', 'fd__m fd__m--' + who, text); log.append(m); log.scrollTop = log.scrollHeight; return m; };
say(C.hello, 'bot');
C.chips.forEach(q => {
  const c = el('button', '', q); c.type = 'button'; c.onclick = () => ask(q); chips.append(c);
});

// Claude answers only when this view can run it fast; signed-out visitors get answers from the clinic's facts instead.
let sampleP = null, sampleDead = false;
const getSample = () => (sampleP ??= Promise.race([
  window.claude?.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null),
  new Promise(r => setTimeout(() => r(null), 2500))
]));
getSample(); // start warming now, so the first answer isn't slowed
const STOP = new Set('a an the and or of to for is are do does you your i me my what how much can with on in it this that be have has about any there'.split(' '));
const SENT = FACTS.split(/(?<=[.!?])\s+|\n+/).map(t => t.trim()).filter(t => t.length > 12);
const words = t => (t.toLowerCase().match(/[a-z0-9$]+/g) || []).filter(w => !STOP.has(w) && w.length > 2);
function fromFacts(q) {
  const qw = words(q); if (!qw.length) return null;
  let best = null, bestScore = 0;
  for (const t of SENT) { const tw = words(t); const sc = qw.filter(w => tw.some(x => x.startsWith(w.slice(0, 5)))).length; if (sc > bestScore) { best = t; bestScore = sc; } }
  return bestScore ? best + ' Want me to request a consultation so the team can tell you more?' : null;
}
let booking = null;
function scripted(q) {
  if (booking) {
    const steps = ['name', 'contact', 'treatment', 'day'];
    booking[steps.find(s => !booking[s])] = q;
    const next = steps.find(s => !booking[s]);
    if (!next) { const b = booking; booking = null; return `BOOKED|${b.name}, ${b.treatment}, ${b.day}. Reach: ${b.contact}`; }
    return { contact: 'Thanks! What phone number or email should we use?', treatment: C.askTreatment || 'Which treatment are you interested in? "Not sure" is fine too.', day: C.dayAsk }[next];
  }
  if (/book|appointment|consult|schedule/i.test(q)) { booking = {}; return "Happy to set that up. What's your name?"; }
  for (const [re, a] of CANNED) if (re.test(q)) return a;
  const f = fromFacts(q); if (f) return f;
  return "Good question. Our team will confirm that at your consultation. Want me to request one for you?";
}
function ownerCard(summary) {
  const now = new Date(); const t = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const card = el('div', 'fd__owner');
  card.append(el('header', '', 'What ' + C.short + "'s desk receives (owner view)"));
  const dl = el('dl'); const add = (k, v) => { dl.append(el('dt', '', k), el('dd', '', v)); };
  add('To', C.email || 'your front desk inbox'); add('Subject', 'New consultation request'); add('Details', summary); add('Received', t + ', from your website chat');
  card.append(dl, el('p', '', 'Every chat is saved, so a question asked at 10pm is a booking on your desk at 9am, not a lost visitor.'));
  log.append(card); requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; setTimeout(() => card.scrollIntoView({ block: 'end' }), 50); });
}
function quick(opts) {
  const w = el('div', 'fd__quick');
  opts.forEach(o => { const b = el('button', '', o); b.type = 'button'; b.onclick = () => { w.remove(); ask(o); }; w.append(b); });
  log.append(w); log.scrollTop = log.scrollHeight;
}
async function ask(q) {
  q = q.trim(); if (!q) return; log.querySelectorAll('.fd__quick').forEach(w => w.remove()); inp.value = ''; chips.hidden = true; say(q, 'me'); history.push({ role: 'user', content: q });
  const wait = say('…', 'bot'); let answer = null;
  const sample = sampleDead ? null : await getSample();
  if (sample) {
    try {
      const msgs = [{ role: 'user', content: SYSTEM + '\n\nConversation follows.' }, { role: 'assistant', content: 'Understood.' }, ...history];
      const r = await sample(msgs, { modelTier: 'default', cache: false, onText: ({ text }) => { if (!text.startsWith('BOOKED|')) wait.textContent = text; } });
      answer = r.text;
    } catch (e) { answer = null; sampleDead = true; }
  }
  if (!answer) answer = scripted(q);
  if (answer.startsWith('BOOKED|')) {
    wait.remove();
    const summary = answer.slice(7).trim();
    say(C.doneMsg || ("You're all set. The " + C.short + " team will confirm your time by the next business morning."), 'bot');
    if (C.mailto) {
      const a = el('a', 'fd__send', 'Send my request to ' + C.short);
      a.href = 'mailto:' + C.mailto + '?subject=' + encodeURIComponent('Founding spot request') + '&body=' + encodeURIComponent(summary);
      log.append(a); log.scrollTop = log.scrollHeight;
    } else ownerCard(summary);
    answer = 'Request taken.';
  } else {
    wait.textContent = answer;
    if (/day|when|time works|prefer/i.test(answer) && /\?/.test(answer)) quick(C.dayChips || ['This week', 'Next week', 'Evenings or Saturday']);
    else if (/name\?|your name/i.test(answer)) {}
    else if (!booking && history.length < 3 && /consult|book/i.test(answer)) quick(['Yes, book a consultation']);
  }
  history.push({ role: 'assistant', content: answer });
}
form.addEventListener('submit', e => { e.preventDefault(); ask(inp.value); });
const toggle = (open, moveFocus = true) => { box.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); if (moveFocus) (open ? inp : btn).focus(); };
box.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
btn.onclick = () => toggle(!box.classList.contains('is-open')); x.onclick = () => toggle(false);
document.querySelectorAll('[data-open-fd]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); tease.remove(); toggle(true); }));
}
