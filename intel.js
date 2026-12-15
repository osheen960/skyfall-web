/* Skyfall INTEL + broadcasts for the web (mirrors Android data/Voicebox.kt + Broadcast.kt).
   News feeds can't be read from a browser (no CORS), so headlines come from Gemini with Google Search
   grounding, using the user's own free AI Studio key. Voice: Cloud Text-to-Speech (Chirp 3 HD en-GB)
   with the user's key, else the browser's best British voice. Nothing goes anywhere else. */
const VoiceKeys = {
  get gemini() { return Store.get('kGemini', ''); }, get tts() { return Store.get('kTts', '') || Store.get('kGemini', ''); },
  set(g, t) { Store.set('kGemini', (g || '').trim()); Store.set('kTts', (t || '').trim()); },
};
const Voicebox = {
  MODELS: ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3-flash', 'gemini-2.0-flash'],
  voiceFor: p => ({ deadpan: 'Charon', rebel: 'Puck', seer: 'Kore', caddie: 'Algenib', academy: 'Aoede', survivor: 'Fenrir', ghostwire: 'Zephyr', aeronaut: 'Iapetus' }[p] ? 'en-GB-Chirp3-HD-' + { deadpan: 'Charon', rebel: 'Puck', seer: 'Kore', caddie: 'Algenib', academy: 'Aoede', survivor: 'Fenrir', ghostwire: 'Zephyr', aeronaut: 'Iapetus' }[p] : 'en-GB-Chirp3-HD-Charon'),
  async hash(s) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 10).map(x => x.toString(16).padStart(2, '0')).join(''); },
  /* Ask the API which models this key can use (names change often), best Flash first. Cached a day. */
  async models(key) {
    const c = Store.get('gModels2', null); if (c && c.k === key.slice(-6) && Date.now() - c.at < 86400000) return c.list;
    let list = [];
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }), j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'HTTP ' + r.status);
      list = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''))
        .filter(n => /^gemini-/.test(n) && !/(tts|image|live|audio|embed|vision|thinking|robotics|computer|exp)/.test(n));
      const ver = n => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
      const score = n => n === 'gemini-flash-latest' ? 1e5 : n === 'gemini-flash-lite-latest' ? 9.9e4 : ver(n) * 100 + (/flash/.test(n) ? 20 : 0) - (/lite/.test(n) ? 8 : 0) - (/preview/.test(n) ? 60 : 0) - (/pro/.test(n) ? 80 : 0);
      list.sort((a, b) => score(b) - score(a));
    } catch (e) { if (/API key|PERMISSION|UNAUTH/i.test(e.message)) throw e; }
    if (!list.length) list = this.MODELS;
    Store.set('gModels2', { k: key.slice(-6), at: Date.now(), list }); return list;
  },
  async gemini(system, prompt, { search = false, temp = 0.9 } = {}) {
    const key = VoiceKeys.gemini; if (!key) throw new Error('No Gemini key');
    const body = { system_instruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: temp, maxOutputTokens: 1600 } };
    if (search) body.tools = [{ google_search: {} }];
    const pref = Store.get('gModel', null), avail = await this.models(key); let first;
    let busy = 0;
    const skipped = m => Date.now() - (Store.get('skip_' + m, 0) || 0) < 3600000;
    let cands = [pref, ...avail.filter(x => x !== pref)].filter(Boolean); if (cands.some(m => !skipped(m))) cands = cands.filter(m => !skipped(m));
    let quota = null;
    for (const m of cands.slice(0, 6)) {
      try {
        let r, j, wait = 1500;
        for (let a = 0; a < 3; a++) {   // short backoff on Google's "busy" answers
          r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
          j = await r.json();
          if (![500, 503].includes(r.status) || a === 2) break;
          await new Promise(res => setTimeout(res, wait)); wait *= 2;
        }
        if ([500, 503].includes(r.status)) busy++;
        if (r.status === 429) { quota = quota || (j.error?.message || 'quota'); Store.set('skip_' + m, Date.now()); }
        if (!r.ok) { const er = new Error(`${m}: ${j.error?.message || 'HTTP ' + r.status}`); first = first || er; if (r.status === 401 || r.status === 403 || /API key/.test(er.message)) throw er; if (pref === m) Store.del('gModel'); continue; }
        const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
        if (j.candidates?.[0]?.finishReason === 'MAX_TOKENS') { first = first || new Error(m + ': cut off'); continue; }
        if (!text.trim()) continue;
        Store.set('gModel', m); return text;
      } catch (e) { first = first || e; if (/API key|PERMISSION/.test(e.message)) throw e; }
    }
    if (search && !busy && !quota) return this.gemini(system, prompt, { search: false, temp });
    if (quota) throw new Error('Gemini free limit used up for now. Google says: ' + String(quota).slice(0, 140));   // some models/tiers lack Search grounding
    if (busy) throw new Error("Google's AI is overloaded right now. Try again in a minute.");
    throw first || new Error('No script');
  },
  async write(system, prompt, opts) {
    const h = 's_' + await this.hash(system + '\0' + prompt), c = Store.get(h, null); if (c) return c;
    const t = await this.gemini(system, prompt, opts);
    const segs = t.replace(/[*#_`>\[\]]/g, '').replace(/\((?:pause|static|beat|sfx)[^)]*\)/gi, '').split(/\n\s*\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length > 2);
    Store.set(h, segs); return segs;
  },
  async speak(text, voice) {
    const key = VoiceKeys.tts; if (!key) return null;
    const syn = async v => {
      const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ input: { text }, voice: { languageCode: 'en-GB', name: v }, audioConfig: { audioEncoding: 'MP3' } }) });
      const j = await r.json(); if (!r.ok) { const e = new Error(j.error?.message || 'HTTP ' + r.status); e.code = r.status; throw e; } return j.audioContent;
    };
    let b64; try { b64 = await syn(voice); } catch (e) { if (e.code === 400 && !/Neural2/.test(voice)) b64 = await syn('en-GB-Neural2-B'); else throw e; }
    return 'data:audio/mpeg;base64,' + b64;
  },
  style() {
    const p = Voice.persona();
    // Samples rotate by day (same on Android) so the model doesn't keep echoing the same few lines.
    const d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
    const s = [Voice.line('SITREP', ['CLOUDY', 'CLEAR_DAY', 'RAIN', 'PARTLY'][fmod(d, 4)], d), Voice.line('BRIEF', ['HOT', 'COLD', 'WET', 'NICE'][fmod(d, 4)], d), Voice.line('KICK', 'ANY', d * 3)].filter(Boolean).join(' | ');
    return `Persona: ${p ? p.name : 'Deadpan'} - ${p ? p.tagline : 'dark, dry, wildly unhinged humour'}. Sample lines in this voice: ${s}. Go unhinged: maximum sarcasm, absurd escalation and pitch-black humour, fully in this persona's voice, like the sample lines but wilder and never reusing their wording. Keep the persona's attitude, but use golf or any other sport's imagery only when the topic is that sport. Aim it all at the weather, the universe, fate and the situation: never name-call, insult or belittle the listener.`;
  },
  RULES: `
Rules:
- Speak in natural British English, as a radio host on a futuristic orbital comms channel. Contractions, rhythm, the odd aside. Never robotic.
- Keep the persona's attitude and humour throughout, adapted to each item, not a fixed intro or template.
- Aim wit at absurdity, bureaucracy, politicians, the weather and the listener's plans. Never joke about deaths, injuries, victims, crime against people, disasters, war casualties or tragedies: for those, drop the humour, be brief and respectful.
- Use only facts and numbers given below (or found by search where allowed). Never invent names, figures, quotes or events.
- Plain spoken text only: no markdown, lists, emojis, stage directions, URLs or sound cues. Say numbers the way people say them.
- Put a blank line between segments. Each segment is a short paragraph of one to three sentences.
`,
  newsPrompt(f, city, state) {
    const sys = `You write and host Skyfall INTEL, a spoken news round-up.\n${this.style()}\n${this.RULES}- Structure: a one-line opening; then local, national and world stories (most important first), each retold in your own words with a short spoken transition; then a one-line sign-off. Do not read headlines verbatim.\n- Under 330 words.`;
    const L = (tag, l, n) => (l || []).slice(0, n).map(x => `[${tag}] ${x.title} :: ${(x.summary || '').slice(0, 220)}`).join('\n');
    return [sys, `Listener: ${city}, ${state || 'Australia'}. Local time ${new Date().toTimeString().slice(0, 5)}.\nStories:\n` + [L('LOCAL', f.local, 4), L('NATIONAL', f.national, 4), L('WORLD', f.world, 5)].filter(Boolean).join('\n')];
  },
};

/* Headlines via Gemini + Google Search (browser can't read RSS). Cached 30 minutes. */
const Intel = {
  async get(city, state, force = false) {
    const c = Store.get('intel', null);
    if (!force && c && c.city === city && Date.now() - c.at < 30 * 60000) return c;
    const sys = 'You are a news wire. Use Google Search to find today\'s real, current top news. Return ONLY JSON, no prose, no code fences.';
    const prompt = `Today is ${new Date().toDateString()}. Find the current top news stories:\n- "local": 6 stories for ${city}, ${state || 'Australia'} (state/city news)\n- "national": 6 Australian national stories\n- "world": 8 world stories\nEach item: {"title": headline, "summary": one factual sentence, "source": publisher name, "url": article URL if known, "hoursAgo": number}.\nOutput: {"local":[...],"national":[...],"world":[...]}`;
    const t = await Voicebox.gemini(sys, prompt, { search: true, temp: 0.2 });
    const m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error('No headlines returned');
    const j = JSON.parse(m[0]), fix = a => (a || []).filter(x => x && x.title).map(x => ({ title: String(x.title), summary: String(x.summary || ''), source: String(x.source || ''), url: /^https?:\/\//.test(x.url || '') ? x.url : '', at: Date.now() - (+x.hoursAgo || 0) * HOUR }));
    const out = { city, at: Date.now(), local: fix(j.local), national: fix(j.national), world: fix(j.world) };
    Store.set('intel', out); return out;
  },
};

/* Player: Cloud TTS clips when keyed, otherwise speechSynthesis with the best en-GB voice. */
const Broadcast = {
  kind: null, preparing: false, playing: false, seg: -1, script: [], status: '', adaptive: false, _tok: 0, _audio: null,
  onChange: () => {},
  _set(o) { Object.assign(this, o); this.onChange(); },
  stop() { this._tok++; try { this._audio && this._audio.pause(); } catch (e) {} speechSynthesis.cancel(); this._set({ kind: null, preparing: false, playing: false, seg: -1 }); },
  async start(kind, prompt, fallback, opts = {}) {
    this.stop(); const tok = ++this._tok;
    this._set({ kind, preparing: true, status: 'ENCODING TRANSMISSION…', adaptive: false });
    let lines = fallback;
    if (prompt) {
      // Always written fresh; never just read the on-screen text back.
      const hold = () => { this._set({ preparing: false }); setTimeout(() => { if (tok === this._tok && !this.playing) this._set({ kind: null }); }, 6000); };
      if (!VoiceKeys.gemini) { this.status = 'NO SCRIPT UPLINK · ADD A FREE GEMINI KEY IN SETTINGS › VOICE'; return hold(); }
      try { lines = await Voicebox.write(prompt[0], prompt[1], opts); this.adaptive = true; } catch (e) { this.status = 'SCRIPT UPLINK FAILED: ' + String(e.message).slice(0, 80); return hold(); }
    }
    if (tok !== this._tok) return;
    let clips = lines.map(() => null);
    if (VoiceKeys.tts) {
      this._set({ status: 'SYNTHESISING VOICE…' });
      try { clips = await Promise.all(lines.map(l => Voicebox.speak(l, Voicebox.voiceFor(SkyPrefs.persona)))); } catch (e) { this.status = 'VOICE UPLINK FAILED (' + String(e.message).slice(0, 60) + ') · BROWSER VOICE'; }
    }
    if (tok !== this._tok) return;
    this._set({ preparing: false, playing: true, script: lines, seg: -1 });
    const done = () => tok === this._tok;
    await this._static(); 
    for (let i = 0; i < lines.length && done(); i++) { this._set({ seg: i }); await (clips[i] ? this._clip(clips[i]) : this._say(lines[i])); }
    if (done()) { await this._static(); this._set({ kind: null, playing: false, seg: -1 }); }
  },
  _clip(src) { return new Promise(r => { const a = new Audio(src); this._audio = a; a.onended = a.onerror = () => r(); a.play().catch(() => r()); }); },
  _static() { return new Promise(r => { const a = new Audio('sounds/static_burst.wav'); a.volume = 0.35; this._audio = a; a.onended = a.onerror = () => r(); a.play().catch(() => r()); }); },
  _say(t) {
    return new Promise(r => {
      const u = new SpeechSynthesisUtterance(t), vs = speechSynthesis.getVoices().filter(v => /en[-_]GB/i.test(v.lang));
      u.voice = vs.find(v => /natural|neural|online|google/i.test(v.name)) || vs[0] || null; u.lang = 'en-GB'; u.rate = 1; u.pitch = 1;
      u.onend = u.onerror = () => r(); speechSynthesis.speak(u);
    });
  },
};

/* Fresh daily loadout lines (Gemini, persona voice, today's numbers). Cached; renders on next paint. */
const LoFresh = {
  busy: {},
  key(lo, p) { return 'lo_' + p + '_' + lo.date + '_' + lo.items.map(i => i.gear + i.reason).join('|').replace(/[^A-Za-z0-9|]/g, '').slice(0, 160); },
  get(lo, p) {
    if (!VoiceKeys.gemini || !lo.items.length) return null;
    const k = this.key(lo, p), c = Store.get(k, null); if (c) return c;
    if (this.busy[k]) return null; this.busy[k] = true;
    const sys = `You write the one-line gear tips on the Skyfall weather console's loadout tiles.\n${Voicebox.style()}\nRules: one line per item, 6 to 16 words, in the persona's voice and humour, specific to today's numbers given. Vary wording and jokes; never generic. No emojis, no markdown. Use only the numbers given. Return ONLY a JSON object mapping each item code to its line.`;
    const pr = `Date: ${lo.date}.\nItems:\n` + lo.items.map(i => `${i.gear}: ${i.title} - ${i.reason}`).join('\n');
    Voicebox.gemini(sys, pr, { temp: 1 }).then(t => { const m = t.match(/\{[\s\S]*\}/); if (m) { Store.set(k, JSON.parse(m[0])); window.dispatchEvent(new Event('skyfall:refresh')); } }).catch(() => {}).finally(() => { delete this.busy[k]; });
    return null;
  },
};

/* Fresh activity briefing line per window (Gemini, persona voice, exact conditions). */
const ActFresh = {
  busy: {},
  get(a, t, date) {
    if (!VoiceKeys.gemini || !t) return null;
    const k = 'act7_' + SkyPrefs.persona + '_' + a.id + '_' + date + '_' + t.tee + '_' + t.score;
    const c = Store.get(k, null); if (c) return c;
    if (this.busy[k]) return null; this.busy[k] = true;
    const hm = ms => new Date(ms).toISOString().slice(11, 16);
    const angles = ['a nature documentary narrator', 'a museum audio guide', 'a film-noir detective', 'a corporate memo', 'a conspiracy theorist', 'a weather god with a grudge', 'an over-dramatic movie trailer', 'a hotel concierge', 'a travel brochure that is lying', 'a mission control briefing', 'a sommelier describing the air', 'a heist crew planning the window', 'an exhausted parent', 'a medieval herald', "a stand-up comic's opener", 'a horoscope'];
    // Same formula as Android: steps through every angle week to week (the old hour-count formula flip-flopped between two on the same weekday).
    const ed = Math.floor(T(date + 'T00:00') / DAY), angle = angles[fmod(ed * 31 + new Date(t.tee).getUTCHours() * 7 + [...a.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 0), angles.length)];
    const recent = (Store.get('recentAct', []) || []).slice(-12);
    const sys = `You write the one-line activity briefing on the Skyfall weather console.\n${Voicebox.style()}\nRules: 14 to 34 words, in the persona's voice and humour, about this specific activity and these exact conditions; name what limits it and what to do about it. Match the grade: score 85+ means a genuinely good window, so say it is good (the sarcasm targets the sky, fate or the universe, not the conditions being bad); 60-84 is workable with a catch; under 60 is poor. Every image must belong to THIS activity: no referees, goalposts, fairways, pitches or kit from other sports unless the activity is that sport. This time, frame the joke like ${angle} (still in the persona's voice). Use only the numbers given. Plain text, no emojis, no markdown, no time range.` + (['running', 'trailrunning'].includes(a.id) ? `\nOVERRIDE FOR RUNNING (this beats the tone rules above): maximum sarcasm, fully unhinged. Be feral, theatrical and absurd: wild exaggeration, mock-epic stakes, the pavement and sky as personal enemies, running itself as a deranged life choice. Every sentence should be a joke; no plain advice sentences. Still give the real limiter and one practical move, buried inside the chaos. Aim it at the sky, the ground, physics and running itself; never insult, mock or belittle the reader. Example energy (do not copy): 'The sky is crying 4 mm on you specifically. Gravel path, shorter stride, and let the trails drown alone.'` : '') + (recent.length ? `\nDo NOT reuse any joke, image or phrase from these recent lines:\n- ${recent.join('\n- ')}` : '');
    const ded = (t.deductions || []).map(d => `${d.label} -${d.points}`).join('; ');
    const p = `Activity: ${a.name}. Date: ${date}. Start ${hm(t.tee)} for ${a.hours}h. Score ${t.score}/100 (${t.score >= 85 ? 'good window' : t.score >= 60 ? 'workable' : 'poor'}). Temp ${Math.round(t.tMin)}-${Math.round(t.tMax)}C, rain chance ${t.pop}% (${(t.mm || 0).toFixed(1)}mm), wind ${Math.round(t.wind)} gusting ${Math.round(t.gust)}km/h, UV ${Math.round(t.uv)}, storm ${!!t.storm}. Main limiter: ${t.limiter}. Deductions: ${ded || 'none'}.`;
    Voicebox.gemini(sys, p, { temp: ['running', 'trailrunning'].includes(a.id) ? 1.25 : 1 }).then(x => { const v = x.replace(/[*#_`]/g, '').replace(/\s+/g, ' ').trim(); if (v.length > 8 && /[.!?…)"'’”]$/.test(v)) { Store.set(k, v); Store.set('recentAct', [...(Store.get('recentAct', []) || []), v].slice(-12)); window.dispatchEvent(new Event('skyfall:refresh')); } }).catch(() => {}).finally(() => { delete this.busy[k]; });
    return null;
  },
};

/* Freshly written daily briefing (Android Voicebox.briefing): browser AI first, then your Gemini key. */
const BriefFresh = {
  busy: false,
  STEADY: ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.0-flash'],
  /* Same words as Android Voicebox.briefSystem: keep the two in step. */
  sys(angle) {
    return `You write the briefing on the Skyfall weather console for the part of the day given.\n${Voicebox.style()}\nRules: 55 to 95 words, natural British English, in the persona's voice and humour. Open with a fresh greeting that fits the part of the day (not 'Good morning, city'), then the 2-3 things that still matter from now on, with their times and numbers (never talk about hours already past), then one practical call (what to wear, when to go out). Frame it like ${angle}, still in the persona's voice. Aim the humour at the weather, never at the reader. Weather only: never mention golf, sport, the gym or any particular activity or hobby. Use ONLY the facts given; never invent times, numbers or events. Plain text, no emojis, no markdown, no lists.`;
  },
  /* Deterministic Gemini call (temperature 0, fixed seed, fixed model order): the phone sends the identical request, so both read the same. */
  async steady(system, prompt, seed) {
    const key = VoiceKeys.gemini; let err;
    const body = JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 1.1, seed, maxOutputTokens: 2000 } });
    for (const m of this.STEADY) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body }), j = await r.json();
        if (!r.ok) { err = err || new Error(j.error?.message || 'HTTP ' + r.status); if (r.status === 401 || r.status === 403) throw err; continue; }
        const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''); if (t.trim() && j.candidates?.[0]?.finishReason !== 'MAX_TOKENS' && /[.!?…)"'’”]\s*$/.test(t)) return t;
      } catch (e) { err = err || e; if (/API key|PERMISSION/.test(e.message)) throw e; }
    }
    throw err || new Error('No briefing');
  },
  get(w, city) {
    const date = new Date(w.current.time).toISOString().slice(0, 10);
    const sl = Briefing.slot(w.current.time), dayK = 'briefDay6_' + SkyPrefs.persona + '_' + date + '_' + sl + '_' + String(city).trim().toLowerCase();   // per place: never show another location's briefing
    const day = Store.get(dayK, null);
    if (day) return day;   // one briefing per day, place and persona: once written it stays put
    const angles = ["a starship captain's log", 'a nature documentary', 'a film-noir monologue', 'a breaking-news bulletin', 'a heist briefing', 'a game-show host', 'a mission control go/no-go poll', 'a weary tour guide', 'a royal proclamation', 'a late-night radio host', 'a war-room situation report', 'a cooking show', 'a museum audio guide', "a weather god's performance review"];
    const epochDay = Math.floor(T(date + 'T00:00') / DAY), angle = angles[((epochDay * 5 + sl * 3) % angles.length + angles.length) % angles.length];
    if (this.busy || (!VoiceKeys.gemini && !self.LanguageModel)) return null;
    this.busy = true;
    const sys = this.sys(angle), facts = Briefing.aiFacts(w, city);
    const go = VoiceKeys.gemini ? this.steady(sys, facts, epochDay * 10 + sl) : Smart.ask(sys, facts);
    go.then(x => { const v = x.replace(/[*#_`]/g, '').replace(/\s+/g, ' ').trim(); if (v.length > 40) { Store.set(dayK, v); window.dispatchEvent(new Event('skyfall:refresh')); } })
      .catch(() => { }).finally(() => { this.busy = false; });
    return null;
  },
};
