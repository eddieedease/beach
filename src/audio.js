// Everything you hear is synthesised here: no samples.
import { breaker, clamp, shore, lerp } from './core.js';
export function makeAudio() {
  let washG, washF, washH, washV = 0, fizzV = 0, rainG, rainF, roofG, c, master, sea, seaF, hiss, wind, under, tone, muted = false, slideG, slideF, slideV = 0, fallG, fallF, fallH, brookG, brookF, roarV = 0, brookV = 0, rakeG, rakeV = 0, showG, showV = 0, rustG, rustV = 0, humG, humV = 0, gull = 6, crick = 0, nb, tune = false, beat = 0, bar = 0;
  const PENTA = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
  const pluck = (f, vol, delay = 0) => { blip(f, f * 1.0005, 1.5, vol, 'sine', delay); blip(f * 3, f * 3, .25, vol * .22, 'sine', delay); };
  const noise = (sec, brown) => { const b = c.createBuffer(2, c.sampleRate * sec, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; d[i] = brown ? (l = (l + .02 * w) / 1.02) * 3.5 : w; } } return b; };
  const loop = (buf, type, f, q = .5) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(tone); s.start(); return [g, fl]; };
  const blip = (f0, f1, dur, vol, type = 'sine', delay = 0) => { const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .2); g.gain.exponentialRampToValueAtTime(.0001, t + dur); p.pan.value = Math.random() * 1.4 - .7; o.connect(g).connect(p).connect(tone); o.start(t); o.stop(t + dur + .05); };
  const puff = (f, dur, vol, type = 'bandpass') => { if (!c) return; const t = c.currentTime, s = c.createBufferSource(); s.buffer = nb; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = .8; const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(tone); s.start(t, Math.random() * 2, dur + .1); };
  return {
    start() { if (c) return c.resume(); c = new AudioContext(); master = c.createGain(); master.gain.value = 0; tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000; tone.connect(master).connect(c.destination); nb = noise(4); const br = noise(7, true); [sea, seaF] = loop(br, 'lowpass', 600); [hiss] = loop(nb, 'bandpass', 3200, .4); [wind] = loop(br, 'bandpass', 320, .7); [under] = loop(br, 'lowpass', 130); [rainG, rainF] = loop(nb, 'bandpass', 5200, .25); [roofG] = loop(nb, 'lowpass', 900, .4); [slideG, slideF] = loop(nb, 'bandpass', 900, .6); [fallG, fallF] = loop(br, 'lowpass', 700, .5); [fallH] = loop(nb, 'bandpass', 2300, .45); [brookG, brookF] = loop(nb, 'bandpass', 1700, 1.4); [showG] = loop(nb, 'bandpass', 3000, .4); { const o = c.createOscillator(), f = c.createBiquadFilter(); humG = c.createGain(); humG.gain.value = 0; o.type = 'sawtooth'; o.frequency.value = 58; f.type = 'lowpass'; f.frequency.value = 260; o.connect(f).connect(humG).connect(tone); o.start(); } [rustG] = loop(nb, 'highpass', 4200, .3); [rakeG] = loop(nb, 'bandpass', 2100, .55); [washG, washF] = loop(br, 'lowpass', 420, .6); [washH] = loop(nb, 'highpass', 3200, .4); },
    pause() { c?.suspend(); }, toggle() { return muted = !muted; },
    step(wet) { wet ? puff(900, .28, .11) : puff(1500 + Math.random() * 500, .16, .045); }, splash(v = 1) { puff(700, .9, .4 * v, 'lowpass'); puff(2600, .6, .13 * v); },
    bubbles() { if (c) for (let i = 0; i < 7; i++) blip(260 + Math.random() * 300, 620 + Math.random() * 700, .09, .035, 'sine', i * .07 + Math.random() * .06); },
    note(i) { if (c) { pluck(PENTA[i], .075); pluck(PENTA[i] * 2, .02, .06); } }, music(on) { tune = on; beat = 0; },
    lantern() { puff(420, 1.4, .1, 'lowpass'); if (c) [392, 523.25, 783.99].forEach((f, i) => pluck(f, .035, .25 + i * .22)); },
    munch() { puff(1900, .12, .06); if (c) [659.25, 880].forEach((f, i) => pluck(f, .025, .1 + i * .1)); }, sow() { puff(3400, .3, .035); if (c) for (let i = 0; i < 4; i++) pluck(PENTA[4 + Math.floor(Math.random() * 6)], .028, .15 + i * .13); },
    slide(v) { slideV = v; }, rake(v) { rakeV = v; }, shower(v) { showV = v; }, rustle(v) { rustV = v; },
    paddle(v = 1) { puff(650, .55, .09 * v, 'lowpass'); puff(1700, .3, .02 * v); if (c) for (let i = 0; i < 3; i++) { const f = 700 + Math.random() * 500; blip(f, f * 1.35, .06, .012 * v, 'sine', .25 + i * .11 + Math.random() * .06); } }, // a blade through calm water, and what drips off it
    frog(i, v = 1) { if (c) { const f = [310, 365, 265, 420, 340, 290, 395][i % 7], n = i % 3 === 1 ? 2 : 1; for (let k = 0; k < n; k++) for (let j = 0; j < 7; j++) blip(f * (1 + j * .02), f * (1.12 + j * .02), .035, .02 * v * Math.sin((j + 1) / 8 * Math.PI), 'triangle', k * .34 + j * .026); } }, // one croak: a quick run of soft pulses
    drip(i) { if (c) [0, .29, .61].forEach((d, k) => { const f = PENTA[4 + i % 6] * 1.5; blip(f * 1.25, f, .32, .035 * .42 ** k, 'sine', d); }); }, // a drop falling in a cave, and its echoes
    bamboo(i, v = 1, d = 0) { if (c) { const f = PENTA[i % 10] * 1.02; blip(f, f * .995, .34, .05 * v, 'triangle', d); blip(f * 2.76, f * 2.7, .07, .022 * v, 'sine', d); } }, // hollow bamboo tubes touching
    creak(v = 1) { if (c) { const f = 120 + Math.random() * 90, n = 5 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) blip(f * (1 + i * .025), f * (1.05 + i * .025), .06, .02 * v, 'triangle', i * (.05 + Math.random() * .025)); } },
    crunch(v = 1) { for (let i = 0; i < 3; i++) setTimeout(() => { puff(480 + Math.random() * 300, .05, .5 * v, 'bandpass'); puff(300, .04, .4 * v, 'lowpass'); }, i * (70 + Math.random() * 60)); }, // wooden teeth through dry sand
    breath(rumble, fizz) { washV = rumble; fizzV = fizz; }, // the slow wash at the breathing log
    huff(v = 1) { puff(380, .7, .12 * v, 'lowpass'); puff(900, .4, .05 * v); }, // a dugong breathing at the surface
    clack(v = 1) { puff(2600, .05, .14 * v); puff(1200, .09, .09 * v, 'lowpass'); }, // stone settling on stone
    falls(roar, brook) { roarV = roar; brookV = brook; }, // the waterfall and its streams // rushing water while you ride the slide
    blow() { puff(1100, 1.8, .16); },
    purr() { if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), d = c.createGain(), v = c.createGain(); s.buffer = nb; s.loop = true; f.type = 'lowpass'; f.frequency.value = 260; o.frequency.value = 23; d.gain.value = .5; g.gain.value = .5; v.gain.setValueAtTime(0, t); for (let i = 0; i < 4; i++) { v.gain.linearRampToValueAtTime(.55, t + i * 1.1 + .5); v.gain.linearRampToValueAtTime(.12, t + i * 1.1 + 1.1); } v.gain.linearRampToValueAtTime(0, t + 4.8); o.connect(d).connect(g.gain); s.connect(f).connect(g).connect(v).connect(tone); s.start(t); o.start(t); s.stop(t + 5); o.stop(t + 5); },
    whale(vol) { if (c) [[170, 310, 2.2, 0], [310, 205, 2.6, 1.9], [240, 390, 1.6, 4.6], [390, 180, 3, 6]].forEach(([a, b, d, w]) => { blip(a, b, d, .13 * vol, 'sine', w); blip(a * 1.5, b * 1.5, d, .03 * vol, 'sine', w + .05); }); },
    // A singing bowl: each partial is two tones a hair apart, so it shimmers as it fades. Past the underwater filter, so you hear it when diving
    bowl(v = 1) {
      if (!c) return; const t = c.currentTime + .05;
      for (const [r, vol, dur] of [[1, .15, 11], [2.71, .06, 7.5], [5.15, .02, 4], [8.2, .006, 2]]) for (const d of [-.45, .45]) {
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 196 * r + d * Math.sqrt(r);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v * .5, t + .03); g.gain.exponentialRampToValueAtTime(.00005, t + dur);
        o.connect(g).connect(master); o.start(t); o.stop(t + dur + .1);
      }
    },
    shipbell() { // bronze, under water: a clear strike that takes its time
      if (!c) return; const t = c.currentTime + .02;
      for (const [r, vol, dur] of [[.5, .05, 6], [1, .11, 7], [1.19, .05, 4.5], [1.5, .03, 3], [2, .04, 3.5], [2.74, .015, 1.6]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 415 * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .7, t + .008); g.gain.exponentialRampToValueAtTime(.00005, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .1); }
    },
    parrot(v = 1) { if (c) { const n = 2 + Math.floor(Math.random() * 3); let d = 0; for (let i = 0; i < n; i++) { const f = 620 + Math.random() * 520, l = .07 + Math.random() * .1; blip(f, f * (Math.random() < .5 ? 1.35 : .72), l, .02 * v, 'triangle', d); blip(f * 2.02, f * 1.6, l * .8, .005 * v, 'sawtooth', d); d += l + .05 + Math.random() * .12; } } }, // talking to itself
    hum(v) { humV = v; }, gecko(v = 1) { if (c) for (let i = 0; i < 5; i++) blip(2300, 1700, .04, .009 * v, 'triangle', i * .13); },
    pipe(i, v = 1, long = 1) { if (c && v > .01) { const f = [98, 130.81, 146.83, 164.81, 196, 220, 261.63, 293.66, 329.63][i], d = 3.6 * long; blip(f, f * .997, d, .075 * v); blip(f * 1.004, f, d * .9, .03 * v); blip(f * 2, f * 1.995, d * .7, .016 * v, 'triangle'); puff(f * 3, d * .6, .05 * v); } }, // air sighing through a long bamboo pipe
    flap(v = 1) { puff(520 + Math.random() * 300, .09, .05 * v, 'lowpass'); puff(1500, .06, .012 * v); }, // cloth snapping in the wind
    peep(n = 1) { if (c) for (let i = 0; i < n; i++) { const f = 3300 + Math.random() * 500; blip(f, f * .86, .07, .011, 'sine', i * .13 + Math.random() * .06); } },
    chime() { if (c) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(f, f * 1.001, 1.8, .035, 'sine', i * .11)); },
    update(dt, t, p, isUnder, night, quiet, player, rain = 0, roof = false, gust = .3) {
      if (!c || c.state !== 'running') return; const now = c.currentTime, set = (a, v, k = .15) => a.setTargetAtTime(v, now, k), s = shore(p.x, p.z), near = clamp(1 - Math.abs(s - 3) / 85, .14), b = breaker(p.x, p.z, 7, t), wash = breaker(p.x, p.z, 1, t - .8);
      set(master.gain, muted ? 0 : quiet ? .35 : .85, .4); set(tone.frequency, isUnder ? 420 : 18000, .08); set(sea.gain, near * (.32 + .75 * b)); set(seaF.frequency, 380 + 900 * b); set(hiss.gain, near * (.006 + .055 * wash)); set(rainG.gain, rain * (roof ? .035 : .085), .6); set(rainF.frequency, roof ? 2600 : 5200, .4); set(roofG.gain, rain * (roof ? .16 : .04), .6); set(wind.gain, .03 + gust * .15 + .05 * Math.sin(t * .23) + (p.y > 9 ? .09 : 0)); set(under.gain, isUnder ? 1.1 : 0); set(slideG.gain, slideV * .5, .1); set(slideF.frequency, 600 + slideV * 1100, .1);
      set(showG.gain, showV * .11, .15); set(rustG.gain, rustV * .035, .4); set(humG.gain, humV * .05, .08); set(rakeG.gain, rakeV * .05 * (.8 + .2 * Math.sin(t * 31)), .06); set(washG.gain, washV * .5, .25); set(washF.frequency, 300 + washV * 500, .25); set(washH.gain, fizzV * (.05 + .03 * Math.sin(t * 9) * Math.sin(t * 13.7)), .1); set(fallG.gain, roarV * 1.1, .3); set(fallF.frequency, 500 + roarV * 900, .3); set(fallH.gain, roarV * .16, .3); set(brookG.gain, brookV * .09 * (.55 + .45 * Math.sin(t * 2.3) * Math.sin(t * 5.1 + 1)), .05); set(brookF.frequency, 1500 + 600 * Math.sin(t * 3.7) * Math.sin(t * 1.3), .05);
      if (tune && !quiet && (beat -= dt) < 0) { // a lazy kalimba, softer as you walk away
        beat = .36; bar = (bar + 1) % 32; const v = clamp(1 - Math.hypot(p.x - player.x, p.y - player.y, p.z - player.z) / 42) ** 1.6, root = [130.81, 110, 87.31, 98][bar >> 3];
        if (v > .01) { if (bar % 8 === 0) { blip(root, root, 2.8, .07 * v, 'triangle'); blip(root * 1.5, root * 1.5, 2.6, .028 * v, 'triangle', .02); } if (bar % 8 === 4) blip(root * 2, root * 2, 1.2, .03 * v, 'triangle'); if (bar % 2 === 0 ? Math.random() < .72 : Math.random() < .28) pluck(PENTA[clamp(Math.round(4 + 3.5 * Math.sin(bar * .55) + Math.random() * 3 - 1.5), 0, 9)], .06 * v); }
      }
      if ((gull -= dt) < 0) { gull = 7 + Math.random() * 16; if (!isUnder && night < .4) { const n = 2 + Math.floor(Math.random() * 4), f = 1150 + Math.random() * 350; for (let i = 0; i < n; i++) blip(f * 1.25, f * .78, .3, .016, 'triangle', i * .37); } }
      if ((crick -= dt) < 0) { crick = .55 + Math.random() * .5; if (night > .5 && !isUnder && s < 0) for (let i = 0; i < 3; i++) blip(4300, 4250, .045, .008 * lerp(.4, 1, clamp(-s / 30)), 'sine', i * .065); }
    },
  };
}
