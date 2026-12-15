# VCO ADC Lab roadmap

[Live lab](https://gms515.github.io/vco-adc-lab/) · [Model](docs/model.md) · [Discuss an idea](https://github.com/gms515/vco-adc-lab/issues)

The priorities below are proposals. Their order can change with classroom feedback. There are no scheduled delivery dates.

## v1.0.0 baseline

- Run a coherent single-tone experiment with first- or second-order phase error shaping.
- Inspect a waveform and a one-sided spectrum, then export a CSV.
- Reproduce the model equations and spectral metrics with the automated test suite.

## Next experiment — compare two runs

**Question**  
Where does the noise move when the shaping order changes?

Keep the first result visible while running the second case. Use a shared frequency axis, identical vertical limits and a table of changes in SNDR, SNR, SFDR and ENOB. Identify which settings changed so that a comparison across different bandwidths is clear.

**Completion check**  
The two default traces reproduce the reference metrics in the [quick start](README.md). Changing the plot range preserves both datasets. A user can clear the reference without resetting the active case.

## Next analysis — sweep OSR and input level

**Question**  
When do discrete tones dominate an apparent improvement in SNDR?

Sweep the existing OSR choices or a user-selected set of amplitudes. Report frequency, bandwidth, metric values and missing-fundamental cases for every row. Keep the tone bin fixed for an OSR sweep and flag it when the tone leaves a valid band.

**Completion check**  
Every valid row matches an independent single run. The CSV identifies invalid settings and keeps missing metrics separate from numerical zero. Tests cover both band edges.

## Usability — English interface and keyboard access

Add an English interface alongside Traditional Chinese. Provide a keyboard-accessible readout of the plotted bins with units and a text summary of the strongest in-band spur.

**Completion check**  
Switching languages preserves the settings and computed samples. A keyboard-only user can run, inspect and export an experiment. Both languages use the same numeric CSV schema.

## How to suggest a change

Open an [issue](https://github.com/gms515/vco-adc-lab/issues) with the question you want to study, the six control settings and what you expected to see. Use a small synthetic example that others can reproduce. Keep the single-file offline experience and the numerical checks intact.
