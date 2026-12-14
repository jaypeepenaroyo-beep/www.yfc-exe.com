const $ = s => document.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
fetch('/api/content').then(r => r.json()).then(c => {
  const chart = $('#chart');
  [['premier'], ['vice'], ['cabinet', 'other']].forEach(tiers => {
    const list = c.officials.filter(o => tiers.includes(o.tier)); if (!list.length) return;
    const row = el('div', 'tier');
    list.forEach(o => {
      const n = el('div', 'node ' + o.tier);
      n.append(el('small', null, o.role), o.name ? el('b', null, o.name) : el('b', 'vacant', 'Vacant'));
      if (o.dept) n.append(el('span', null, o.dept));
      row.append(n);
    });
    chart.append(row);
  });
  const news = [...c.announcements].sort((a, b) => b.date.localeCompare(a.date));
  if (news.length) {
    $('#news').hidden = false;
    news.forEach(a => {
      const art = el('article'), t = el('time', null, a.date ? new Date(a.date + 'T00:00').toLocaleDateString('en-PH', { dateStyle: 'long' }) : '');
      t.dateTime = a.date; art.append(t, el('h3', null, a.title), el('p', null, a.body)); $('#newsList').append(art);
    });
  }
  c.provisions.forEach(p => {
    const d = el('details'); d.append(el('summary', null, p.title), el('div', null, p.text)); $('#prov').append(d);
  });
}).catch(() => { $('#prov').textContent = 'Content could not be loaded. Please refresh the page.'; });
