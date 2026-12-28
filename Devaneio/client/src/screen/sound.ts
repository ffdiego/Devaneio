/** Sons sintetizados na hora pelo Web Audio: nenhum arquivo, nenhuma licença, funciona sem internet. */
interface Desk { ctx: AudioContext; out: AudioNode; air: AudioBuffer }

const note = (semitones: number) => 440 * 2 ** (semitones / 12); // 0 = lá 440
/** Escala de tons inteiros: sem repouso, soa como sonho. */
const dream = [-9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11, 13];

function bell({ ctx, out }: Desk, at: number, freq: number, volume = .2, length = 2) {
  for (const [ratio, level, fade] of [[1, 1, 1], [2.76, .35, .5], [5.4, .14, .25]] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume * level, at + .006);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length * fade);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length * fade + .05);
  }
}

function pad({ ctx, out }: Desk, at: number, semitones: number[], length: number, volume = .05) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(300, at);
  filter.frequency.linearRampToValueAtTime(1800, at + length * .45);
  filter.frequency.linearRampToValueAtTime(300, at + length);
  filter.connect(out);
  for (const s of semitones) for (const detune of [-7, 6]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = note(s);
    osc.detune.value = detune;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + length * .35);
    gain.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(gain).connect(filter);
    osc.start(at);
    osc.stop(at + length + .05);
  }
}

function whoosh({ ctx, out, air }: Desk, at: number, length: number, from: number, to: number, volume = .18) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = air;
  source.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + length * .4);
  gain.gain.linearRampToValueAtTime(0, at + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random());
  source.stop(at + length + .05);
}

const step = (index: number) => note(dream[index % dream.length]!);

export const sounds = {
  join: (desk: Desk, at: number, index: number) => { bell(desk, at, step(index), .22); bell(desk, at + .12, step(index + 2), .14); },
  dreaming: (desk: Desk, at: number) => { pad(desk, at, [-21, -14, -9, -5, -1], 5); whoosh(desk, at, 2.5, 200, 1400, .1); },
  clue: (desk: Desk, at: number) => { [0, 2, 4, 6].forEach((s, i) => bell(desk, at + i * .16, note(s + 3), .15, 2.5)); pad(desk, at, [-21, -9, -3], 4); },
  card: (desk: Desk, at: number, index: number) => { whoosh(desk, at, .35, 2600, 500, .3); bell(desk, at + .3, step(index) / 2, .16, 1); },
  deal: (desk: Desk, at: number, count: number) => { for (let i = 0; i < count; i++) whoosh(desk, at + .5 + i * .18, .22, 900, 3600, .22); },
  voted: (desk: Desk, at: number, index: number) => bell(desk, at, step(index), .2, 1.2),
  /** Um golpe surdo por voto que cai na carta. */
  vote: (desk: Desk, at: number, index: number) => { bell(desk, at, note(-21 + index * 2), .4, .8); bell(desk, at, note(3 + index * 2), .1, .8); },
  spotlight: (desk: Desk, at: number) => whoosh(desk, at, .7, 300, 1800, .22),
  owner: (desk: Desk, at: number) => { bell(desk, at, note(-2), .16); bell(desk, at + .1, note(5), .16); },
  hush: (desk: Desk, at: number) => { pad(desk, at, [-33, -21, -15], 5, .07); whoosh(desk, at, 3, 120, 900, .16); },
  narrator: (desk: Desk, at: number) => { pad(desk, at, [-21, -9, -5, -2, 3, 7], 5, .055); [3, 7, 10, 15, 19, 22].forEach((s, i) => bell(desk, at + i * .09, note(s), .13, 3)); },
  scores: (desk: Desk, at: number) => { for (let i = 0; i < 9; i++) bell(desk, at + 2.6 + i * .09, note(3 + i * 2), .07, .7); },
  finale: (desk: Desk, at: number) => {
    pad(desk, at, [-21, -14, -9, -5], 4);
    pad(desk, at + 2.5, [-16, -9, -4, 0, 3], 6);
    [3, 7, 10, 15, 19, 22, 27].forEach((s, i) => bell(desk, at + 1 + i * .13, note(s), .14, 3.5));
  },
  tick: (desk: Desk, at: number) => bell(desk, at, note(15), .1, .25),
};

/** Mesa de som: compressor e uma sala grande, para tudo flutuar sem estourar na TV. */
export function createDesk(ctx: AudioContext): Desk {
  const out = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 8;
  const master = ctx.createGain();
  master.gain.value = .6;
  const echo = ctx.createConvolver();
  const wet = ctx.createGain();
  wet.gain.value = .45;
  const fill = (seconds: number, channels: number, shape: (t: number) => number) => {
    const buffer = ctx.createBuffer(channels, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let c = 0; c < channels; c++) buffer.getChannelData(c).forEach((_, i, data) => { data[i] = (Math.random() * 2 - 1) * shape(i / data.length); });
    return buffer;
  };
  echo.buffer = fill(2.8, 2, t => (1 - t) ** 3);
  out.connect(limiter);
  out.connect(echo).connect(wet).connect(limiter);
  limiter.connect(master).connect(ctx.destination);
  return { ctx, out, air: fill(2, 1, () => 1) };
}
export type { Desk };
