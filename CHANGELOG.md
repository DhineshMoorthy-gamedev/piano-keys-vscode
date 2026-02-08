# Changelog

All notable changes to the "Piano Keys" extension will be documented in this file.

## [1.2.2]
- Replaced simple delay with a "Silent Warmup" strategy. The extension now actively plays a silent buffer to wake up the audio hardware before playing the first note, reliably preventing initial audio glitches.

## [1.2.1]
- Fixed audio inconsistency ("different note") occurring on the first enable. Added stabilization delay ensuring the audio engine is fully ready before playing sounds.

## [1.2.0]
- Updated Webview UI: The "Enable Sound" button is now a toggle switch.
    - Click to **Enable** (Green/Gold).
    - Click to **Disable** (Red) - instantly mutes audio without closing the panel.
- Improved "Auto-Activate" reliability with Heartbeat mechanism (from 1.1.2).

## [1.1.2]
- Implemented Heartbeat ("Dead Man's Switch") mechanism. The audio engine now automatically suspends if it loses connection with the extension (e.g., uninstall, crash, or disable).
- Fixed issues with `setInterval` type definitions.

## [1.1.1]
- Fixed issue where audio would continue playing after disabling the extension or changing the configuration.
- Added real-time configuration listener for `piano-keys.autoActivate`.

## [1.1.0]
- Added auto-activation feature (configurable via `piano-keys.autoActivate`).
- Removed manual step required to enable the extension.

## [1.0.0] - Initial Release2026-02-08

### Added
- 🎹 **Grand Piano Sound** — Realistic synthesis with 6 harmonic overtones
- 🎹 **Visual Piano Keyboard** — Interactive display showing C4-D6 range
- 🎵 **Grand Virtuoso Key Mapping** — 26 keys mapped across two+ octaves
- 🔊 **Volume Control** — Adjustable via slider
- ✨ **Real-time Feedback** — Note display and key highlighting
- 📝 **Easy Toggle** — Enable/disable via Command Palette

### Key Mapping
- **White Keys (16):** Q, E, T, Y, I, P, S, D, G, J, K, Z, C, B, N, M
- **Black Keys (10):** W, R, U, O, A, F, H, L, X, V
- **Range:** C4 to D6 (over two octaves)

### Audio Features
- 6 harmonic overtones for rich grand piano tone
- Pitch-dependent decay (higher notes decay faster)
- Subtle hammer attack noise for realism
- Slight detuning to simulate multiple piano strings
- Only mapped keys produce sound (silent on other keys)

### UI/UX
- Beautiful dark gradient theme
- Golden "Grand Virtuoso" branding
- Piano keys light up when played (white→teal, black→gold)
- Large note display with glow effect
- Modern volume slider
