# ◆ THE SYSTEM — Level Up Your Real Life

> *"The System has chosen you. Will you accept?"*

A real-life leveling app inspired by the "System" idea from leveling anime. You complete **daily quests** like push-ups, running and studying, earn **EXP**, raise your **stats**, and climb from **E-Rank to S-Rank**. If you skip a day, the System applies a **penalty**.

There's no install, no account and no server. It's plain HTML, CSS and JavaScript, and your progress is saved in your browser.

## ✨ Features

| | |
|---|---|
| 🧬 **Awakening** | Animated intro. Enter your name and choose a path: Balanced, Warrior (Fitness) or Mage (Study) |
| 📊 **Status Window** | Level, Rank (E→S), Job, Title, HP / MP / EXP bars, and 5 stats: STR, AGI, VIT, INT, PER |
| ⚔️ **Daily Quest** | Track goals with quick +/- buttons. Each goal you finish gives EXP and +1 to its stat |
| 🎁 **Rewards** | Clearing every goal gives bonus EXP, 3 ability points, 100 gold and a full HP recovery |
| ☠️ **Penalty** | Miss a day and you lose EXP, lose HP, and your streak resets |
| ➕ **Side Quests** | Add your own tasks with a difficulty rank (E–A) and the stat they reward |
| ⬆️ **Level Up** | Full-screen level-up animation, particle burst and sound, plus stat points to spend |
| 🏆 **Titles** | 12 titles you unlock through streaks, levels and stats, then equip |
| 🗓️ **Records** | 35-day activity heatmap, best streak, total EXP and a system log |
| 🧙 **Jobs** | At Level 10 your job is set by your highest stat: Warrior, Assassin, Guardian, Mage or Ranger |
| 📱 **Installable** | Works on mobile and can be installed as an app (PWA) that also works offline |
| 💾 **Backup** | Export and import your save file |

## 🚀 Run it

**Locally:** just open `index.html` in a browser, or run:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

**Free hosting with GitHub Pages:**
1. Go to **Settings → Pages** in this repo
2. Under *Source*, choose **Deploy from a branch**, then pick **main** and **/(root)**
3. Click Save. Your app will be live at `https://<your-username>.github.io/SOLOLEVELING/`

## 🎮 How leveling works

- EXP needed for the next level = `80 + level × 20`
- Each daily goal you complete: **+15 EXP** and **+1** to its stat
- Full daily clear: **+60 EXP**, **+3 points**, **+100 gold**
- Each level up: **+3 points**
- Ranks: **E** (1–9) · **D** (10–19) · **C** (20–34) · **B** (35–49) · **A** (50–74) · **S** (75+)

## 🛠 Tech

- Vanilla HTML / CSS / JS with no build step and no dependencies
- Canvas particle background and Web Audio sound effects
- `localStorage` for saves and a service worker for offline use

## 📁 Files

```
index.html     → layout and screens
style.css      → glowing "System window" theme
app.js         → game logic (XP, quests, penalties, titles, rendering)
sw.js          → offline cache
manifest.json  → installable app config
icon.svg       → app icon
```

---

*Fan-inspired project. Not affiliated with any anime, webtoon or publisher. Built to help you get stronger every day.* ⚔️
