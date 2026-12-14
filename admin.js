const $ = s => document.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const api = (u, m = 'GET', b) => fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })
  .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Request failed.'); return j; });
const uid = () => Math.random().toString(36).slice(2, 10);
const TIERS = { premier: 'Premier', vice: 'Vice Premier', cabinet: 'Cabinet secretary', other: 'Other' };
const S = {
  officials: { label: 'Officials', blank: () => ({ id: uid(), tier: 'cabinet', role: '', name: '', dept: '' }), f: [['tier', 'Level', 'select'], ['role', 'Position'], ['name', 'Name'], ['dept', 'Department or note']] },
  announcements: { label: 'Announcements', blank: () => ({ id: uid(), date: new Date().toISOString().slice(0, 10), title: '', body: '' }), f: [['date', 'Date', 'date'], ['title', 'Title'], ['body', 'Message', 'area']] },
  provisions: { label: 'Provisions', blank: () => ({ id: uid(), title: '', text: '' }), f: [['title', 'Heading'], ['text', 'Text', 'area']] }
};
let C, tab = 'officials';
const msg = (t, bad) => { const m = $('#msg'); m.textContent = t; m.className = bad ? 'msg err' : 'msg'; };
const show = on => { $('#login').hidden = on; $('#app').hidden = !on; $('#who').hidden = !on; };

async function boot() {
  try { const m = await api('/api/me'); $('#who').textContent = 'Signed in as ' + m.user; C = await api('/api/content'); show(true); render(); }
  catch { show(false); }
}
$('#login').onsubmit = async e => {
  e.preventDefault(); const f = new FormData(e.target);
  try { await api('/api/login', 'POST', { username: f.get('username'), password: f.get('password') }); e.target.reset(); $('#loginErr').textContent = ''; boot(); }
  catch (x) { $('#loginErr').textContent = x.message; }
};
$('#out').onclick = async () => { await api('/api/logout', 'POST'); show(false); };
$('#save').onclick = async () => { try { C = await api('/api/content', 'PUT', C); msg('Saved. The public page is updated.'); } catch (x) { msg(x.message, true); } };

function render() {
  msg('');
  const nav = $('#tabs'); nav.replaceChildren();
  [...Object.keys(S), 'account'].forEach(k => {
    const b = el('button', k === tab ? 'tab on' : 'tab', k === 'account' ? 'Account' : S[k].label);
    b.onclick = () => { tab = k; render(); }; nav.append(b);
  });
  const p = $('#panel'); p.replaceChildren();
  $('#bar').firstElementChild.hidden = tab === 'account';
  if (tab === 'account') return account(p);
  const sc = S[tab], list = C[tab];
  list.forEach((it, i) => {
    const card = el('div', 'card');
    sc.f.forEach(([k, l, t]) => {
      const lab = el('label', null, l); let inp;
      if (t === 'select') { inp = el('select'); Object.entries(TIERS).forEach(([v, n]) => { const o = el('option', null, n); o.value = v; inp.append(o); }); }
      else if (t === 'area') { inp = el('textarea'); inp.rows = 6; }
      else { inp = el('input'); inp.type = t || 'text'; }
      inp.value = it[k]; inp.oninput = () => { it[k] = inp.value; }; lab.append(inp); card.append(lab);
    });
    const row = el('div', 'row');
    [['Move up', -1], ['Move down', 1]].forEach(([n, d]) => {
      const b = el('button', 'ghost', n); b.type = 'button';
      b.onclick = () => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; render(); };
      row.append(b);
    });
    const del = el('button', 'danger', 'Delete'); del.type = 'button';
    del.onclick = () => { if (confirm('Delete this entry? It is removed from the public page after you save.')) { list.splice(i, 1); render(); } };
    row.append(del); card.append(row); p.append(card);
  });
  if (!list.length) p.append(el('p', null, 'Nothing here yet. Add the first entry.'));
  const add = el('button', 'ghost', 'Add ' + sc.label.toLowerCase().replace(/s$/, '')); add.onclick = () => { list.push(sc.blank()); render(); };
  p.append(add);
}
function account(p) {
  const f = el('form', 'panel'); f.style.margin = '0';
  f.append(el('h2', null, 'Change password'));
  [['currentPassword', 'Current password', 'current-password'], ['newPassword', 'New password (10+ characters)', 'new-password'], ['confirm', 'Confirm new password', 'new-password']].forEach(([n, l, a]) => {
    const lab = el('label', null, l), i = el('input'); i.type = 'password'; i.name = n; i.autocomplete = a; i.required = true; lab.append(i); f.append(lab);
  });
  f.append(el('button', null, 'Update password'));
  f.onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f));
    if (d.newPassword !== d.confirm) return msg('The new passwords do not match.', true);
    try { await api('/api/password', 'POST', d); f.reset(); msg('Password updated. Other sessions were signed out.'); } catch (x) { msg(x.message, true); }
  };
  p.append(f);
}
boot();
