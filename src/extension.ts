import * as vscode from 'vscode';

let isEnabled = false;
let panel: vscode.WebviewPanel | undefined;
let disposable: vscode.Disposable | undefined;
// Fix type to NodeJS.Timeout
let heartbeatInterval: NodeJS.Timeout | undefined;

export function activate(context: vscode.ExtensionContext) {
    console.log('Piano Keys extension is now active');

    // ... (rest of activate)


    // Enable command
    const enableCmd = vscode.commands.registerCommand('piano-keys.enable', () => {
        if (!isEnabled) {
            enablePianoKeys(context);
            vscode.window.showInformationMessage('Piano Keys enabled! 🎹');
        }
    });

    // Disable command
    const disableCmd = vscode.commands.registerCommand('piano-keys.disable', () => {
        if (isEnabled) {
            disablePianoKeys();
            vscode.window.showInformationMessage('Piano Keys disabled');
        }
    });

    context.subscriptions.push(enableCmd, disableCmd);

    // Auto-enable if configured
    const config = vscode.workspace.getConfiguration('piano-keys');
    if (config.get('autoActivate')) {
        enablePianoKeys(context);
    }

    // Listen for configuration changes
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('piano-keys.autoActivate')) {
            const newConfig = vscode.workspace.getConfiguration('piano-keys');
            if (newConfig.get('autoActivate')) {
                if (!isEnabled) {
                    enablePianoKeys(context);
                    vscode.window.showInformationMessage('Piano Keys enabled via settings! 🎹');
                }
            } else {
                if (isEnabled) {
                    disablePianoKeys();
                    vscode.window.showInformationMessage('Piano Keys disabled via settings');
                }
            }
        }
    }));
}

function enablePianoKeys(context: vscode.ExtensionContext) {
    isEnabled = true;

    // Create webview panel for audio playback - must stay open!
    panel = vscode.window.createWebviewPanel(
        'pianoKeysAudio',
        'Piano Keys 🎹',
        { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
        {
            enableScripts: true,
            retainContextWhenHidden: true  // Keep audio context alive
        }
    );

    panel.webview.html = getWebviewContent();

    // Listen for text document changes
    disposable = vscode.workspace.onDidChangeTextDocument((event) => {
        if (isEnabled && panel && event.contentChanges.length > 0) {
            for (const change of event.contentChanges) {
                if (change.text.length > 0) {
                    const char = change.text[change.text.length - 1];
                    panel.webview.postMessage({ type: 'playNote', char });
                }
            }
        }
    });

    context.subscriptions.push(disposable);

    // Start heartbeat to keep webview alive and detect disconnection
    // If extension stops sending these, webview will self-terminate audio
    heartbeatInterval = setInterval(() => {
        if (panel) {
            panel.webview.postMessage({ type: 'heartbeat' });
        }
    }, 1000);

    panel.onDidDispose(() => {
        clearInterval(heartbeatInterval);
        isEnabled = false;
        panel = undefined;
    });
}

function disablePianoKeys() {
    isEnabled = false;
    // We can't easily clear the specific heartbeat interval from here as it's scoped to enablePianoKeys
    // But disposing the panel (which we do below) will stop the messages anyway, 
    // and the webview will die, so the heartbeat stops mattering.
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = undefined;
    }
    if (disposable) {
        disposable.dispose();
        disposable = undefined;
    }
    if (panel) {
        panel.dispose();
        panel = undefined;
    }
}

function getWebviewContent(): string {
    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Grand Virtuoso</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            min-height: 100vh;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            color: #fff;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 30px 20px;
            overflow-x: hidden;
        }
        
        .header {
            text-align: center;
            margin-bottom: 25px;
        }
        .logo {
            font-size: 42px;
            margin-bottom: 8px;
            filter: drop-shadow(0 0 10px rgba(255,200,100,0.5));
        }
        .title {
            font-size: 28px;
            font-weight: 300;
            letter-spacing: 8px;
            text-transform: uppercase;
            background: linear-gradient(90deg, #f4d03f, #e6b800);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        .subtitle {
            font-size: 11px;
            color: #888;
            letter-spacing: 3px;
            margin-top: 5px;
        }
        
        #startBtn {
            padding: 14px 40px;
            font-size: 14px;
            font-weight: 600;
            letter-spacing: 2px;
            text-transform: uppercase;
            cursor: pointer;
            background: linear-gradient(135deg, #e6b800 0%, #f4d03f 100%);
            color: #1a1a2e;
            border: none;
            border-radius: 30px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(228, 184, 0, 0.3);
        }
        #startBtn:hover:not(:disabled) {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(228, 184, 0, 0.4);
        }
        #startBtn.active {
            background: linear-gradient(135deg, #ff5f6d 0%, #ffc371 100%); /* Orange/Red gradient */
            background: linear-gradient(135deg, #ff4b4b 0%, #d42a2a 100%);
            box-shadow: 0 4px 15px rgba(212, 42, 42, 0.3);
            color: #fff;
        }
        #startBtn.active:hover {
            box-shadow: 0 6px 20px rgba(212, 42, 42, 0.4);
        }
        #startBtn:disabled {
            background: linear-gradient(135deg, #4ec9b0 0%, #3ba89c 100%);
            color: #1a1a2e;
            cursor: default;
        }
        
        #status {
            font-size: 12px;
            color: #666;
            margin: 15px 0;
            transition: all 0.3s ease;
        }
        #status.ready {
            color: #4ec9b0;
        }
        
        .piano-container {
            background: linear-gradient(180deg, #2a2a3e 0%, #1a1a2e 100%);
            border-radius: 15px;
            padding: 20px 25px 25px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1);
            margin: 20px 0;
        }
        
        .piano {
            display: flex;
            position: relative;
            height: 140px;
        }
        
        .white-key {
            width: 36px;
            height: 140px;
            background: linear-gradient(180deg, #fff 0%, #e8e8e8 100%);
            border: 1px solid #ccc;
            border-radius: 0 0 5px 5px;
            margin-right: 2px;
            position: relative;
            cursor: pointer;
            transition: all 0.08s ease;
            box-shadow: 0 4px 8px rgba(0,0,0,0.2);
        }
        .white-key:hover { background: linear-gradient(180deg, #fff 0%, #f5f5f5 100%); }
        .white-key.active {
            background: linear-gradient(180deg, #4ec9b0 0%, #3ba89c 100%);
            transform: translateY(2px);
            box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
        .white-key .key-label {
            position: absolute;
            bottom: 8px;
            left: 50%;
            transform: translateX(-50%);
            font-size: 10px;
            font-weight: 600;
            color: #666;
        }
        .white-key .note-label {
            position: absolute;
            bottom: 22px;
            left: 50%;
            transform: translateX(-50%);
            font-size: 8px;
            color: #999;
        }
        
        .black-key {
            width: 24px;
            height: 90px;
            background: linear-gradient(180deg, #333 0%, #111 100%);
            border-radius: 0 0 4px 4px;
            position: absolute;
            top: 0;
            z-index: 1;
            cursor: pointer;
            transition: all 0.08s ease;
            box-shadow: 0 4px 8px rgba(0,0,0,0.4);
        }
        .black-key:hover { background: linear-gradient(180deg, #444 0%, #222 100%); }
        .black-key.active {
            background: linear-gradient(180deg, #e6b800 0%, #cc9900 100%);
            height: 88px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .black-key .key-label {
            position: absolute;
            bottom: 6px;
            left: 50%;
            transform: translateX(-50%);
            font-size: 9px;
            font-weight: 600;
            color: #888;
        }
        .black-key.active .key-label { color: #1a1a2e; }
        
        .note-display {
            text-align: center;
            margin: 20px 0;
        }
        .note-display .note {
            font-size: 48px;
            font-weight: 200;
            color: #4ec9b0;
            min-height: 60px;
            text-shadow: 0 0 20px rgba(78, 201, 176, 0.5);
            transition: all 0.1s ease;
        }
        .note-display .label {
            font-size: 11px;
            color: #666;
            letter-spacing: 2px;
            text-transform: uppercase;
        }
        
        .controls {
            display: flex;
            align-items: center;
            gap: 15px;
            background: rgba(255,255,255,0.05);
            padding: 12px 25px;
            border-radius: 25px;
        }
        .controls label {
            font-size: 11px;
            color: #888;
            letter-spacing: 1px;
        }
        .controls input[type="range"] {
            -webkit-appearance: none;
            width: 100px;
            height: 4px;
            background: #333;
            border-radius: 2px;
            outline: none;
        }
        .controls input[type="range"]::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 16px;
            height: 16px;
            background: linear-gradient(135deg, #e6b800, #f4d03f);
            border-radius: 50%;
            cursor: pointer;
            box-shadow: 0 2px 6px rgba(228, 184, 0, 0.4);
        }
        .volume-icon { font-size: 16px; }
        
        .footer {
            margin-top: 25px;
            text-align: center;
            color: #444;
            font-size: 10px;
            letter-spacing: 1px;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo">🎹</div>
        <div class="title">Grand Virtuoso</div>
        <div class="subtitle">Type to play • Two octaves • C4-C6</div>
    </div>
    
    <button id="startBtn">Enable Sound</button>
    <div id="status">Click the button above to start</div>
    
    <div class="piano-container">
        <div class="piano" id="piano"></div>
    </div>
    
    <div class="note-display">
        <div class="note" id="noteDisplay">-</div>
        <div class="label">Now Playing</div>
    </div>
    
    <div class="controls">
        <span class="volume-icon">🔈</span>
        <label>Volume</label>
        <input type="range" id="volume" min="0" max="100" value="50">
        <span class="volume-icon">🔊</span>
    </div>
    
    <div class="footer">
        Press mapped keys while typing to hear piano notes
    </div>
    
    <script>
        let audioContext = null;
        let isReady = false;
        let volume = 0.5;
        
        // Note frequencies for octave 4
        const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        
        // Get frequency for a note at given octave
        function getFrequency(note, octave) {
            const A4 = 440;
            const noteIndex = NOTE_NAMES.indexOf(note);
            const semitonesFromA4 = (octave - 4) * 12 + (noteIndex - 9);
            return A4 * Math.pow(2, semitonesFromA4 / 12);
        }
        
        // Grand Virtuoso keyboard mapping (C4 to C6 - two octaves)
        function charToNoteAndOctave(char) {
            const c = char.toLowerCase();
            
            // White keys - Octave 4 (C4-B4)
            const whiteKeys4 = {
                'q': {note: 'C', octave: 4},
                'e': {note: 'D', octave: 4},
                't': {note: 'E', octave: 4},
                'y': {note: 'F', octave: 4},
                'i': {note: 'G', octave: 4},
                'p': {note: 'A', octave: 4},
                's': {note: 'B', octave: 4},
            };
            
            // White keys - Octave 5 (C5-B5) and C6-D6
            const whiteKeys5 = {
                'd': {note: 'C', octave: 5},
                'g': {note: 'D', octave: 5},
                'j': {note: 'E', octave: 5},
                'k': {note: 'F', octave: 5},
                'z': {note: 'G', octave: 5},
                'c': {note: 'A', octave: 5},
                'b': {note: 'B', octave: 5},
                'n': {note: 'C', octave: 6},
                'm': {note: 'D', octave: 6},
            };
            
            // Black keys - Octave 4
            const blackKeys4 = {
                'w': {note: 'C#', octave: 4},
                'r': {note: 'D#', octave: 4},
                'u': {note: 'F#', octave: 4},
                'o': {note: 'G#', octave: 4},
                'a': {note: 'A#', octave: 4},
            };
            
            // Black keys - Octave 5
            const blackKeys5 = {
                'f': {note: 'C#', octave: 5},
                'h': {note: 'D#', octave: 5},
                'l': {note: 'F#', octave: 5},
                'x': {note: 'G#', octave: 5},
                'v': {note: 'A#', octave: 5},
            };
            
            // Check all mappings
            if (whiteKeys4[c]) return whiteKeys4[c];
            if (whiteKeys5[c]) return whiteKeys5[c];
            if (blackKeys4[c]) return blackKeys4[c];
            if (blackKeys5[c]) return blackKeys5[c];
            
            // Unmapped keys: no sound
            return null;
        }
        
        document.getElementById('startBtn').addEventListener('click', async () => {
            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            // Toggle Logic
            if (isReady) {
                // Disable Sound
                if (audioContext.state === 'running') {
                    await audioContext.suspend();
                }
                isReady = false;
                updateUIState(false);
            } else {
                // Enable Sound
                if (audioContext.state === 'suspended') {
                    await audioContext.resume();
                }
                
                // Silent Warmup Strategy
                // Play a brief silent buffer to force the audio hardware to wake up fully
                warmupAudio();
                
                // Short delay (200ms) to ensure the silent buffer has engaged the pipeline
                await new Promise(resolve => setTimeout(resolve, 200));
                
                isReady = true;
                updateUIState(true);
                
                // Play a test chord (C major)
                playPianoNote(getFrequency('C', 4));
                setTimeout(() => playPianoNote(getFrequency('E', 4)), 100);
                setTimeout(() => playPianoNote(getFrequency('G', 4)), 200);
            }
        });

        // Play a silent buffer to wake up the audio engine
        function warmupAudio() {
            if (!audioContext) return;
            // Create a short silent buffer (0.1s)
            const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.1, audioContext.sampleRate);
            const source = audioContext.createBufferSource();
            source.buffer = buffer;
            source.connect(audioContext.destination);
            source.start();
        }

        function updateUIState(enabled) {
            const btn = document.getElementById('startBtn');
            const status = document.getElementById('status');
            
            if (enabled) {
                status.textContent = '✓ Ready! Start typing in the editor';
                status.className = 'ready';
                btn.textContent = 'Disable Sound';
                btn.classList.add('active');
            } else {
                status.textContent = 'Sound Muted (Click to Enable)';
                status.className = '';
                btn.textContent = 'Enable Sound';
                btn.classList.remove('active');
            }
            btn.disabled = false;
        }
        
        document.getElementById('volume').addEventListener('input', (e) => {
            volume = e.target.value / 100;
        });
        
        function playPianoNote(frequency) {
            if (!audioContext || !isReady) return;
            
            const now = audioContext.currentTime;
            
            // Master gain for this note
            const masterGain = audioContext.createGain();
            masterGain.connect(audioContext.destination);
            
            // Grand piano harmonics with relative amplitudes
            // Real piano has strong fundamental with decreasing harmonics
            const harmonics = [
                { ratio: 1,    gain: 1.0   },  // Fundamental
                { ratio: 2,    gain: 0.5   },  // 2nd harmonic
                { ratio: 3,    gain: 0.25  },  // 3rd harmonic  
                { ratio: 4,    gain: 0.15  },  // 4th harmonic
                { ratio: 5,    gain: 0.08  },  // 5th harmonic
                { ratio: 6,    gain: 0.04  },  // 6th harmonic
            ];
            
            // Decay time varies by pitch (higher = shorter decay)
            const decayTime = Math.max(0.8, 2.5 - (frequency / 500));
            
            harmonics.forEach((h, i) => {
                // Skip harmonics above hearing range
                if (frequency * h.ratio > 15000) return;
                
                const osc = audioContext.createOscillator();
                const gain = audioContext.createGain();
                
                osc.connect(gain);
                gain.connect(masterGain);
                
                // Use sine waves for pure piano tone
                osc.type = 'sine';
                
                // Slight detune for richness (simulates multiple strings)
                const detune = (Math.random() - 0.5) * 4;
                osc.frequency.setValueAtTime(frequency * h.ratio, now);
                osc.detune.setValueAtTime(detune, now);
                
                // Individual harmonic envelope
                // Higher harmonics decay faster
                const harmonicDecay = decayTime / (1 + i * 0.3);
                const harmonicGain = h.gain * volume * 0.3;
                
                gain.gain.setValueAtTime(0, now);
                // Quick attack (hammer strike)
                gain.gain.linearRampToValueAtTime(harmonicGain, now + 0.005);
                // Initial fast decay
                gain.gain.exponentialRampToValueAtTime(harmonicGain * 0.7, now + 0.05);
                // Slow sustain decay
                gain.gain.exponentialRampToValueAtTime(0.001, now + harmonicDecay);
                
                osc.start(now);
                osc.stop(now + harmonicDecay + 0.1);
            });
            
            // Add subtle "hammer" attack noise for realism
            const noiseLength = 0.03;
            const noiseGain = audioContext.createGain();
            const noiseFilter = audioContext.createBiquadFilter();
            
            noiseFilter.type = 'bandpass';
            noiseFilter.frequency.setValueAtTime(frequency * 2, now);
            noiseFilter.Q.setValueAtTime(1, now);
            
            noiseGain.connect(noiseFilter);
            noiseFilter.connect(masterGain);
            
            // Create noise buffer
            const bufferSize = audioContext.sampleRate * noiseLength;
            const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * 0.5;
            }
            
            const noise = audioContext.createBufferSource();
            noise.buffer = noiseBuffer;
            noise.connect(noiseGain);
            
            noiseGain.gain.setValueAtTime(volume * 0.15, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseLength);
            
            noise.start(now);
            noise.stop(now + noiseLength);
        }
        
        // Piano key layout data
        const pianoKeys = [
            {note: 'C', octave: 4, type: 'white', key: 'Q'},
            {note: 'C#', octave: 4, type: 'black', key: 'W', offset: 24},
            {note: 'D', octave: 4, type: 'white', key: 'E'},
            {note: 'D#', octave: 4, type: 'black', key: 'R', offset: 62},
            {note: 'E', octave: 4, type: 'white', key: 'T'},
            {note: 'F', octave: 4, type: 'white', key: 'Y'},
            {note: 'F#', octave: 4, type: 'black', key: 'U', offset: 138},
            {note: 'G', octave: 4, type: 'white', key: 'I'},
            {note: 'G#', octave: 4, type: 'black', key: 'O', offset: 176},
            {note: 'A', octave: 4, type: 'white', key: 'P'},
            {note: 'A#', octave: 4, type: 'black', key: 'A', offset: 214},
            {note: 'B', octave: 4, type: 'white', key: 'S'},
            {note: 'C', octave: 5, type: 'white', key: 'D'},
            {note: 'C#', octave: 5, type: 'black', key: 'F', offset: 290},
            {note: 'D', octave: 5, type: 'white', key: 'G'},
            {note: 'D#', octave: 5, type: 'black', key: 'H', offset: 328},
            {note: 'E', octave: 5, type: 'white', key: 'J'},
            {note: 'F', octave: 5, type: 'white', key: 'K'},
            {note: 'F#', octave: 5, type: 'black', key: 'L', offset: 404},
            {note: 'G', octave: 5, type: 'white', key: 'Z'},
            {note: 'G#', octave: 5, type: 'black', key: 'X', offset: 442},
            {note: 'A', octave: 5, type: 'white', key: 'C'},
            {note: 'A#', octave: 5, type: 'black', key: 'V', offset: 480},
            {note: 'B', octave: 5, type: 'white', key: 'B'},
            {note: 'C', octave: 6, type: 'white', key: 'N'},
            {note: 'D', octave: 6, type: 'white', key: 'M'},
        ];
        
        // Build piano keyboard UI
        function buildPiano() {
            const piano = document.getElementById('piano');
            piano.innerHTML = '';
            
            pianoKeys.filter(k => k.type === 'white').forEach(k => {
                const key = document.createElement('div');
                key.className = 'white-key';
                key.id = 'key-' + k.note.replace('#', 's') + k.octave;
                key.innerHTML = '<span class="note-label">' + k.note + k.octave + '</span><span class="key-label">' + k.key + '</span>';
                piano.appendChild(key);
            });
            
            pianoKeys.filter(k => k.type === 'black').forEach(k => {
                const key = document.createElement('div');
                key.className = 'black-key';
                key.id = 'key-' + k.note.replace('#', 's') + k.octave;
                key.style.left = k.offset + 'px';
                key.innerHTML = '<span class="key-label">' + k.key + '</span>';
                piano.appendChild(key);
            });
        }
        
        // Highlight a key
        function highlightKey(note, octave) {
            const keyId = 'key-' + note.replace('#', 's') + octave;
            const keyEl = document.getElementById(keyId);
            if (keyEl) {
                keyEl.classList.add('active');
                setTimeout(() => keyEl.classList.remove('active'), 200);
            }
        }
        
        // Initialize piano
        buildPiano();
        
        // Listen for messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.type === 'playNote' && isReady) {
                const result = charToNoteAndOctave(message.char);
                if (result) {
                    const {note, octave} = result;
                    const freq = getFrequency(note, octave);
                    playPianoNote(freq);
                    highlightKey(note, octave);
                    
                    // Display the note
                    document.getElementById('noteDisplay').textContent = note + octave;
                }
            } else if (message.type === 'heartbeat') {
                // Extension is still alive!
                lastHeartbeat = Date.now();
                if (!isReady && audioContext && audioContext.state === 'running') {
                    // Re-enable if we were disabled by timeout but context is fine? 
                    // Actually, if we timed out, we probably suspended context.
                    // Let's just track the heartbeat in a loop.
                }
            }
        });

        // Watchdog timer - "Dead Man's Switch"
        let lastHeartbeat = Date.now();
        setInterval(() => {
            if (!isReady) return; // Don't check if we haven't started yet

            const timeSinceLastHeartbeat = Date.now() - lastHeartbeat;
            
            // If no heartbeat for 3 seconds, assume extension is dead/disabled
            if (timeSinceLastHeartbeat > 3000) {
                console.log('Lost connection to extension. Suspending audio.');
                if (audioContext && audioContext.state === 'running') {
                    audioContext.suspend();
                }
                isReady = false;
                document.getElementById('status').textContent = '⚠️ Disconnected (Extension disabled?)';
                document.getElementById('status').className = '';
                document.getElementById('startBtn').disabled = false;
                document.getElementById('startBtn').textContent = 'Reconnect';
            }
            // Logic to auto-resume? 
            // If we get a heartbeat again, we should auto-resume.
            else if (timeSinceLastHeartbeat < 3000 && !isReady && audioContext && document.getElementById('status').textContent.includes('Disconnected')) {
                 // We got a heartbeat again!
                 console.log('Connection restored.');
                 audioContext.resume();
                 isReady = true;
                 updateUIState(true);
            }
        }, 1000);
    </script>
</body>
</html>`;
}

export function deactivate() {
    disablePianoKeys();
}
