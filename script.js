// ================================================
// SENPAI_BRY WEBSITE SCRIPT
// Builds the weekly schedule and runs the countdown.
// ================================================

// ----- 1. YOUR SCHEDULE -----
// This is the only part to edit when your stream times change.
// Hours use the 24-hour clock in Eastern time: 8 is 8 AM, 14 is 2 PM, 19 is 7 PM.
const main    = { name: "Main Stream",    start: 14, end: 17 };
const weekend = { name: "Weekend Event",  start: 14, end: 17 };
const evening = { name: "Evening Stream", start: 19, end: 22 };

// The week starts on Sunday because JavaScript counts days that way.
// Empty brackets mean a day off. To add a stream, put its name inside.
const schedule = [
  { day: "Sunday",    streams: [] },
  { day: "Monday",    streams: [] },
  { day: "Tuesday",   streams: [main, evening] },
  { day: "Wednesday", streams: [] },
  { day: "Thursday",  streams: [main, evening] },
  { day: "Friday",    streams: [] },
  { day: "Saturday",  streams: [weekend, evening] },
];

// One-day specials. On that date, these streams replace the regular ones.
// Write the date as year-month-day. Old dates are ignored, so you can leave them here.
const specials = {
  "2026-12-31": {
    title: "New Year's Eve",
    streams: [
      { name: "Arma Reforger", start: 7,  end: 10 },
      { name: "Apex Legends",  start: 14, end: 17 },
      { name: "Arma Reforger", start: 19, end: 22 },
    ],
  },
};

// ----- 2. SMALL HELPERS -----

// 14 becomes "2 PM"
function niceHour(hour) {
  return (hour % 12 || 12) + (hour < 12 ? " AM" : " PM");
}

// What day and time is it in Eastern time, wherever the visitor lives?
function easternNow() {
  const parts = {};
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", hourCycle: "h23",
    weekday: "long", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date()).forEach(p => { parts[p.type] = p.value; });

  return {
    day: schedule.findIndex(d => d.day === parts.weekday),
    // Today's date, plus any number of days, written like "2026-12-31"
    dateIn: days => new Date(Date.UTC(parts.year, parts.month - 1, Number(parts.day) + days)).toISOString().slice(0, 10),
    seconds: parts.hour * 3600 + parts.minute * 60 + Number(parts.second),
  };
}

// ----- 3. BUILD THE SCHEDULE -----
const week = document.getElementById("week");
// Only days with a stream get a card
week.innerHTML = schedule.filter(d => d.streams.length).map(d => `
  <div class="day" data-day="${d.day}">
    <h3>${d.day}</h3>
    ${d.streams.map(s => `<p><strong>${niceHour(s.start)} to ${niceHour(s.end)}</strong>${s.name}</p>`).join("")}
  </div>`).join("");

// ----- 4. THE COUNTDOWN -----
const DAY = 24 * 60 * 60;   // seconds in one day

let live = null;   // filled in by checkLive() in part 6 while the stream is on

function updateCountdown() {
  const now = easternNow();

  // Highlight today's card
  [...week.children].forEach(box => box.classList.toggle("today", box.dataset.day === schedule[now.day].day));

  // Announce a special if one is coming up in the next week
  let news = "";
  for (let ahead = 0; ahead < 7 && !news; ahead++) {
    const special = specials[now.dateIn(ahead)];
    if (!special || (ahead === 0 && now.seconds >= special.streams.at(-1).end * 3600)) continue;
    const dayName = ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : schedule[(now.day + ahead) % 7].day;
    news = `${special.title}, ${dayName}: ${special.streams.map(s => `${s.name} ${niceHour(s.start)} to ${niceHour(s.end)}`).join(", ")}.`;
  }
  const newsBox = document.getElementById("special");
  newsBox.textContent = news;
  newsBox.hidden = !news;

  // If Twitch says the stream is on, show that instead of a countdown
  if (live) {
    show("Live right now", live.game, "Streaming for " + live.time);
    return;
  }

  // Look at today first, then each following day, until we find a stream
  for (let ahead = 0; ahead <= 7; ahead++) {
    const d = schedule[(now.day + ahead) % 7];
    for (const s of specials[now.dateIn(ahead)]?.streams || d.streams) {
      const startsIn = ahead * DAY + s.start * 3600 - now.seconds;
      const endsIn   = ahead * DAY + s.end   * 3600 - now.seconds;
      if (endsIn <= 0) continue;            // already over, check the next one

      if (startsIn <= 0) {
        show("On the schedule right now", s.name, "Until " + niceHour(s.end) + " Eastern");
      } else {
        const h = Math.floor(startsIn / 3600);
        const m = Math.floor(startsIn % 3600 / 60);
        const sec = startsIn % 60;
        const dayName = ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : d.day;
        show("Next stream in", `${h}h ${m}m ${sec}s`, `${s.name}, ${dayName} at ${niceHour(s.start)} Eastern`);
      }
      return;                               // found it, so stop looking
    }
  }
}

// Put three lines of text into the countdown box
function show(label, clock, when) {
  document.getElementById("next-label").textContent = label;
  document.getElementById("next-clock").textContent = clock;
  document.getElementById("next-when").textContent = when;
}

updateCountdown();                    // run once right away
setInterval(updateCountdown, 1000);   // then again every second

// ----- 5. THE WATCH SECTION -----
// Each button holds a clip's code. An empty code means "show the live channel".
// Twitch asks every site to say its own address, which is the "parent" part.
const player = document.getElementById("player");
const clipButtons = document.querySelectorAll(".clips button");

clipButtons.forEach(button => button.addEventListener("click", () => {
  const clip = button.dataset.clip;
  const parent = "parent=" + (location.hostname || "senpai-bry.github.io");
  player.src = clip
    ? `https://clips.twitch.tv/embed?clip=${clip}&${parent}&autoplay=true`
    : `https://player.twitch.tv/?channel=senpai_bry&${parent}&autoplay=false`;
  clipButtons.forEach(b => b.setAttribute("aria-pressed", b === button));
}));

// ----- 6. AM I LIVE? -----
// Asks DecAPI, a free Twitch helper, once a minute. Nobody has to switch this on.
// If DecAPI is down, the page just keeps showing the normal countdown.
async function ask(what) {
  const answer = await fetch(`https://decapi.me/twitch/${what}/senpai_bry`);
  return answer.ok ? (await answer.text()).trim() : "";
}

async function checkLive() {
  try {
    const uptime = await ask("uptime");                  // "1 hour, 16 minutes, 3 seconds" or "senpai_bry is offline"
    if (/^\d+ (day|hour|minute|second)/.test(uptime)) {
      const game = await ask("game");
      live = { game: game.length > 1 && game.length < 60 ? game : "On Twitch", time: uptime.replace(/, \d+ seconds?$/, "") };
    } else {
      live = null;
    }
  } catch {
    live = null;
  }
  document.getElementById("next").classList.toggle("live", Boolean(live));
  document.getElementById("watch-button").textContent = live ? "Watch Me Live" : "Watch on Twitch";
  updateCountdown();
}

checkLive();
setInterval(checkLive, 60 * 1000);
