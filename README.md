# VCO ADC Lab

[![Numerical validation](https://github.com/gms515/vco-adc-lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gms515/vco-adc-lab/actions/workflows/ci.yml)

**[Launch the simulator](https://gms515.github.io/vco-adc-lab/)** · [Mathematical model](docs/model.md) · [Tests](test/model.test.cjs) · [Roadmap](ROADMAP.md)

Explore how phase quantization shapes the spectrum of a voltage-controlled oscillator (VCO) analog-to-digital converter. Run the same sine wave through first- and second-order error shaping, inspect the output samples, and compare in-band performance.

The lab runs in one HTML file. It needs no packages, account or server. The controls are in Traditional Chinese. The guide below maps each label to its English meaning.

## First experiment

1. Open the [live lab](https://gms515.github.io/vco-adc-lab/) and select **重設** (Reset). The second-order example runs automatically.
2. Set **雜訊整形** (Noise shaping) to **一階** (First order). Select **執行模擬** (Run simulation). Leave every other setting unchanged.
3. Compare the in-band results below. Switch **訊號頻帶** (Signal band) to **完整頻譜** (Full spectrum) and inspect the high-frequency error. Moving the pointer or tapping the plot reveals the peak bin at that location.
4. Select **匯出 CSV** (Export CSV) to save the current result. Run again after editing any setting to refresh the metrics and enable export.

### Reference results

The input is a −6 dBFS sine at bin 37 with a 2 MHz sample rate, OSR 32 and 16 phase steps per cycle. A 16,384-point record places the tone at 4,516.6015625 Hz in a 31,250 Hz band.

| Shaping order | SNDR (dB) | SNR (dB) | SFDR (dBc) | ENOB (bits) |
| --- | ---: | ---: | ---: | ---: |
| First | 62.49 | 62.61 | 69.54 | 10.09 |
| Second | 88.14 | 88.28 | 98.42 | 14.35 |

For this input, the second-order case improves in-band SNDR by about **25.66 dB**, computed before rounding. The extra phase-error difference suppresses low-frequency error. Other tones and quantizer settings can give different results.

These values describe an ideal behavioral simulation. They do not predict silicon performance. The [model notes](docs/model.md) derive the error transfer functions and explain the Hann window, harmonic exclusions and uncorrected ENOB estimate.

## Controls

| Interface label | Setting | Allowed values |
| --- | --- | --- |
| 雜訊整形 | Noise shaping order | First or second |
| 輸入振幅 | Input peak amplitude | −60 to 0 dBFS |
| 取樣率 | Sample rate | 0.01 to 100 MHz |
| 超取樣率 | Oversampling ratio (OSR) | 16, 32, 64 or 128 |
| 訊號 bin | Coherent tone bin | Integers from 4 to $16384/(2\,\mathrm{OSR})-1$ |
| 每週期相位格數 | Phase steps per cycle | 4, 8, 16, 32 or 64 |

A dash in the metrics means the model detected zero fundamental power. Try a larger input amplitude or more phase steps. At fixed tone bin and OSR, changing only the sample rate rescales the axes and leaves the normalized output unchanged.

## Run offline

Open [index.html](index.html) on GitHub and choose **Download raw file**. Open the saved file in a modern browser. All calculations and CSV generation happen locally.

## Read the CSV

Each of the 16,384 rows pairs a time-domain sample with a spectrum bin of the same index. The two columns use independent axes. The spectrum ends at bin 8,192, so the remaining frequency fields are blank.

| Fields | Interpretation |
| --- | --- |
| `index`, `time_end_s` | Zero-based row number and end of the sample interval in seconds |
| `input_average`, `output_norm` | Interval-averaged sine and normalized output code |
| `fft_Hz`, `fft_dBFS` | Bin frequency and one-sided amplitude in dBFS per bin |
| `order`, `amplitude_dBFS`, `fs_Hz`, `OSR`, `bin`, `steps` | Settings used to generate the record |

## Verify the calculations

With Node.js 24, run the following command from the repository root.

```sh
node --test test/model.test.cjs
```

The suite loads the model directly from [index.html](index.html). It runs 24 parameter combinations and eight additional checks, including synthetic spectra with known answers, a direct Fourier sum and invalid input handling. No dependency installation is required.

[GitHub Actions](.github/workflows/ci.yml) runs these tests on pushes to `main`, pull requests into `main`, version tags matching `v*` and manual runs.

## Feedback

For a numerical discrepancy, [open an issue](https://github.com/gms515/vco-adc-lab/issues) with the six settings, the expected and observed results, and the browser version. A reproducible synthetic input is especially useful. See the [roadmap](ROADMAP.md) for proposed experiments.
