// ================================================
// SENPAI_BRY WEBSITE SCRIPT
// Builds the weekly schedule and runs the countdown.
// ================================================

// ----- 1. YOUR SCHEDULE -----
// This is the only part to edit when your stream times change.
// Hours use the 24-hour clock in Eastern time: 8 is 8 AM, 14 is 2 PM, 19 is 7 PM.
const early   = { name: "Early Grind",    start: 8,  end: 10 };
const main    = { name: "Main Stream",    start: 14, end: 17 };
const evening = { name: "Evening Stream", start: 19, end: 22 };
const chill   = { name: "Weekend Chill",  start: 8,  end: 10 };
const party   = { name: "Weekend Event",  start: 14, end: 17 };

// The week starts on Sunday because JavaScript counts days that way.
const schedule = [
  { day: "Sunday",    streams: [chill, party] },
  { day: "Monday",    streams: [early, main] },
  { day: "Tuesday",   streams: [evening] },
  { day: "Wednesday", streams: [early, main] },
  { day: "Thursday",  streams: [evening] },
  { day: "Friday",    streams: [early, main] },
  { day: "Saturday",  streams: [chill, party] },
];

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
    weekday: "long", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date()).forEach(p => { parts[p.type] = p.value; });

  return {
    day: schedule.findIndex(d => d.day === parts.weekday),
    seconds: parts.hour * 3600 + parts.minute * 60 + Number(parts.second),
  };
}

// ----- 3. BUILD THE SCHEDULE -----
const week = document.getElementById("week");
week.innerHTML = schedule.map(d => `
  <div class="day">
    <h3>${d.day.slice(0, 3)}</h3>
    ${d.streams.map(s => `<p><strong>${niceHour(s.start)} to ${niceHour(s.end)}</strong>${s.name}</p>`).join("")}
  </div>`).join("");

// ----- 4. THE COUNTDOWN -----
const DAY = 24 * 60 * 60;   // seconds in one day

function updateCountdown() {
  const now = easternNow();

  // Highlight today's column
  [...week.children].forEach((box, i) => box.classList.toggle("today", i === now.day));

  // Look at today first, then each following day, until we find a stream
  for (let ahead = 0; ahead <= 7; ahead++) {
    const d = schedule[(now.day + ahead) % 7];
    for (const s of d.streams) {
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
