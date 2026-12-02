/* =========================================================
   THE SYSTEM — a real-life leveling app
   Pure HTML/CSS/JS. All progress is stored in localStorage.
   ========================================================= */
(() => {
  "use strict";

  const SAVE_KEY = "the-system-save-v1";
  const STATS = {
    STR: "Strength",
    AGI: "Agility",
    VIT: "Vitality",
    INT: "Intelligence",
    PER: "Perception",
  };
  const DIFF_XP = { E: 10, D: 20, C: 35, B: 50, A: 80 };
  const GOAL_XP = 15;         // per daily goal completed
  const CLEAR_XP = 60;        // bonus for clearing the full daily quest
  const CLEAR_POINTS = 3;     // stat points for full clear
  const LEVEL_POINTS = 3;     // stat points per level up
  const CLEAR_GOLD = 100;

  const PATHS = {
    balanced: [
      ["Push-ups", 50, "reps", "STR"],
      ["Sit-ups", 50, "reps", "VIT"],
      ["Squats", 50, "reps", "AGI"],
      ["Run", 3, "km", "AGI"],
      ["Study / Learn", 60, "min", "INT"],
    ],
    fitness: [
      ["Push-ups", 100, "reps", "STR"],
      ["Sit-ups", 100, "reps", "VIT"],
      ["Squats", 100, "reps", "STR"],
      ["Run", 10, "km", "AGI"],
    ],
    study: [
      ["Deep Study", 120, "min", "INT"],
      ["Read", 20, "pages", "INT"],
      ["Revise Notes", 30, "min", "PER"],
      ["Walk", 5000, "steps", "AGI"],
      ["Push-ups", 20, "reps", "STR"],
    ],
  };

  const RANKS = [
    [75, "S"], [50, "A"], [35, "B"], [20, "C"], [10, "D"], [1, "E"],
  ];

  const JOBS = { STR: "Warrior", AGI: "Assassin", VIT: "Guardian", INT: "Mage", PER: "Ranger" };

  const TITLES = [
    { id: "awakened", name: "The Awakened", desc: "Accept the System", test: () => true },
    { id: "persistent", name: "The Persistent", desc: "Reach a 3-day streak", test: (s) => s.bestStreak >= 3 },
    { id: "ironwill", name: "Iron Will", desc: "Reach a 7-day streak", test: (s) => s.bestStreak >= 7 },
    { id: "unbreakable", name: "Unbreakable", desc: "Reach a 30-day streak", test: (s) => s.bestStreak >= 30 },
    { id: "survivor", name: "Penalty Survivor", desc: "Survive a penalty", test: (s) => s.penalties >= 1 },
    { id: "rising", name: "Rising Hunter", desc: "Reach Level 10", test: (s) => s.level >= 10 },
    { id: "berserker", name: "Berserker", desc: "Reach 30 STR", test: (s) => s.stats.STR >= 30 },
    { id: "sage", name: "Sage", desc: "Reach 30 INT", test: (s) => s.stats.INT >= 30 },
    { id: "phantom", name: "Phantom Step", desc: "Reach 30 AGI", test: (s) => s.stats.AGI >= 30 },
    { id: "elite", name: "Elite Hunter", desc: "Reach Level 35", test: (s) => s.level >= 35 },
    { id: "centurion", name: "Centurion", desc: "Clear 100 daily quests", test: (s) => s.cleared >= 100 },
    { id: "monarch", name: "Monarch of Discipline", desc: "Reach Level 75 (S-Rank)", test: (s) => s.level >= 75 },
  ];

  // ---------- helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (str) =>
    String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const xpNeeded = (lvl) => 80 + lvl * 20;
  const rankOf = (lvl) => RANKS.find(([min]) => lvl >= min)[1];
  const maxHp = (s) => 100 + s.stats.VIT * 10;
  const maxMp = (s) => 10 + s.stats.INT * 5;

  // ---------- state ----------
  let state = null;

  function newState(name, path) {
    const goals = (PATHS[path] || PATHS.balanced).map(([n, t, u, st]) => ({ id: uid(), name: n, target: t, unit: u, stat: st }));
    const s = {
      v: 1,
      name, path,
      level: 1, xp: 0, totalXp: 0, statPoints: 0, gold: 0,
      stats: { STR: 10, AGI: 10, VIT: 10, INT: 10, PER: 10 },
      hp: 0,
      goals, progress: {}, goalRewarded: {}, clearedToday: false,
      sides: [],
      date: dateKey(),
      streak: 0, bestStreak: 0, cleared: 0, penalties: 0,
      history: {},
      title: "awakened",
      log: [],
      sound: true,
      created: Date.now(),
    };
    s.hp = maxHp(s);
    return s;
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function log(msg) {
    const d = new Date();
    state.log.unshift({ t: `${dateKey(d).slice(5)} ${pad(d.getHours())}:${pad(d.getMinutes())}`, msg });
    state.log = state.log.slice(0, 80);
  }

  // ---------- sound ----------
  let audioCtx = null;
  function beep(type = "ok") {
    if (!state || !state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = {
        ok: [880], tick: [1320], clear: [660, 880, 1320], level: [523, 659, 784, 1046], bad: [220, 160],
      }[type] || [880];
      notes.forEach((f, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type === "bad" ? "sawtooth" : "sine";
        o.frequency.value = f;
        const t = audioCtx.currentTime + i * 0.11;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(type === "tick" ? 0.04 : 0.09, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g).connect(audioCtx.destination);
        o.start(t); o.stop(t + 0.3);
      });
    } catch (e) { /* audio not available */ }
  }

  // ---------- notifications ----------
  function toast(msg, head = "SYSTEM") {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<small>${esc(head)}</small>${msg}`;
    const box = $("#toasts");
    box.appendChild(el);
    while (box.children.length > 4) box.firstElementChild.remove();
    setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 400); }, 3200);
  }

  const modalQueue = [];
  function modal(head, html, opts = {}) {
    modalQueue.push({ head, html, opts });
    if (modalQueue.length === 1) showNextModal();
  }
  function showNextModal() {
    const m = modalQueue[0];
    if (!m) { $("#modal").classList.add("hidden"); return; }
    $("#modalHead").textContent = m.head;
    $("#modalIcon").textContent = m.opts.icon || "!";
    $("#modalBody").innerHTML = m.html;
    const win = $(".modal-window");
    win.classList.toggle("penalty", !!m.opts.penalty);
    // restart window animation
    win.style.animation = "none"; void win.offsetWidth; win.style.animation = "";
    $("#modal").classList.remove("hidden");
    $("#modalOk").focus();
  }
  $("#modalOk").addEventListener("click", () => { modalQueue.shift(); showNextModal(); });

  function levelFlash(lvl) {
    $("#lfLevel").textContent = lvl;
    const el = $("#levelFlash");
    el.classList.remove("hidden");
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    $(".lf-inner", el).style.animation = "none"; void el.offsetWidth; $(".lf-inner", el).style.animation = "";
    burst(80);
    setTimeout(() => el.classList.add("hidden"), 2200);
  }

  // ---------- core mechanics ----------
  function gainXp(amount, reason, silent = false) {
    if (amount <= 0) return;
    state.xp += amount;
    state.totalXp += amount;
    if (!silent) toast(`<b>+${amount} EXP</b> ${reason ? "· " + esc(reason) : ""}`, "EXP ACQUIRED");
    let leveled = false;
    while (state.xp >= xpNeeded(state.level)) {
      const oldRank = rankOf(state.level);
      state.xp -= xpNeeded(state.level);
      state.level += 1;
      state.statPoints += LEVEL_POINTS;
      leveled = true;
      log(`Level up! Reached Level ${state.level}.`);
      const newRank = rankOf(state.level);
      if (newRank !== oldRank) {
        log(`Rank up! You are now ${newRank}-Rank.`);
        modal("RANK UP", `<p>Your rank has been re-evaluated.</p><p style="font-family:Orbitron;font-size:3rem;color:#fff;text-shadow:0 0 18px #4fd8ff">${newRank}-RANK</p>`, { icon: "★" });
      }
    }
    if (leveled) {
      state.hp = maxHp(state);
      beep("level");
      levelFlash(state.level);
      toast(`You leveled up! <b>+${LEVEL_POINTS}</b> stat points.`, "LEVEL UP");
    }
    checkTitles();
  }

  function loseXp(amount) {
    state.xp = Math.max(0, state.xp - amount);
  }

  function checkTitles() {
    state.unlocked = state.unlocked || ["awakened"];
    TITLES.forEach((t) => {
      if (!state.unlocked.includes(t.id) && t.test(state)) {
        state.unlocked.push(t.id);
        log(`Title acquired: "${t.name}"`);
        toast(`New title acquired: <b>${esc(t.name)}</b>`, "TITLE");
      }
    });
  }

  function goalDone(g) { return (state.progress[g.id] || 0) >= g.target; }
  function dailyRatio() {
    if (!state.goals.length) return 0;
    const sum = state.goals.reduce((a, g) => a + Math.min(1, (state.progress[g.id] || 0) / g.target), 0);
    return sum / state.goals.length;
  }

  function setProgress(goalId, value) {
    const g = state.goals.find((x) => x.id === goalId);
    if (!g) return;
    const before = goalDone(g);
    state.progress[g.id] = Math.max(0, Math.min(g.target, value));
    const after = goalDone(g);
    if (!before && after && !state.goalRewarded[g.id]) {
      state.goalRewarded[g.id] = true;
      state.stats[g.stat] += 1;
      beep("ok");
      log(`Goal complete: ${g.name}. ${g.stat} +1`);
      toast(`${esc(g.name)} complete · <b>+${GOAL_XP} EXP</b> · ${g.stat} <b>+1</b>`, "GOAL CLEARED");
      gainXp(GOAL_XP, g.name, true);
    } else {
      beep("tick");
    }
    if (!state.clearedToday && state.goals.length && state.goals.every(goalDone)) {
      clearDaily();
    }
    save();
    render();
  }

  function clearDaily() {
    state.clearedToday = true;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.cleared += 1;
    state.statPoints += CLEAR_POINTS;
    state.gold += CLEAR_GOLD;
    state.history[state.date] = 2;
    log(`Daily quest cleared! Streak: ${state.streak}`);
    beep("clear");
    burst(60);
    modal(
      "QUEST COMPLETE",
      `<p>You have completed the Daily Quest.</p>
       <p class="muted">Rewards have been distributed.</p>
       <ul class="reward-list">
         <li>Status Recovery <b>HP FULL</b></li>
         <li>Ability Points <b>+${CLEAR_POINTS}</b></li>
         <li>Bonus EXP <b>+${CLEAR_XP}</b></li>
         <li>Gold <b>+${CLEAR_GOLD}</b></li>
         <li>Streak <b>${state.streak} 🔥</b></li>
       </ul>`,
      { icon: "✓" }
    );
    gainXp(CLEAR_XP, "Daily Quest cleared", true);
    state.hp = maxHp(state);
    checkTitles();
  }

  // Handle day rollover: evaluate past days and apply penalties
  function processDayChange() {
    const today = dateKey();
    if (state.date === today) return false;
    let d = state.date;
    let penaltyDays = 0;
    let guard = 0;
    while (d !== today && guard++ < 400) {
      const isLastActive = d === state.date;
      let status;
      if (isLastActive) {
        status = state.clearedToday ? 2 : dailyRatio() > 0 ? 1 : 0;
      } else {
        status = 0;
      }
      if (parseKey(d) >= parseKey(state.created ? dateKey(new Date(state.created)) : d)) {
        state.history[d] = status;
      }
      if (status < 2) penaltyDays += 1;
      d = addDays(d, 1);
    }

    if (penaltyDays > 0) {
      const days = Math.min(penaltyDays, 7);
      const xpLoss = Math.min(state.xp, days * 25);
      const hpLoss = Math.round(maxHp(state) * Math.min(0.9, 0.3 * days));
      loseXp(xpLoss);
      state.hp = Math.max(1, state.hp - hpLoss);
      const lostStreak = state.streak;
      state.streak = 0;
      state.penalties += 1;
      log(`Penalty applied: ${penaltyDays} day(s) missed. -${xpLoss} EXP, -${hpLoss} HP.`);
      beep("bad");
      modal(
        "PENALTY",
        `<p>You failed to complete the Daily Quest${penaltyDays > 1 ? ` for <b>${penaltyDays}</b> days` : ""}.</p>
         <p class="danger">The penalty has been applied.</p>
         <ul class="reward-list">
           <li>EXP <b style="color:#ff4d6d">-${xpLoss}</b></li>
           <li>HP <b style="color:#ff4d6d">-${hpLoss}</b></li>
           <li>Streak <b style="color:#ff4d6d">${lostStreak} → 0</b></li>
         </ul>
         <p class="muted" style="margin-top:12px">Get up. Complete today's quest to recover.</p>`,
        { penalty: true, icon: "✕" }
      );
    }

    // reset daily
    state.date = today;
    state.progress = {};
    state.goalRewarded = {};
    state.clearedToday = false;
    state.sides = state.sides.filter((s) => !s.done);
    log("A new Daily Quest has arrived.");
    toast("A new Daily Quest has arrived.", "QUEST");
    checkTitles();
    save();
    return true;
  }

  // ---------- rendering ----------
  function render() {
    if (!state) return;
    const s = state;
    const need = xpNeeded(s.level);
    const rank = rankOf(s.level);
    const hpMax = maxHp(s), mpMax = maxMp(s);
    s.hp = Math.min(s.hp, hpMax);

    // topbar
    $("#streakCount").textContent = s.streak;
    $("#goldCount").textContent = s.gold.toLocaleString();
    $("#soundBtn").textContent = s.sound ? "🔊" : "🔇";

    // status
    $("#pName").textContent = s.name;
    $("#pLevel").textContent = s.level;
    $("#rankLetter").textContent = rank;
    $("#rankBadge").className = `rank-badge r-${rank}`;
    const top = Object.keys(STATS).reduce((a, k) => (s.stats[k] > s.stats[a] ? k : a), "STR");
    $("#pJob").textContent = s.level >= 10 ? JOBS[top] : "None (unlocks at Lv.10)";
    const title = TITLES.find((t) => t.id === s.title) || TITLES[0];
    $("#pTitle").textContent = title.name;

    $("#hpFill").style.width = `${(s.hp / hpMax) * 100}%`;
    $("#hpNum").textContent = `${s.hp}/${hpMax}`;
    $("#mpFill").style.width = "100%";
    $("#mpNum").textContent = `${mpMax}/${mpMax}`;
    $("#xpFill").style.width = `${(s.xp / need) * 100}%`;
    $("#xpNum").textContent = `${s.xp}/${need}`;

    const grid = $("#statsGrid");
    grid.classList.toggle("has-points", s.statPoints > 0);
    grid.innerHTML = Object.entries(STATS)
      .map(([k, label]) => `
        <div class="stat" data-stat="${k}">
          <span class="name">${k}<small>${label}</small></span>
          <span class="num"><span>${s.stats[k]}</span><button class="plus" data-add="${k}" aria-label="Add point to ${label}">+</button></span>
        </div>`)
      .join("") +
      `<div class="stat"><span class="name">GOLD<small>Currency</small></span><span class="num" style="color:var(--gold)">${s.gold}</span></div>`;
    $("#statPoints").textContent = s.statPoints;
    $("#pointsHint").textContent = s.statPoints > 0 ? "Tap + to distribute your points" : "Complete quests to earn points";

    // daily ring
    const ratio = dailyRatio();
    $("#ringFg").style.strokeDashoffset = 326.7 * (1 - ratio);
    $("#ringPct").textContent = `${Math.round(ratio * 100)}%`;
    $("#miniMsg").innerHTML = s.clearedToday
      ? `<span style="color:var(--green)">✓ Daily Quest cleared.</span> Rest well, Player.`
      : ratio > 0 ? "Keep going. Don't stop now." : "Your daily quest awaits.";

    // goals
    $("#goalList").innerHTML = s.goals.length
      ? s.goals.map((g) => {
          const v = s.progress[g.id] || 0;
          const small = Math.max(1, Math.round(g.target / 10));
          const big = Math.max(1, Math.round(g.target / 4));
          const done = v >= g.target;
          return `
          <li class="goal ${done ? "done" : ""}" data-id="${g.id}">
            <span class="goal-name">${done ? "✓ " : ""}${esc(g.name)} <span class="tag">${g.stat}</span></span>
            <span class="goal-count">[${v}/${g.target}] ${esc(g.unit || "")}</span>
            <div class="bar"><div class="fill" style="width:${(v / g.target) * 100}%"></div></div>
            <div class="goal-ctrls">
              <button class="step minus" data-step="${-small}">−${small}</button>
              <button class="step" data-step="${small}">+${small}</button>
              ${big > small ? `<button class="step" data-step="${big}">+${big}</button>` : ""}
              <button class="step max" data-step="max">${done ? "✓ DONE" : "FINISH"}</button>
            </div>
          </li>`;
        }).join("")
      : `<li class="empty">No daily goals set. Add some in the System tab.</li>`;

    // side quests
    $("#sideList").innerHTML = s.sides.length
      ? s.sides.map((q) => `
          <li class="side ${q.done ? "done" : ""}" data-id="${q.id}">
            <button class="check" aria-label="Toggle complete">${q.done ? "✓" : ""}</button>
            <span class="side-name">${esc(q.name)}</span>
            <span class="side-meta">${q.diff}-RANK · ${q.stat}</span>
            <button class="del" aria-label="Delete">✕</button>
          </li>`).join("")
      : `<li class="empty">No side quests. Add your own challenges below.</li>`;

    // records
    $("#rTotalXp").textContent = s.totalXp.toLocaleString();
    $("#rBest").textContent = s.bestStreak;
    $("#rCleared").textContent = s.cleared;
    $("#rPen").textContent = s.penalties;
    const today = dateKey();
    const cells = [];
    for (let i = 34; i >= 0; i--) {
      const k = addDays(today, -i);
      let cls = "";
      if (k === today) cls = s.clearedToday ? "c2" : ratio > 0 ? "c1" : "";
      else if (k in s.history) cls = `c${s.history[k]}`;
      cells.push(`<div class="cell ${cls} ${k === today ? "today" : ""}" title="${k}"></div>`);
    }
    $("#heatmap").innerHTML = cells.join("");

    const unlocked = s.unlocked || ["awakened"];
    $("#titleList").innerHTML = TITLES.map((t) => {
      const has = unlocked.includes(t.id);
      const eq = s.title === t.id;
      return `<li class="title-item ${has ? "" : "locked"} ${eq ? "equipped" : ""}">
        <span><b>${has ? esc(t.name) : "???"}</b><br><small>${esc(t.desc)}</small></span>
        ${has ? `<button class="btn equip" data-title="${t.id}" ${eq ? "disabled" : ""}>${eq ? "EQUIPPED" : "EQUIP"}</button>` : "🔒"}
      </li>`;
    }).join("");

    $("#logList").innerHTML = s.log.length
      ? s.log.map((l) => `<li><time>${esc(l.t)}</time>${esc(l.msg)}</li>`).join("")
      : `<li class="empty">No records yet.</li>`;

    // settings goals
    $("#editGoals").innerHTML = s.goals.map((g) => `
      <li class="edit-goal" data-id="${g.id}">
        <span><b>${esc(g.name)}</b> — ${g.target} ${esc(g.unit || "")} <span class="side-meta">· ${g.stat}</span></span>
        <button class="del" aria-label="Remove goal">✕</button>
      </li>`).join("") || `<li class="empty">No goals.</li>`;
  }

  // ---------- timer ----------
  function tick() {
    const now = new Date();
    const end = new Date(now); end.setHours(24, 0, 0, 0);
    const ms = end - now;
    const t = `${pad(Math.floor(ms / 3.6e6))}:${pad(Math.floor((ms % 3.6e6) / 6e4))}:${pad(Math.floor((ms % 6e4) / 1000))}`;
    $("#timeLeft").textContent = t;
    $("#timeLeft2").textContent = t;
    if (state && processDayChange()) render();
  }

  // ---------- events ----------
  function bindEvents() {
    $$(".tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    document.addEventListener("click", (e) => {
      const go = e.target.closest("[data-goto]");
      if (go) switchTab(go.dataset.goto);
    });

    $("#soundBtn").addEventListener("click", () => { state.sound = !state.sound; save(); render(); beep("ok"); });

    $("#statsGrid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-add]");
      if (!b || state.statPoints <= 0) return;
      const k = b.dataset.add;
      state.stats[k] += 1;
      state.statPoints -= 1;
      if (k === "VIT") state.hp += 10;
      beep("tick");
      save(); render();
      const el = $(`.stat[data-stat="${k}"]`);
      if (el) { el.classList.add("bump"); }
      checkTitles();
    });

    $("#goalList").addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b) return;
      const id = b.closest(".goal").dataset.id;
      const g = state.goals.find((x) => x.id === id);
      const cur = state.progress[id] || 0;
      const step = b.dataset.step;
      setProgress(id, step === "max" ? g.target : cur + Number(step));
    });

    $("#sideList").addEventListener("click", (e) => {
      const li = e.target.closest(".side");
      if (!li) return;
      const q = state.sides.find((x) => x.id === li.dataset.id);
      if (!q) return;
      if (e.target.closest(".del")) {
        state.sides = state.sides.filter((x) => x !== q);
      } else if (e.target.closest(".check")) {
        if (!q.done) {
          q.done = true;
          if (!q.rewarded) {
            q.rewarded = true;
            state.stats[q.stat] += 1;
            state.gold += 20;
            log(`Side quest cleared: ${q.name}`);
            beep("ok");
            toast(`${esc(q.name)} · <b>+${DIFF_XP[q.diff] || 20} EXP</b> · ${q.stat} <b>+1</b> · Gold <b>+20</b>`, "SIDE QUEST CLEARED");
            gainXp(DIFF_XP[q.diff] || 20, q.name, true);
          }
        } else {
          q.done = false;
        }
      } else return;
      save(); render();
    });

    $("#sideForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("#sideName").value.trim();
      if (!name) return;
      state.sides.push({ id: uid(), name, stat: $("#sideStat").value, diff: $("#sideDiff").value, done: false });
      $("#sideName").value = "";
      toast(`Side quest added: <b>${esc(name)}</b>`, "QUEST");
      save(); render();
    });

    $("#goalForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("#goalName").value.trim();
      const target = Math.max(1, Math.floor(Number($("#goalTarget").value)));
      if (!name || !target) return;
      state.goals.push({ id: uid(), name, target, unit: $("#goalUnit").value.trim(), stat: $("#goalStat").value });
      state.clearedToday = state.clearedToday && state.goals.every(goalDone);
      $("#goalForm").reset();
      toast(`Daily goal added: <b>${esc(name)}</b>`, "SYSTEM");
      save(); render();
    });

    $("#editGoals").addEventListener("click", (e) => {
      if (!e.target.closest(".del")) return;
      const id = e.target.closest(".edit-goal").dataset.id;
      state.goals = state.goals.filter((g) => g.id !== id);
      delete state.progress[id];
      if (!state.clearedToday && state.goals.length && state.goals.every(goalDone)) clearDaily();
      save(); render();
    });

    $("#titleList").addEventListener("click", (e) => {
      const b = e.target.closest("[data-title]");
      if (!b) return;
      state.title = b.dataset.title;
      beep("ok");
      save(); render();
    });

    $("#exportBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `system-save-${dateKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

    $("#importFile").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data || !data.name || !data.stats || !Array.isArray(data.goals)) throw new Error("bad");
        state = data;
        save(); processDayChange(); render();
        toast("Save file loaded.", "SYSTEM");
      } catch (err) {
        toast("That file is not a valid save.", "ERROR");
      }
      e.target.value = "";
    });

    $("#resetBtn").addEventListener("click", () => {
      modal(
        "WARNING",
        `<p>This will erase all progress for <b>${esc(state.name)}</b>.</p>
         <p class="muted">Type <b>RESET</b> to confirm.</p>
         <input id="resetConfirm" class="reset-input" style="margin-top:8px;padding:8px;text-align:center;background:#050a19;border:1px solid #ff4d6d;border-radius:3px;color:#fff;width:100%" />
         <button class="btn btn-danger" id="resetGo" style="margin-top:10px;width:100%">ERASE PLAYER</button>`,
        { penalty: true, icon: "!" }
      );
      setTimeout(() => {
        const go = $("#resetGo");
        if (go) go.addEventListener("click", () => {
          if ($("#resetConfirm").value.trim().toUpperCase() !== "RESET") return;
          try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
          location.reload();
        });
      }, 50);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#modal").classList.contains("hidden")) $("#modalOk").click();
    });
  }

  function switchTab(name) {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
    $$(".panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${name}`));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------- awakening ----------
  function startAwakening() {
    $("#awakening").classList.remove("hidden");
    const text = "[ The System has chosen you. ]\n\nYou have been granted the power to grow stronger every single day.\n\nWill you accept?";
    const el = $("#awakenText");
    let i = 0;
    const type = () => {
      el.textContent = text.slice(0, i++);
      if (i <= text.length) setTimeout(type, text[i - 2] === "\n" ? 180 : 28);
      else { el.classList.add("done"); $("#awakenForm").classList.remove("hidden"); $("#hunterName").focus(); }
    };
    type();

    let path = "balanced";
    $("#pathChips").addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      $$(".chip").forEach((x) => x.classList.toggle("active", x === c));
      path = c.dataset.path;
    });

    $("#awakenForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("#hunterName").value.trim();
      if (!name) return;
      state = newState(name, path);
      state.unlocked = ["awakened"];
      log(`${name} has awakened as a Player.`);
      save();
      burst(100);
      beep("level");
      $("#awakening").classList.add("hidden");
      showApp();
      modal(
        "WELCOME, PLAYER",
        `<p>Welcome, <b>${esc(name)}</b>.</p>
         <p>Your first <b>Daily Quest</b> has arrived. Complete every goal before midnight to earn EXP, stat points and gold.</p>
         <p class="danger">Miss a day and a penalty will be applied.</p>`,
        { icon: "!" }
      );
    });
  }

  function showApp() {
    $("#app").classList.remove("hidden");
    render();
    tick();
  }

  // ---------- particles ----------
  const canvas = $("#particles");
  const ctx = canvas.getContext("2d");
  let parts = [];
  function resize() {
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }
  function spawn(burstMode = false) {
    return {
      x: burstMode ? innerWidth / 2 + (Math.random() - 0.5) * 120 : Math.random() * innerWidth,
      y: burstMode ? innerHeight / 2 + (Math.random() - 0.5) * 60 : innerHeight + 10,
      vx: burstMode ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 0.2,
      vy: burstMode ? (Math.random() - 0.7) * 6 : -(0.2 + Math.random() * 0.6),
      r: Math.random() * 2 + 0.6,
      life: burstMode ? 90 : Infinity,
      hue: Math.random() < 0.15 ? 265 : 195,
    };
  }
  function burst(n) { for (let i = 0; i < n; i++) parts.push(spawn(true)); }
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function animate() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const ambient = parts.filter((p) => p.life === Infinity).length;
    if (ambient < Math.min(70, innerWidth / 14)) parts.push(spawn());
    parts.forEach((p) => {
      p.x += p.vx; p.y += p.vy;
      if (p.life !== Infinity) { p.life--; p.vy += 0.03; }
      const alpha = p.life === Infinity ? 0.55 : Math.max(0, p.life / 90);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue}, 100%, 70%, ${alpha})`;
      ctx.shadowBlur = 8; ctx.shadowColor = `hsl(${p.hue}, 100%, 60%)`;
      ctx.fill();
    });
    parts = parts.filter((p) => p.y > -20 && p.life > 0);
    requestAnimationFrame(animate);
  }
  addEventListener("resize", resize);
  resize();
  if (!reduceMotion) animate();

  // ---------- boot ----------
  bindEvents();
  state = load();
  if (state && state.name) {
    state.unlocked = state.unlocked || ["awakened"];
    showApp();
    processDayChange();
    render();
  } else {
    startAwakening();
  }
  setInterval(tick, 1000);

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
