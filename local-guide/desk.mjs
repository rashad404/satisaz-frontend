// In-memory simulation. Only bounded event names and fixture selections cross the boundary.
const events = new Set(['visit', 'opened', 'dismissed', 'search', 'available', 'taken', 'unknown', 'compare', 'signedIn', 'checkout', 'abandoned', 'purchased', 'support', 'resume', 'withdraw', 'interest', 'logout', 'renewal']);
const identities = new Set(['anonymous', 'new', 'existing', 'unknown']);
export function createDesk() {
  const leads = new Map(),
        tasks = new Map();

  const report = () => ({
    leads: [...leads.values()],
    tasks: [...tasks.values()]
  });

  function event({
    id,
    type,
    persona = 'anonymous',
    topic,
    channel,
    workspace,
    total, currency = 'AZN'
  }) {
    if (workspace !== 'sayt-az' || !identities.has(persona) || !events.has(type) || !/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid fixture event');
    let lead = leads.get(id);

    if (!lead) {
      if (leads.size >= 500) throw Error('Preview full');
      lead = {
        id,
        persona: 'anonymous',
        stage: 'visit',
        history: [],
        topic: 'domain',
        total: 0
      };
      leads.set(id, lead);
    }

    if (type === 'signedIn' && persona !== 'anonymous') lead.persona = persona;
    if (['domain', 'hosting', 'email', 'support', 'website', 'renewal'].includes(topic)) lead.topic = topic;

    const close = kind => {
      const t = tasks.get(id + kind);
      if (t && t.status !== 'done') t.status = 'cancelled';
    };

    function enqueue(kind, delay, via) {
      const key = id + kind;
      const old = tasks.get(key);
      if (old && !['cancelled', 'done'].includes(old.status)) return;
      tasks.set(key, {
        key,
        id,
        kind,
        channel: via,
        status: 'open',
        owner: 'Idrak',
        topic: lead.topic,
        due: Date.now() + delay
      });
    }

    if (type === 'support') {
      close('followup');
      lead.support = true;
      enqueue('help', 0, 'chat');
    }

    if (type === 'withdraw') {
      close('followup');
      lead.optOut = true;
    }

    if (type === 'abandoned' && lead.stage === 'checkout' && !lead.support && !lead.optOut && lead.persona !== 'anonymous' && ['call', 'whatsapp', 'email'].includes(channel)) {
      enqueue('followup', 3600000, channel);
    }

    if (type === 'renewal' && lead.persona === 'existing') enqueue('renewal', 0, 'review');

    if (type === 'purchased') {
      if (!Number.isFinite(total) || total <= 0 || lead.persona !== persona || persona === 'anonymous') throw Error('Invalid checkout');
      if (lead.stage === 'purchased') return {
        ok: true,
        duplicate: true
      };
      close('followup');
      lead.total = total;
      lead.currency = currency === 'USD' ? 'USD' : 'AZN';
    }

    if (lead.stage !== 'purchased' && ['signedIn', 'checkout', 'abandoned', 'purchased'].includes(type)) lead.stage = type;
    if (type === 'checkout') close('followup');
    if (type === 'logout') close('followup');
    if (lead.history.at(-1)?.type !== type) lead.history.push({
      type,
      at: Date.now()
    });
    lead.history = lead.history.slice(-80);
    return {
      ok: true
    };
  }

  function update({
    key,
    status,
    owner
  }) {
    const task = tasks.get(key);
    if (!task || !['open', 'working'].includes(task.status) || !['open', 'working', 'done'].includes(status) || !['Idrak', 'Backup'].includes(owner)) throw Error('Invalid task');
    Object.assign(task, {
      status,
      owner
    });
    if (task.kind === 'help' && status === 'done') leads.get(task.id).support = false;
    return {
      ok: true
    };
  }

  return {
    event,
    update,
    report
  };
}
