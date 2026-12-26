// Letters from the sea: now and then a bottle comes in on the waves near where you are, bobs its way to the beach and
// waits on the sand, with a kind note or a small question inside. There is always another one, some time later.
import { V3, A0, at, ground, shore, waveH, clamp, lerp, sm } from './core.js';
import { floorAt } from './collide.js';
import { bottleMesh, spots } from './land.js';

const NOTES = [
  'Whoever you are: I hope somebody made you laugh today. If not, there is still time.',
  'Drop your shoulders. There. They were up again, weren’t they?',
  'What is one small thing that went well this week?',
  'You do not have to earn your rest.',
  'I counted the waves for an hour. I lost count. It was a very good hour.',
  'Think of someone who is always glad to see you. They are out there right now, being glad.',
  'Name three things you can hear. Take your time, the sea will go first.',
  'The tide goes out every day and nobody calls it lazy.',
  'What would you do today if nobody needed anything from you?',
  'It is allowed to be good enough.',
  'Unclench your jaw. Breathe out a little longer than you breathed in. That is the whole letter.',
  'Somewhere a cat is asleep in the sun. I thought you should know.',
  'When did you last look at the sky for no reason? Now would be a fine time.',
  'You have got through every difficult day so far. All of them.',
  'What are you looking forward to? It may be small. Small counts.',
  'I had some advice for you, but the crabs ate it. You will be fine.',
  'Be as patient with yourself as you would be with a friend.',
  'Which smell takes you straight back to being a child?',
  'Nothing in this bottle needs an answer.',
  'Someone once waited all day for good weather, and then noticed it was already good.',
];
const START = 16, REST = -2.6, DRIFT = 42; // metres from the waterline, and seconds on the way

export function buildLetters(scene) {
  const b = bottleMesh(), pos = b.position, order = NOTES.map((n) => [Math.random(), n]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  b.visible = false; b.scale.setScalar(.95); scene.add(b); spots.letter = pos;
  let state = 'none', wait = 45, a = 0, T = 0, k = 0, tilt = .5, told = false, gone = 0, turn = 0;
  const clear = (q) => { if (Math.abs(q - A0 - .22) < .07) return false; for (let s = START; s >= REST; s -= .8) { const [x, z] = at(q, s), g = ground(x, z); if (floorAt(x, z, 60) - g > .05 || (s > 3 && g > -.15)) return false; } return true; }; // no jetty, rocks or sandbar in the way
  return {
    pos, get state() { return state; }, come() { wait = 0; },
    things: [{
      label: 'Read the letter', get pos() { return state === 'rest' ? pos : null; }, r: 2.2,
      act: (x) => { x.note(order[k++ % order.length]); x.audio.sow(); x.find('A letter from the sea'); state = 'read'; T = 0; wait = 110 + Math.random() * 80; },
    }],
    update(dt, t, P, under, playing, say) {
      if (state === 'none') {
        if (!playing || under || Math.abs(shore(P.pos.x, P.pos.z) + 6) > 24) return; if ((wait -= dt) > 0) return;
        const me = Math.atan2(P.pos.z, P.pos.x); for (let i = 0; i < 12; i++) { const q = me + (Math.random() < .5 ? -1 : 1) * (.05 + Math.random() * .12); if (clear(q)) { a = q; state = 'drift'; T = 0; tilt = .5; turn = Math.random() * 6; b.visible = true; b.scale.setScalar(.001); break; } }
        if (state === 'none') wait = 8; return;
      }
      T += dt; const d = P.pos.distanceTo(pos);
      if (state === 'read') { b.scale.setScalar(.95 * clamp(1 - T * 2.5)); if (T > .5) { b.visible = false; state = 'none'; } return; } // into your pocket
      const f = clamp(T / DRIFT), s = lerp(START, REST, f) + Math.sin(t * .7) * .5 * (1 - f), [x, z] = at(a, s), g = ground(x, z), w = waveH(x, z, t), lie = sm(.12, -.02, w - g); // on the sand it lies down
      pos.set(x, Math.max(g + .075, w - .06), z); tilt = lerp(tilt, lie > .5 ? 1.42 : .5 + .22 * Math.sin(t * 1.9), 1 - Math.exp(-dt * 3)); if (f < 1) turn += dt * .12;
      b.rotation.set(Math.sin(t * 1.4) * .16 * (1 - lie), turn, tilt); b.scale.setScalar(.95 * clamp(T / 2));
      if (state === 'drift' && f === 1) state = 'rest';
      if (!told && !under && f > .75 && d < 26) { told = true; say('Something glints at the waterline. A bottle, with a letter in it.', 5); }
      gone = d > 75 ? gone + dt : 0; if (gone > 40) { gone = 0; b.visible = false; state = 'none'; wait = 15; } // you walked on; it will find you there
    },
  };
}
