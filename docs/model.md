# How the simulator computes a sample

[Open the lab](https://gms515.github.io/vco-adc-lab/) · [Quick start](../README.md) · [Numerical tests](../test/model.test.cjs)

The model tracks an ideal oscillator in **cycles**. Each sample interval contributes one carrier cycle plus the integral of a normalized sine. The output measures the change in quantized phase after removing the carrier. A single setting controls whether the quantizer receives the previous rounding error.

## 1. Choose a coherent input

Let $N=16384$ be the record length, $k$ the integer tone bin, $f_s$ the sampling rate in Hz, $D$ the amplitude in dBFS, and $M$ the number of phase steps per cycle. One unit of normalized time is one sample interval.

$$
A=10^{D/20},\quad \omega=\frac{2\pi k}{N},\quad f_\mathrm{in}=\frac{k f_s}{N}
$$

$$
B=\frac{N}{2\,\mathrm{OSR}},\quad \mathrm{BW}=\frac{B f_s}{N}
$$

Here $B$ is the last in-band **bin index**. The interface limits $k$ to $4\le k\le B-1$ so that the full three-bin fundamental fits. At the default 2 MHz, the bin spacing is 122.0703125 Hz. Bin 37 gives 4516.6015625 Hz, and OSR 32 gives $B=256$ and a bandwidth of 31,250 Hz.

The tone completes exactly $k$ cycles in the record. Changing only $f_s$ rescales frequencies and times without changing the normalized output samples.

## 2. Integrate phase over each sample

For $n=0,\ldots,N-1$, the input value in the CSV is the interval average. Integrating the sinusoid analytically gives

$$
x[n]=\int_n^{n+1}A\sin(\omega t)\,dt
=\frac{A}{\omega}\left[\cos(\omega n)-\cos(\omega(n+1))\right].
$$

The code evaluates the equivalent midpoint expression

$$
x[n]=A\sin\left(\omega(n+1/2)\right)\frac{\sin(\omega/2)}{\omega/2}.
$$

With $\phi[-1]=0$, the accumulated phase at the **end** of interval $n$ is

$$
\phi[n]=n+1+\frac{A}{\omega}\left[1-\cos(\omega(n+1))\right].
$$

Consequently $\phi[n]-\phi[n-1]=1+x[n]$. The factor multiplying the midpoint sine captures the interval averaging that a point sample would miss.

## 3. Quantize and difference

Let $u[n]$ be the phase presented to the quantizer. Phase is unwrapped. The rounding rule follows JavaScript `Math.round`, including ties toward positive infinity.

$$
q[n]=\frac{\lfloor M u[n]+1/2\rfloor}{M},\quad
e[n]=q[n]-u[n],\quad y[n]=q[n]-q[n-1]-1.
$$

The initialization is $q[-1]=e[-1]=e[-2]=0$. No samples are discarded. A positive $e[n]$ means the quantizer rounded upward.

### First order

Set $u[n]=\phi[n]$. Substituting $q[n]=\phi[n]+e[n]$ yields

$$
y[n]=x[n]+e[n]-e[n-1].
$$

### Second order

Set $u[n]=\phi[n]-e[n-1]$. The quantized phase now contains an error difference, $q[n]=\phi[n]+e[n]-e[n-1]$. The output takes one further difference.

$$
y[n]=x[n]+e[n]-2e[n-1]+e[n-2].
$$

For order $p$ in $\{1,2\}$, the transfer from rounding error to output has the form

$$
H_e(z)=(1-z^{-1})^p,\qquad
|H_e(e^{j\Omega})|=\left(2|\sin(\Omega/2)|\right)^p .
$$

At low frequency the magnitude scales as $|\Omega|^p$. The ideal attenuation changes by about 20 or 40 dB per decade. Individual spectral lines can depart from that envelope because deterministic rounding can produce tones. The equations use the actual error sequence and require no white-noise assumption.

**A check independent of the FFT.** Summing $y[i]-x[i]$ from $i=0$ through $n$ leaves $e[n]$ for first order and $e[n]-e[n-1]$ for second order. Since each rounding error is at most $1/(2M)$ in magnitude, the accumulated residual must satisfy

$$
\left|\sum_{i=0}^{n}(y[i]-x[i])\right|\le\frac{p}{2M}.
$$

For 16 phase steps, these bounds are 0.03125 and 0.0625 cycles. The tests check the entire record in each parameter case.

## 4. Compute the one-sided spectrum

Subtract the record mean, apply a periodic Hann window, and compute an unnormalized DFT.

$$
w[n]=\tfrac12-\tfrac12\cos(2\pi n/N),\quad
Y[m]=\sum_{n=0}^{N-1}(y[n]-\bar y)w[n]e^{-j2\pi mn/N}.
$$

The plotted value derives from squared peak amplitude after correcting for the window's coherent gain of 0.5.

$$
P[m]=\left(\frac{c_m |Y[m]|}{N}\right)^2,\quad
c_m=\begin{cases}2 & m=0\text{ or }m=N/2\\4 & 0<m<N/2.\end{cases}
$$

The CSV reports $10\log_{10}(\max(P[m],10^{-30}))$ in dBFS per bin. The chart clips the display to −180 through 0 dBFS and keeps the strongest bin in each horizontal group. The metrics use the full, unclipped spectrum. These values are per bin, so a noise density in dBFS/Hz would require additional normalization.

## 5. Define exactly which bins count

| Set | Bin selection |
| --- | --- |
| In-band | Integers 2 through $B$, inclusive. Bins 0 and 1 are excluded. |
| Fundamental | $k-1$, $k$, $k+1$ |
| Residual | All in-band bins outside the fundamental |
| Noise | Residual bins after removing $hk-1$, $hk$, $hk+1$ for each $h=2,\ldots,10$ |

Write $S$, $R$ and $W$ for the sums of $P[m]$ in the fundamental, residual and noise sets. Let $F$ and $U$ be the largest individual bin powers in the fundamental and residual sets, respectively.

$$
\mathrm{SNDR}=10\log_{10}(S/R),\qquad
\mathrm{SNR}=10\log_{10}(S/W)
$$

$$
\mathrm{SFDR}=10\log_{10}(F/U),\qquad
\mathrm{ENOB}=\frac{\mathrm{SNDR}-1.76}{6.02}
$$

SFDR uses a peak-to-peak bin comparison in dBc. ENOB uses the measured SNDR at the chosen input amplitude with no full-scale correction. When fundamental power is zero, the model returns `null` metrics and the interface shows dashes.

### Worked check

Take a coherent sine of peak amplitude 0.5, a second harmonic of 0.005 and an unrelated spur of 0.0005. All three Hann lobes lie fully in band and do not overlap. The common window factor cancels in power ratios.

- SNDR includes both unwanted tones, giving $-10\log_{10}(0.01^2+0.001^2)\approx39.96$ dB.
- SNR excludes the second harmonic, leaving 60 dB.
- The second harmonic is the strongest spur, so SFDR is 40 dBc.

The test suite adds a DC offset to this record to exercise mean removal.

## Scope

This is an ideal phase-domain teaching model. It omits oscillator nonlinearity, clock jitter, mismatch, analog noise and circuit dynamics. A second-order difference in this model does not establish stability, noise performance or implementation feasibility for a physical converter.
