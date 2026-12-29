# Procedural Web Audio API soundscape instead of sampled audio files

All **Hydrophone** soundscapes—depth-filtered ocean ambience, **Active Sonar Ping** resonances, **Telemetry Lock** chimes, and deep hull creaks—will be synthesized procedurally via the Web Audio API (strictly opt-in, muted by default) rather than shipping recorded audio assets. Procedural synthesis keeps the bundle lightweight with zero media-loading failures and allows continuous real-time low-pass filtering tied directly to **Depth** (`0m → 11,000m`) without audible loop seams.

## Considered Options

- **Bundled MP3/OGG ambient loops and SFX**: Rejected because crossfading static loops across five **Ocean Zones** adds multi-megabyte asset weight and still produces less organic pressure-to-frequency modulation than live filter synthesis.
