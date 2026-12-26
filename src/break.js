// A break, if you want one: choose 3, 5 or 10 minutes before you step onto the sand. Nothing counts down on screen.
// The whole day is paced so the sun sets just as your time is up; then a singing bowl sounds, and the sunset waits
// until you are ready to go. Nobody is sent away.
const SUNSET = 18.9, FASTEST = 10 / 60; // hours of island time per second; quicker than this and the sky starts to race

export function buildBreak(sea, sky) {
  let total = 0, left = 0, state = 'free', after = 0, told = false; // free, on, done
  const words = { 3: 'three', 5: 'five', 10: 'ten' };
  return {
    get state() { return state; }, get left() { return left; },
    set(min) { total = min; left = min * 60; state = min ? 'on' : 'free'; told = false; sea.pace = null; },
    // Skipping ahead in the day after your break lets the sunset go, and time passes as usual again
    release() { if (state === 'done') { state = 'free'; sea.pace = null; } },
    // For the pause screen only
    status() {
      if (state === 'done') return 'Your break is over. Stay a little longer if you like.';
      if (state !== 'on') return '';
      const m = Math.round(left / 60); return m < 1 ? 'Less than a minute of your break left.' : `About ${m} ${m === 1 ? 'minute' : 'minutes'} of your break left.`;
    },
    update(dt, audio, say, quiet, touch) { // dt: real seconds on the island; quiet: no caption on screen now
      if (state === 'on') {
        const before = left; left = Math.max(0, left - dt);
        if (left > 0) {
          // Steer towards sunset, today's or tomorrow's, whichever is closest to the usual pace of the day
          const h = (SUNSET - sea.hour + 24) % 24, a = h / left, b = (h + 24) / left, r = Math.abs(a - sea.usual) <= Math.abs(b - sea.usual) ? a : b;
          sea.pace = r <= FASTEST ? r : sea.usual * .3; // too late to get there gently (you skipped ahead): linger where you are
        }
        if (before > 75 && left <= 75) sky.set('fair'); // a clear sky to end on
        if (!told && left < 40 && quiet && sea.time === 2) { told = true; say('The light is turning gold.', 5); }
        if (left === 0) {
          state = 'done'; after = 0; sea.pace = .1 / 60; sky.set('fair'); audio.bowl();
          say(`Those were your ${words[total]} minutes. One more slow breath, and take a little of this with you.`, 11);
        }
      } else if (state === 'done') {
        const was = after; after += dt;
        if (was < 13 && after >= 13) { audio.bowl(.6); say(touch ? 'Whenever you are ready, tap Pause and go gently.' : 'Whenever you are ready, press Esc and go gently.', 8); }
      }
    },
  };
}
