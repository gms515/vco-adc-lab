'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

// Run the shipped model without the DOM or a second implementation of the ADC.
const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script id="model">([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 1, 'Expected one inline model');
const { N, run, analyze } = Function(scripts[0][1] + '\nreturn Lab;')();
const base = Object.freeze({ order: 2, db: -6, rate: 2, osr: 32, bin: 37, steps: 16 });
const tau = 2 * Math.PI;
const sine = (k, n) => Math.sin(tau * k * n / N);
const record = fn => Float64Array.from({ length: N }, (_, n) => fn(n));
const metrics = ['sndr', 'snr', 'sfdr', 'enob'];

function near(actual, expected, tolerance = 1e-7) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    'Expected ' + expected + ' +/- ' + tolerance + ', received ' + actual);
}

test('Default input and both reference spectra', () => {
  assert.equal(N, 16384);
  const references = [
    [1, 62.49, 62.61, 69.54, 10.09],
    [2, 88.14, 88.28, 98.42, 14.35]
  ];
  for (const [order, ...expected] of references) {
    const r = run({ ...base, order });
    assert.equal(r.fs * base.bin / N, 4516.6015625);
    assert.equal(r.fs * r.edge / N, 31250);
    metrics.forEach((name, i) => near(r[name], expected[i], 0.005));
  }
});

test('An analytic tone, H2, an independent spur and a DC offset', () => {
  const y = record(n => 0.25 + 0.5 * sine(37, n) + 0.005 * sine(74, n) + 0.0005 * sine(99, n));
  const a = analyze(y, 37, 256);
  near(a.power[37], 0.25);
  near(a.power[36], 0.0625);
  near(a.power[38], 0.0625);
  near(a.sndr, -10 * Math.log10(0.01 ** 2 + 0.001 ** 2));
  near(a.snr, 60);
  near(a.sfdr, 40);
  near(a.enob, (a.sndr - 1.76) / 6.02);
});

test('SNR excludes H10, retains H11 and ignores a stronger out-of-band tone', () => {
  const y = record(n => sine(11, n) + 0.01 * sine(110, n)
    + 0.001 * sine(121, n) + 0.5 * sine(140, n));
  const a = analyze(y, 11, 128);
  near(a.snr, 60);
  near(a.sfdr, 40);
  near(a.sndr, -10 * Math.log10(0.000101));
});

test('The last in-band bin is included, with no energy borrowed from the next bin', () => {
  const a = analyze(record(n => sine(17, n) + 0.1 * sine(128, n)), 17, 128);
  // Hann powers are proportional to [1/4, 1, 1/4]. Only two bins of the spur fit.
  near(a.sndr, 10 * Math.log10(1.5 / (0.01 * 1.25)));
  near(a.sfdr, 20);
});

test('Selected FFT bins agree with a direct Fourier sum including DC and Nyquist', () => {
  const { y, power } = run(base);
  const mean = y.reduce((a, b) => a + b, 0) / N;
  assert.equal(power.length, N / 2 + 1);
  for (const k of [0, 1, 36, 37, 38, 209, 256, 1951, N / 2 - 1, N / 2]) {
    let re = 0, im = 0;
    for (let n = 0; n < N; n++) {
      const sample = (y[n] - mean) * Math.sin(Math.PI * n / N) ** 2;
      re += sample * Math.cos(tau * k * n / N);
      im -= sample * Math.sin(tau * k * n / N);
    }
    const scale = (k === 0 || k === N / 2 ? 2 : 4) / N;
    near(Math.sqrt(power[k]), Math.hypot(re, im) * scale, 1e-11);
  }
  near(analyze(record(n => (-1) ** n), 37, 256).power[N / 2], 1);
});

test('Changing the sample rate only rescales the frequency and time axes', () => {
  const low = run({ ...base, rate: 0.01 });
  const high = run({ ...base, rate: 100 });
  assert.equal(high.fs / low.fs, 10000);
  assert.deepEqual(low.y, high.y);
  assert.deepEqual(low.power, high.power);
});

test('No measurable fundamental returns null metrics', () => {
  const silent = run({ ...base, order: 1, db: -60, osr: 16, bin: 500, steps: 4 });
  assert.ok(silent.y.every(v => v === 0));
  for (const key of metrics) assert.equal(silent[key], null);
});

test('Rejects invalid settings, non-finite values and bin collisions at the band edge', () => {
  for (const changes of [
    { bin: 3 }, { bin: 4.1 }, { bin: 64, osr: 128 }, { order: 3 },
    { rate: 0 }, { rate: 101 }, { rate: NaN }, { db: Infinity },
    { db: -61 }, { db: 0.01 }, { steps: 7 }, { osr: 48 }
  ]) assert.throws(() => run({ ...base, ...changes }), RangeError);
});

for (const order of [1, 2]) {
  for (const osr of [16, 32, 64, 128]) {
    const edge = N / (2 * osr);
    for (const [db, steps, bin] of [[0, 4, 4], [-6, 16, 37], [-60, 64, edge - 1]]) {
      test('order ' + order + ', OSR ' + osr + ', bin ' + bin + ', ' + db + ' dBFS', () => {
        const r = run({ ...base, order, osr, db, bin, steps });
        assert.equal(r.edge, edge);
        assert.equal(r.y.length, N);
        for (const key of metrics) assert.ok(Number.isFinite(r[key]), key);
        assert.ok(r.snr >= r.sndr - 1e-10);
        const w = tau * bin / N, amplitude = 10 ** (db / 20);
        let cumulative = 0, maxDeviation = 0, maxIntegralError = 0;
        for (let i = 0; i < N; i++) {
          assert.ok(Number.isInteger(r.y[i] * steps));
          const integral = amplitude * (Math.cos(w * i) - Math.cos(w * (i + 1))) / w;
          maxIntegralError = Math.max(maxIntegralError, Math.abs(r.x[i] - integral));
          cumulative += r.y[i] - r.x[i];
          maxDeviation = Math.max(maxDeviation, Math.abs(cumulative));
        }
        assert.ok(maxIntegralError < 1e-10);
        // The accumulated residual is e[n] or e[n] - e[n-1].
        assert.ok(maxDeviation <= order / (2 * steps) + 1e-8);
      });
    }
  }
}
