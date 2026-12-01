/* SKILL BRIDGE – single-page app (hash routing) + Supabase backend */
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById('app');
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEPTS = ['Computer Science Engineering','Information Technology','AI & Data Science','Electronics & Communication','Electrical Engineering','Mechanical Engineering','Civil Engineering','Other'];
const CATS = ['C Programming','Java','Python','Web Development','UI/UX Design','Data Structures','Machine Learning','Video Editing','Public Speaking','Electronics'];
const ICONS = {
  home:'<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 8M22 21c0-3-2-5-4-5.6"/>',
  chat:'<path d="M21 12a8 8 0 01-11.6 7.1L3 21l1.9-6A8 8 0 1121 12z"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  out:'<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>', bridge:'<path d="M3 17h18M5 17V9M19 17V9M5 9c3 5 11 5 14 0"/>',
  book:'<path d="M4 4h7a3 3 0 013 3v14a2 2 0 00-2-2H4zM20 4h-7a3 3 0 00-3 3"/>', back:'<path d="M15 18l-6-6 6-6"/>'
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const loader = '<div class="spinner" aria-label="Loading"></div>';
const initials = n => (n || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const fmt = t => new Date(t).toLocaleString([], {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const errBox = (m, retry) => `<div class="alert err">${esc(m)} ${retry ? `<a href="#" data-retry>Try again</a>` : ''}</div>`;
const empty = (icon, title, text, cta = '') => `<div class="card empty">${ico(icon)}<h3>${title}</h3><p>${text}</p>${cta}</div>`;
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

let me = null, profile = null, cleanup = null, pendingQ = '', chatTarget = null, rid = 0;

/* ---------- Skill chip editor (signup + profile) ---------- */
function skillEditor(sel, initial = []) {
  const box = $(sel); const skills = [...initial];
  box.innerHTML = `<div class="chips" data-chips></div><input class="input" style="margin-top:10px" placeholder="Type a skill and press Enter" maxlength="40" aria-label="Add a skill"><div class="suggest">${CATS.map(s => `<button type="button" class="chip ghost" data-add="${esc(s)}">+ ${esc(s)}</button>`).join('')}</div>`;
  const chips = $('[data-chips]', box), inp = $('input', box);
  const draw = () => { chips.innerHTML = skills.map((s, i) => `<span class="chip">${esc(s)}<button type="button" data-rm="${i}" aria-label="Remove ${esc(s)}">×</button></span>`).join('') || '<span class="muted">No skills added yet</span>'; };
  const add = v => { v = v.trim().replace(/\s+/g, ' '); if (v && skills.length < 20 && !skills.some(x => x.toLowerCase() === v.toLowerCase())) { skills.push(v); draw(); } };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(inp.value); inp.value = ''; } });
  box.addEventListener('click', e => {
    const r = e.target.closest('[data-rm]'); if (r) { skills.splice(+r.dataset.rm, 1); draw(); }
    const a = e.target.closest('[data-add]'); if (a) add(a.dataset.add);
  });
  draw();
  return () => { add(inp.value); inp.value = ''; return skills; };
}

/* ---------- Layout helpers ---------- */
function publicNav() {
  return `<header class="nav"><div class="wrap"><a class="logo" href="#/"><b>${ico('bridge')}</b>SKILL BRIDGE</a>
  <div class="links"><a href="#/login">Log in</a><a class="btn sm" href="#/signup" style="color:#fff">Sign up</a></div></div></header>`;
}
async function shell(html, active) {
  const [{count}] = [await db.from('connections').select('id', {count: 'exact', head: true}).eq('receiver_id', me.id).eq('status', 'pending')];
  const L = [['dashboard','Dashboard','home'],['discover','Discover','search'],['connections','Connections','users'],['messages','Messages','chat'],['profile','Profile','user']];
  app.innerHTML = `<header class="nav"><div class="wrap"><a class="logo" href="#/dashboard"><b>${ico('bridge')}</b>SKILL BRIDGE</a>
  <nav class="links" aria-label="Main">${L.map(([r, t, i]) => `<a href="#/${r}" class="${r === active ? 'on' : ''}">${ico(i)}${t}${r === 'connections' && count ? `<span class="badge">${count}</span>` : ''}</a>`).join('')}
  <a href="#" id="logout">${ico('out')}Log out</a></nav></div></header><main class="page"><div class="wrap">${html}</div></main>`;
  $('#logout').onclick = async e => { e.preventDefault(); await db.auth.signOut(); me = profile = null; location.hash = '#/'; };
}
const setBusy = (btn, busy, txt) => { btn.disabled = busy; btn.textContent = busy ? 'Please wait…' : txt; };

/* ---------- Landing ---------- */
function landing() {
  app.innerHTML = publicNav() + `
  <section class="hero"><div class="wrap"><h1>Learn Together. Grow Together.</h1>
  <p>SKILL BRIDGE helps college students find classmates who know what they want to learn, connect with them, and exchange knowledge.</p>
  <div class="chips"><a class="btn teal" href="#/signup">Sign up free</a><a class="btn ghost" href="#/login">Log in</a></div></div></section>
  <section class="sec"><div class="wrap"><h2>Everything you need to learn from your peers</h2><div class="grid">
  ${[['search','Skill Discovery','Search for C, Java, Python, design and more, and see which classmates can help.'],['users','Student Connections','Send a request, and chat once the other student accepts.'],['book','Knowledge Exchange','Teach what you know, learn what you don\'t, and grow as a community.']].map(f => `<div class="card feat"><div class="ic">${ico(f[0])}</div><h3>${f[1]}</h3><p class="muted">${f[2]}</p></div>`).join('')}</div></div></section>
  <section class="sec" style="padding-top:0"><div class="wrap"><h2>How it works</h2><div class="steps">
  ${[['Create your profile','Add your department, year and the skills you can offer.'],['Find a skill','Search for any skill and browse real student profiles.'],['Connect','Send a request. The student can accept or reject it.'],['Start learning','Chat one-to-one with your accepted connections.']].map(s => `<div class="card"><h3>${s[0]}</h3><p class="muted">${s[1]}</p></div>`).join('')}</div></div></section>
  <footer><div class="wrap">SKILL BRIDGE – Learn Together. Grow Together.<br>A college community project built with Supabase.</div></footer>`;
}

/* ---------- Auth ---------- */
function signup() {
  app.innerHTML = publicNav() + `<div class="auth"><div class="card"><h1>Create your account</h1><p class="muted">Join your classmates on SKILL BRIDGE.</p>
  <form id="f" novalidate><label for="n">Full name</label><input id="n" class="input" autocomplete="name" required>
  <label for="e">College email</label><input id="e" type="email" class="input" autocomplete="email" required>
  <label for="p">Password (min. 8 characters)</label><input id="p" type="password" class="input" autocomplete="new-password" required>
  <div class="row"><div><label for="d">Department</label><select id="d"><option value="">Select…</option>${DEPTS.map(d => `<option>${d}</option>`).join('')}</select></div>
  <div><label for="y">Year of study</label><select id="y"><option value="">Select…</option>${[1,2,3,4].map(y => `<option value="${y}">Year ${y}</option>`).join('')}</select></div></div>
  <label>Skills you can offer</label><div id="sk"></div><div id="msg"></div>
  <button class="btn" style="width:100%;margin-top:20px" id="go">Create account</button></form>
  <p class="muted" style="margin-top:16px;text-align:center">Already have an account? <a href="#/login">Log in</a></p></div></div>`;
  const getSkills = skillEditor('#sk');
  $('#f').onsubmit = async e => {
    e.preventDefault(); const msg = $('#msg'), btn = $('#go');
    const v = {name: $('#n').value.trim(), email: $('#e').value.trim(), pw: $('#p').value, dept: $('#d').value, year: $('#y').value, skills: getSkills()};
    const bad = !v.name || v.name.length < 2 ? 'Enter your full name.' : !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter a valid email address.' : v.pw.length < 8 ? 'Password must be at least 8 characters.' : !v.dept ? 'Select your department.' : !v.year ? 'Select your year of study.' : !v.skills.length ? 'Add at least one skill.' : '';
    if (bad) return msg.innerHTML = errBox(bad);
    setBusy(btn, true);
    const {data, error} = await db.auth.signUp({email: v.email, password: v.pw, options: {data: {full_name: v.name, department: v.dept, year_of_study: +v.year, skills: v.skills}}});
    if (error) { setBusy(btn, false, 'Create account'); return msg.innerHTML = errBox(error.message); }
    if (data.user && data.user.identities && !data.user.identities.length) { setBusy(btn, false, 'Create account'); return msg.innerHTML = errBox('This email is already registered. Please log in.'); }
    if (data.session) { toast('Account created. Welcome!'); location.hash = '#/dashboard'; }
    else { $('#f').innerHTML = `<div class="alert ok">Account created. Check your email and click the confirmation link, then <a href="#/login">log in</a>.</div>`; }
  };
}
function login() {
  app.innerHTML = publicNav() + `<div class="auth"><div class="card"><h1>Welcome back</h1><p class="muted">Log in to continue.</p>
  <form id="f" novalidate><label for="e">Email</label><input id="e" type="email" class="input" autocomplete="email" required>
  <label for="p">Password</label><input id="p" type="password" class="input" autocomplete="current-password" required><div id="msg"></div>
  <button class="btn" style="width:100%;margin-top:20px" id="go">Log in</button></form>
  <p class="muted" style="margin-top:16px;text-align:center">New here? <a href="#/signup">Create an account</a></p></div></div>`;
  $('#f').onsubmit = async e => {
    e.preventDefault(); const btn = $('#go'), msg = $('#msg');
    if (!$('#e').value.trim() || !$('#p').value) return msg.innerHTML = errBox('Enter your email and password.');
    setBusy(btn, true);
    const {error} = await db.auth.signInWithPassword({email: $('#e').value.trim(), password: $('#p').value});
    if (error) { setBusy(btn, false, 'Log in'); return msg.innerHTML = errBox(/confirm/i.test(error.message) ? 'Please confirm your email first, then log in.' : 'Incorrect email or password.'); }
    location.hash = '#/dashboard';
  };
}

/* ---------- Dashboard ---------- */
async function dashboard() {
  await shell(`<div class="card"><h1>Welcome, ${esc(profile.full_name.split(' ')[0])}!</h1><p class="muted">What would you like to learn today?</p>
  <form id="sf" class="actions" style="margin-top:14px"><input id="q" class="input" style="flex:1;min-width:200px" placeholder="Search a skill, e.g. Python" aria-label="Search skills"><button class="btn">${ico('search')}Search</button></form></div>
  <div class="grid"><div class="card"><div class="person"><div class="avatar">${esc(initials(profile.full_name))}</div><div><h3>${esc(profile.full_name)}</h3><p class="muted">${esc(profile.department)} · Year ${esc(profile.year_of_study ?? '–')}</p></div></div>
  <h3 style="margin-top:18px">Skills you offer</h3><div class="chips" style="margin-top:10px">${profile.skills.map(s => `<span class="chip">${esc(s)}</span>`).join('') || '<span class="muted">No skills yet.</span>'}</div>
  <div class="actions"><a class="btn ghost sm" href="#/profile">Edit profile</a></div></div>
  <div class="card"><h3>Recommended skill categories</h3><p class="muted">Tap a skill to find students.</p><div class="chips" style="margin-top:14px">${CATS.map(c => `<a class="chip" href="#/discover" data-cat="${esc(c)}">${esc(c)}</a>`).join('')}</div></div></div>`, 'dashboard');
  $('#sf').onsubmit = e => { e.preventDefault(); pendingQ = $('#q').value.trim(); location.hash = '#/discover'; };
  document.querySelectorAll('[data-cat]').forEach(a => a.onclick = () => pendingQ = a.dataset.cat);
}

/* ---------- Discover ---------- */
async function discover() {
  await shell(`<div><h1>Discover students</h1><p class="muted">Search by skill, name or department.</p></div>
  <input id="q" class="input" placeholder="Try Python, Java, UI/UX Design…" value="${esc(pendingQ)}" aria-label="Search students">
  <div class="chips">${CATS.map(c => `<button class="chip ghost" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div><div id="res">${loader}</div>`, 'discover');
  const q = $('#q'), res = $('#res'); let t, seq = 0;
  const run = async () => {
    const my = ++seq; res.innerHTML = loader; const term = q.value.trim();
    const [r, c] = await Promise.all([db.rpc('search_students', {search_term: term}), db.from('connections').select('*')]);
    if (my !== seq) return;
    if (r.error || c.error) { res.innerHTML = errBox((r.error || c.error).message, true); return; }
    if (!r.data.length) { res.innerHTML = empty('search', term ? `No students found for “${esc(term)}”` : 'No other students yet', term ? 'Try another skill, or check the spelling.' : 'Invite your classmates to sign up. They will appear here.'); return; }
    const rel = {}; c.data.forEach(x => rel[x.requester_id === me.id ? x.receiver_id : x.requester_id] = x);
    res.innerHTML = `<div class="grid">${r.data.map(p => {
      const x = rel[p.id]; let act = `<button class="btn sm" data-c="${p.id}">Connect</button>`;
      if (x) act = x.status === 'accepted' ? `<span class="status s-accepted">Connected</span><a class="btn ghost sm" href="#/messages" data-chat="${x.id}">Message</a>`
        : x.status === 'pending' ? (x.requester_id === me.id ? '<span class="status s-pending">Pending</span>' : '<a class="btn teal sm" href="#/connections">Respond to request</a>')
        : '<span class="status s-rejected">Rejected</span>';
      return `<div class="card"><div class="person"><div class="avatar">${esc(initials(p.full_name))}</div><div><h3>${esc(p.full_name)}</h3><p class="muted">${esc(p.department)} · Year ${esc(p.year_of_study ?? '–')}</p></div></div>
      <div class="chips" style="margin-top:14px">${p.skills.map(s => `<span class="chip">${esc(s)}</span>`).join('') || '<span class="muted">No skills listed</span>'}</div><div class="actions">${act}</div></div>`;
    }).join('')}</div>`;
  };
  q.oninput = () => { pendingQ = q.value; clearTimeout(t); t = setTimeout(run, 300); };
  app.onclick = async e => {
    const cat = e.target.closest('[data-cat]'); if (cat) { q.value = pendingQ = cat.dataset.cat; return run(); }
    if (e.target.closest('[data-retry]')) { e.preventDefault(); return run(); }
    const ch = e.target.closest('[data-chat]'); if (ch) chatTarget = ch.dataset.chat;
    const b = e.target.closest('[data-c]'); if (!b) return;
    if (b.dataset.c === me.id) return toast('You cannot connect with yourself.');
    b.disabled = true;
    const {error} = await db.from('connections').insert({requester_id: me.id, receiver_id: b.dataset.c});
    toast(error ? (error.code === '23505' ? 'A request already exists with this student.' : 'Could not send request: ' + error.message) : 'Connection request sent.'); run();
  };
  run();
}

/* ---------- Connections ---------- */
async function loadConns() {
  const {data, error} = await db.from('connections').select('*').order('created_at', {ascending: false});
  if (error) throw error;
  const ids = [...new Set(data.map(c => c.requester_id === me.id ? c.receiver_id : c.requester_id))];
  const names = {};
  if (ids.length) { const p = await db.from('profiles').select('*').in('id', ids); if (p.error) throw p.error; p.data.forEach(x => names[x.id] = x); }
  return data.map(c => ({...c, other: names[c.requester_id === me.id ? c.receiver_id : c.requester_id] || {full_name: 'Student', skills: []}}));
}
async function connections() {
  await shell(`<div><h1>Connections</h1><p class="muted">Manage your requests and classmates.</p></div><div id="res">${loader}</div>`, 'connections');
  const res = $('#res');
  const draw = async () => {
    let list; try { list = await loadConns(); } catch (e) { res.innerHTML = errBox(e.message, true); return; }
    const inc = list.filter(c => c.receiver_id === me.id && c.status === 'pending'), acc = list.filter(c => c.status === 'accepted'), sent = list.filter(c => c.requester_id === me.id && c.status !== 'accepted');
    const card = (c, acts, st) => `<div class="card"><div class="person"><div class="avatar">${esc(initials(c.other.full_name))}</div><div style="flex:1"><h3>${esc(c.other.full_name)}</h3><p class="muted">${esc(c.other.department || '')}${c.other.year_of_study ? ' · Year ' + c.other.year_of_study : ''}</p></div>${st ? `<span class="status s-${c.status}">${c.status[0].toUpperCase() + c.status.slice(1)}</span>` : ''}</div>
      <div class="chips" style="margin-top:12px">${(c.other.skills || []).map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div><div class="actions">${acts}</div></div>`;
    const sec = (t, a, ph) => `<h2 style="font-size:1.15rem;margin-top:10px">${t} (${a.length})</h2>${a.length ? `<div class="grid">${a.map(ph).join('')}</div>` : '<p class="muted">Nothing here yet.</p>'}`;
    if (!list.length) { res.innerHTML = empty('users', 'No connections yet', 'Find classmates with the skills you need and send a request.', '<div class="actions" style="justify-content:center"><a class="btn" href="#/discover">Discover students</a></div>'); return; }
    res.innerHTML = sec('Requests received', inc, c => card(c, `<button class="btn teal sm" data-a="accepted" data-id="${c.id}">Accept</button><button class="btn danger sm" data-a="rejected" data-id="${c.id}">Reject</button>`, false))
      + sec('My connections', acc, c => card(c, `<a class="btn sm" href="#/messages" data-chat="${c.id}">${ico('chat')}Message</a><button class="btn danger sm" data-del="${c.id}">Remove</button>`, true))
      + sec('Requests sent', sent, c => card(c, `<button class="btn ghost sm" data-del="${c.id}">${c.status === 'pending' ? 'Cancel request' : 'Remove'}</button>`, true));
  };
  app.onclick = async e => {
    if (e.target.closest('[data-retry]')) { e.preventDefault(); return draw(); }
    const ch = e.target.closest('[data-chat]'); if (ch) chatTarget = ch.dataset.chat;
    const a = e.target.closest('[data-a]'), d = e.target.closest('[data-del]');
    if (a) { a.disabled = true; const {error} = await db.from('connections').update({status: a.dataset.a}).eq('id', a.dataset.id); toast(error ? error.message : a.dataset.a === 'accepted' ? 'Request accepted. You can now chat.' : 'Request rejected.'); draw(); }
    if (d) { if (!confirm('Are you sure?')) return; const {error} = await db.from('connections').delete().eq('id', d.dataset.del); toast(error ? error.message : 'Removed.'); draw(); }
  };
  draw();
}

/* ---------- Messages ---------- */
async function messages() {
  await shell(`<div><h1>Messages</h1><p class="muted">Chat with your accepted connections.</p></div><div id="res">${loader}</div>`, 'messages');
  let list; try { list = (await loadConns()).filter(c => c.status === 'accepted'); } catch (e) { $('#res').innerHTML = errBox(e.message); return; }
  if (!list.length) { $('#res').innerHTML = empty('chat', 'No conversations yet', 'You can message a student once they accept your connection request.', '<div class="actions" style="justify-content:center"><a class="btn" href="#/discover">Discover students</a></div>'); return; }
  $('#res').innerHTML = `<div class="chat" id="chat"><div class="card" id="clist">${list.map(c => `<div class="convo" data-o="${c.id}" tabindex="0"><div class="avatar">${esc(initials(c.other.full_name))}</div><div><b>${esc(c.other.full_name)}</b><div class="muted">${esc(c.other.department || '')}</div></div></div>`).join('')}</div>
  <div class="card" id="cview"></div></div>`;
  let active = null, lastId = null, poll = null, chan = null;
  const stop = () => { clearInterval(poll); if (chan) db.removeChannel(chan); poll = chan = null; };
  cleanup = stop;
  const fetchMsgs = async () => {
    if (!active) return;
    const {data, error} = await db.from('messages').select('*').eq('connection_id', active.id).order('created_at');
    const box = $('#msgs'); if (!box) return;
    if (error) { box.innerHTML = errBox(error.message); return; }
    const last = data.length ? data[data.length - 1].id : 'none'; if (last === lastId) return; lastId = last;
    box.innerHTML = data.length ? data.map(m => `<div class="msg ${m.sender_id === me.id ? 'mine' : ''}"><div class="who">${esc(m.sender_id === me.id ? 'You' : active.other.full_name)}</div><p>${esc(m.content)}</p><time>${fmt(m.created_at)}</time></div>`).join('') : '<p class="muted" style="text-align:center;margin:auto">No messages yet. Say hello!</p>';
    box.scrollTop = box.scrollHeight;
  };
  const open = c => {
    stop(); active = c; lastId = null; $('#chat').classList.add('open');
    document.querySelectorAll('.convo').forEach(x => x.classList.toggle('on', x.dataset.o === c.id));
    $('#cview').innerHTML = `<div class="chat-head"><button class="btn ghost sm back" id="bk" aria-label="Back to chats">${ico('back')}</button><div class="avatar">${esc(initials(c.other.full_name))}</div><h3>${esc(c.other.full_name)}</h3></div><div class="msgs" id="msgs">${loader}</div>
    <form class="send" id="sf"><input class="input" id="mt" maxlength="2000" placeholder="Type a message…" autocomplete="off" aria-label="Message"><button class="btn">Send</button></form>`;
    $('#bk').onclick = () => $('#chat').classList.remove('open');
    $('#sf').onsubmit = async e => {
      e.preventDefault(); const inp = $('#mt'), text = inp.value.trim(); if (!text) return; inp.value = '';
      const {error} = await db.from('messages').insert({connection_id: c.id, sender_id: me.id, content: text});
      if (error) { toast('Message not sent: ' + error.message); inp.value = text; } else fetchMsgs();
    };
    fetchMsgs(); poll = setInterval(fetchMsgs, 4000); // polling keeps chat reliable even if realtime is off
    chan = db.channel('chat-' + c.id).on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'messages', filter: 'connection_id=eq.' + c.id}, fetchMsgs).subscribe();
  };
  $('#clist').onclick = e => { const x = e.target.closest('[data-o]'); if (x) open(list.find(c => c.id === x.dataset.o)); };
  const pre = list.find(c => c.id === chatTarget); chatTarget = null;
  if (pre) open(pre); else $('#cview').innerHTML = '<div class="empty" style="margin:auto">' + ico('chat') + '<p>Select a conversation to start chatting.</p></div>';
}

/* ---------- Profile ---------- */
async function profilePage() {
  const {data: cs} = await db.from('connections').select('status');
  const n = s => (cs || []).filter(c => c.status === s).length;
  await shell(`<div class="card"><div class="person"><div class="avatar">${esc(initials(profile.full_name))}</div><div><h1 style="font-size:1.4rem">My profile</h1><p class="muted">${esc(me.email)}</p></div></div>
  <div class="chips" style="margin-top:14px"><span class="status s-accepted">${n('accepted')} connected</span><span class="status s-pending">${n('pending')} pending</span></div></div>
  <div class="card"><form id="f" novalidate><label for="n">Full name</label><input id="n" class="input" value="${esc(profile.full_name)}">
  <div class="row"><div><label for="d">Department</label><select id="d">${DEPTS.map(d => `<option ${d === profile.department ? 'selected' : ''}>${d}</option>`).join('')}${DEPTS.includes(profile.department) ? '' : `<option selected>${esc(profile.department)}</option>`}</select></div>
  <div><label for="y">Year of study</label><select id="y">${[1,2,3,4].map(y => `<option value="${y}" ${y === profile.year_of_study ? 'selected' : ''}>Year ${y}</option>`).join('')}</select></div></div>
  <label for="b">About me (optional)</label><textarea id="b" rows="3" maxlength="500">${esc(profile.bio)}</textarea>
  <label>Skills (add, remove or update)</label><div id="sk"></div><div id="msg"></div><button class="btn" style="margin-top:20px" id="go">Save changes</button></form></div>`, 'profile');
  const getSkills = skillEditor('#sk', profile.skills);
  $('#f').onsubmit = async e => {
    e.preventDefault(); const btn = $('#go'), name = $('#n').value.trim(), skills = getSkills();
    if (name.length < 2) return $('#msg').innerHTML = errBox('Enter your full name.');
    if (!skills.length) return $('#msg').innerHTML = errBox('Keep at least one skill.');
    setBusy(btn, true);
    const {data, error} = await db.from('profiles').update({full_name: name, department: $('#d').value, year_of_study: +$('#y').value, bio: $('#b').value.trim(), skills}).eq('id', me.id).select().single();
    setBusy(btn, false, 'Save changes');
    if (error) return $('#msg').innerHTML = errBox('Could not save: ' + error.message);
    profile = data; $('#msg').innerHTML = '<div class="alert ok">Profile saved.</div>'; toast('Profile updated.');
  };
}

/* ---------- Router ---------- */
const PRIVATE = {dashboard, discover, connections, messages, profile: profilePage};
async function loadProfile() {
  let {data} = await db.from('profiles').select('*').eq('id', me.id).maybeSingle();
  if (!data) { // safety net if the signup trigger did not run
    const m = me.user_metadata || {};
    ({data} = await db.from('profiles').insert({id: me.id, full_name: m.full_name || 'New Student', department: m.department || '', year_of_study: m.year_of_study || null, skills: m.skills || []}).select().single());
  }
  profile = data;
}
async function render() {
  const my = ++rid; if (cleanup) { cleanup(); cleanup = null; } app.onclick = null; window.scrollTo(0, 0);
  const route = location.hash.replace(/^#\/?/, '').split('?')[0];
  if (!me) { const {data} = await db.auth.getSession(); me = data.session ? data.session.user : null; }
  if (my !== rid) return;
  if (me && !profile) { try { await loadProfile(); } catch (e) {} }
  if (me && !profile) { app.innerHTML = `<div class="auth"><div class="card">${errBox('Could not load your profile. Make sure the SQL script was run in Supabase.')}<p style="margin-top:14px"><a class="btn" href="#/login" onclick="db.auth.signOut()">Back to login</a></p></div></div>`; return; }
  if (PRIVATE[route]) { if (!me) { location.hash = '#/login'; return; } return PRIVATE[route](); }
  if (me && (route === 'login' || route === 'signup' || route === '')) { location.hash = '#/dashboard'; return; }
  ({login, signup}[route] || landing)();
}
db.auth.onAuthStateChange((ev, s) => { me = s ? s.user : null; if (!me) profile = null; });
window.addEventListener('hashchange', render);
render();
