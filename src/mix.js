// How loud the music is, and how many are playing, moment by moment. The rule of the house: it is there to be noticed when it stops.
import { clamp, lerp } from './util.js';
// For each piece: how loud it comes out of the orchestra on its own (LUFS, measured), how loud it should sit when nothing much is happening, how loud at its
// busiest, and how many of the players are wanted while things are calm (1 = all of them)
export const MIX = {
  title:    [-18.4, -25, -25, 1],
  home:     [-16.4, -31, -27, .55],
  hollow:   [-16.6, -31, -28, .62],
  ride:     [-13.9, -28, -23.5, .75],
  field:    [-14.9, -23, -21.5, 1],
  fieldall: [-12.4, -20, -19, 1],
  beside:   [-21.7, -29, -28, 1],
  rain:     [-17.2, -29, -26, .62],
  mop:      [-13.5, -23, -21, 1],
  sky:      [-15.7, -26, -21.5, .7],
  storm:    [-13.5, -26, -22.5, .8],
  ferry:    [-17.7, -27, -21.5, .8],
  lull:     [-19.7, -31, -29, 1],
  alone:    [-26.9, -34, -33, 1],
  hush:     [-16.7, -32, -30, .7],
  moth:     [-17.8, -20.5, -19, 1],
  wither:   [-11.2, -20.5, -19, 1],
  barren:   [-17.5, -30.5, -30, 1],
  daybreak: [-11.5, -20, -19, 1],
  glide:    [-12.6, -22.5, -20.5, 1],
  mothrun:  [-17.6, -22, -19.5, 1],
  within:   [-19.2, -31, -29, 1],
  creep:    [-17.3, -26, -24, 1],
  creepbig: [-13.8, -23.5, -22, 1],
  lanterns: [-18.4, -22, -20, 1],
  soar:     [-12.0, -20, -18.5, 1],
  dawn:     [-12.9, -26, -22.5, .8],
};
// st: is anyone talking, is it a scene or play, how fast are we going. In play a voice needs more room than in a scene written round the music
export function bed(A, st) {
  const M = MIX[A.piece] || MIX.home, live = clamp(Math.max(A.m.live, st.speed || 0)), e = st.cut ? .55 : live; let db = lerp(M[1], M[2], e) - M[0]; db += 2.5; if (st.talk) db -= st.cut ? 2.5 : 4.5; if (st.menu) db -= 4;
  return { k: 10 ** (db / 20), d: st.cut || st.title ? 1 : lerp(M[3], 1, clamp(live * 1.5)) };
}

// And where every other sound sits. Each kind belongs somewhere: [how loud it comes out on its own (loudest 0.4 s, measured), how loud it should be next to
// this music, how much of the orchestra's room is on it, how far the music leans back for it (dB) and for how long]
const F = .10, H = .16, A = .24, B = .30, SEATS = {
  // Under her feet and out in the grass
  step: [-50, -42, F], grass: [-40.6, -38, F], pat: [-52.5, -42, F], skitter: [-54.2, -42, F], thrash: [-28.3, -27, H], patter: [-36.5, -37, F], stones: [-51.9, -41, F], creak: [-41, -37, H], leaves: [-38.6, -31, H], drops: [-37, -34, H], mill: [-36.6, -36, H],
  // In her hands
  jump: [-51.9, -41, F], land: [-53.1, -42, F], open: [-41.7, -34, H], close: [-47.4, -37, H], latch: [-43.5, -38, H], push: [-46.8, -38, F], prick: [-38.9, -33, F], pop: [-32.2, -29, H], whoosh: [-40.2, -36, H], boing: [-38.1, -33, H], curl: [-35.1, -32, H], flutter: [-44.5, -37, F], squish: [-35.6, -31, F], sip: [-50.8, -42, F], shed: [-43.7, -37, H], stamp: [-35.3, -31, F], stampbig: [-31, -27, H], sprout: [-37.7, -34, A], bad: [-37.7, -32, H], ui: [-51.8, -46, 0], douse: [-34.2, -32, H],
  // Small creatures
  peep: [-40.2, -37, A], frog: [-31.1, -32, H], bird: [-43.4, -42, A], lark: [-45.4, -43, A], cricket: [-50, -48, F], hiss: [-43.2, -35, H],
  // Things that are nearly music
  collect: [-22.1, -26, A], ting: [-27.1, -27, A], seed: [-23.2, -26.5, A], pad: [-14.1, -23, A], bloom: [-28, -28, A], bounce: [-28.8, -29, H], spring: [-17, -24, A], clock: [-24, -28, A], chime: [-18.7, -22, B, 3, 1], bell: [-22.5, -25, B, 2, .8], ding: [-16.7, -17, B, 5, 1], tune: [-24.5, -25, B], ray: [-27.4, -28, B], cloud: [-30.0, -29, A], hum: [-18.1, -24, A, 3, 1],
  good: [-12.3, -21.5, B, 3, .6], big: [-10, -18, B, 5, 1], gong: [-17, -21, B, 3, 1.2], windback: [-17.4, -19.5, B, 10, 4.4], rainback: [-23, -22, B, 10, 5.5], skyback: [-14.7, -18.5, B, 10, 6],
  // The valley, going and coming back
  drink: [-18.9, -21.5, H, 3, 3], wither: [-37.5, -28, H], unfold: [-19.6, -25, A], regrow: [-18.1, -21.5, A, 2, 1.5], leafout: [-35.8, -28, A], fill: [-34.1, -27, A],
  // Voices
  gasp: [-41.1, -32, H], chatter: [-42.4, -36, F], sigh: [-40.7, -36, H], breath: [-39.1, -35, H], sniff: [-45.3, -38, F], shock: [-10.8, -18, H, 9, .7], whistle: [-14.3, -22.5, F], blip: [-40, -40, 0], heart: [-28.8, -28, 0], moth: [-14.2, -17, B, 4, 1.6], morrow: [-26.5, -24.5, A, 2, .8],
  // Water
  splash: [-32.2, -30, H], stroke: [-41.3, -36, F], skip: [-19.8, -25, A], fins: [-34.6, -32, H], newtup: [-30.5, -29, H], spout: [-29.8, -29, H], bigsplash: [-24.2, -23.5, H, 2, .3], surge: [-33.7, -31, H], rear: [-12.5, -18, B, 3, 1], breaker: [-17.8, -19, B, 3, .6], whale: [-24.7, -23, B, 4, 2.4], ferry: [-19.2, -22, B, 3, 1.2],
  // Weather, and the very big
  gust: [-28.2, -27, H], gale: [-28.2, -26, H], beat: [-27.3, -25, H], flap: [-40, -35, F], smash: [-18, -20, B, 4, .4], through: [-14, -20, B, 5, .7], thunder: [-9.3, -15, B, 4, .6],
  // Osk
  'osk:yawn': [-10.3, -16, A, 6, 3.4], 'osk:yawnS': [-12.9, -20, A, 3, 1.6], 'osk:growl': [-19.2, -24, H], 'osk:low': [-20.5, -26, H], 'osk:purr': [-19.3, -26, F], 'osk:hm': [-15.5, -24, H], 'osk:ask': [-14.9, -23.5, H], 'osk:chuff': [-17.6, -25, H], 'osk:joy': [-12.7, -20, A, 2, .8], 'osk:song': [-11.8, -20.5, A, 2, 3.2], 'osk:grunt': [-19.3, -25, H], 'osk:heave': [-17.6, -23, H], 'osk:yelp': [-18.2, -22, H], 'osk:whine': [-18.5, -25, A], 'osk:oh': [-15.6, -23, H], 'osk:sigh': [-22.6, -27, H], 'osk:huff': [-28.5, -29, F], 'osk:pant': [-34.8, -35, F], 'osk:snore': [-22.7, -29, H], 'osk:roar': [-11.1, -14, B, 8, 1.8], 'osk:name': [-13.4, -20, A, 4, 1.2],
};
const SPEAKS = /^(osk|morrow|gasp|hum|sigh|breath|whistle|shock|blip|moth)/;
export function seat(k) { const s = SEATS[k] || [0, 0, .12]; return { g: 10 ** (clamp(s[1] - s[0], -12, 11) / 20), air: s[2] || 0, dip: s[3] || 0, hold: s[4] || 0, talk: SPEAKS.test(k) }; }
