const $ = key => document.querySelector(key);
// Follow the host this desk was opened on (127.0.0.1 unless the stack is shared).
const saytLink = $('a[href="http://127.0.0.1:3001/"]');
if (saytLink) saytLink.href = 'http://' + location.hostname + ':3001/';

const pretty = {
  help: 'Human handoff',
  renewal: 'Renewal review',
  followup: 'Sales follow-up',
  signedIn: 'Demo login',
  purchased: 'Demo purchase',
  abandoned: 'Left checkout',
  opened: 'Guide opened',
  interest: 'Topic selected',
  dismissed: 'Dismissed'
};

const label = k => pretty[k] || k[0].toUpperCase() + k.slice(1);

const time = stamp => new Date(stamp).toLocaleString('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit'
});

function node(tag, value, css) {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  if (css) el.className = css;
  return el;
}

let snapshot = '',
    data,
    updating = false;

function paint() {
  const {
    leads,
    tasks
  } = data;

  const index = id => 'Visit ' + String(leads.findIndex(l => l.id === id) + 1).padStart(2, '0');

  const reached = type => leads.filter(l => l.history.some(e => e.type === type)).length;

  const metrics = {
    Visits: leads.length,
    Engaged: reached('opened'),
    Checkouts: reached('checkout'),
    Orders: reached('purchased'),
    'Demo value': ['AZN','USD'].map(currency => {
      const sum = leads.reduce((n,l) => n + (l.currency === currency ? l.total : 0),0);
      return sum || currency === 'AZN' ? sum + ' ' + currency : '';
    }).filter(Boolean).join(' + '),
    Conversion: (leads.length ? 100 * reached('purchased') / leads.length : 0).toFixed(1) + '%'
  };
  $('#metrics').replaceChildren(...Object.entries(metrics).map(([title, value]) => {
    const el = node('div', title, 'metric');
    el.append(node('strong', value));
    return el;
  }));
  const filter = $('select').value;
  const queue = tasks.filter(t => filter === 'active' ? ['open', 'working'].includes(t.status) : filter === 'all' || t.kind === filter).sort((a, b) => Number(b.kind === 'help') - Number(a.kind === 'help') || a.due - b.due);
  $('#tasks').replaceChildren(...queue.map(task => {
    const el = node('article', null, 'task');
    el.dataset.kind = task.kind;
    const info = node('div', null, 'info');
    info.append(node('strong', label(task.kind) + ' · ' + label(task.topic)), node('time', [index(task.id), task.channel, task.owner, time(task.due), label(task.status)].join(' · ')));
    el.append(info);

    if (['open', 'working'].includes(task.status)) {
      const ops = node('div');

      function button(text, status, owner = task.owner) {
        const action = node('button', text);
        action.dataset.status = status;

        action.onclick = () => update({
          key: task.key,
          status,
          owner
        });

        ops.append(action);
      }

      const backup = task.owner === 'Idrak' ? 'Backup' : 'Idrak';
      button('Assign ' + backup, task.status, backup);
      if (task.status === 'open') button('Start', 'working');
      button('Complete', 'done');
      el.append(ops);
    }

    return el;
  }));
  if (!queue.length) $('#tasks').append(node('div', 'No tasks in this view. Request a person or opt in to a demo checkout reminder on Sayt.az.', 'empty'));
  const expanded = new Set([...document.querySelectorAll('details[open]')].map(e => e.dataset.id));
  $('#journeys').replaceChildren(...leads.slice().reverse().map(l => {
    const el = node('details');
    el.dataset.id = l.id;
    el.open = expanded.has(l.id);
    const summary = node('summary');
    summary.append(node('b', index(l.id) + ' · ' + label(l.persona)), node('span', label(l.topic)), node('span', label(l.stage)), node('time', time(l.history.at(-1).at)));
    const list = node('ol');

    for (const e of l.history) {
      const li = node('li', label(e.type));
      li.append(node('time', time(e.at)));
      list.append(li);
    }

    el.append(summary, list);
    return el;
  }));
}

async function refresh() {
  try {
    const res = await fetch('/guide/desk', {
      cache: 'no-store'
    });
    if (!res.ok) throw Error();
    const next = await res.text();

    if (next !== snapshot) {
      data = JSON.parse(next);
      snapshot = next;
      paint();
    }

    $('#error').textContent = '';
  } catch {
    $('#error').textContent = 'Cannot reach the local preview. These totals may be stale.';
  }
}

async function update(command) {
  if (updating) return;
  updating = true;

  try {
    const res = await fetch('/guide/task', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(command)
    });
    if (!res.ok) throw Error();
    await refresh();
  } catch {
    $('#error').textContent = 'Task changed or unavailable. Refresh and check again.';
  } finally {
    updating = false;
  }
}

$('select').onchange = () => data && paint();

$('#refresh').onclick = refresh;
refresh();
setInterval(() => {
  if (!document.hidden && !updating) refresh();
}, 2500);
