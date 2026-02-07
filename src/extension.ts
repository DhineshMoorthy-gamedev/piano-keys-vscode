import * as vscode from 'vscode';

let isEnabled = false;
let panel: vscode.WebviewPanel | undefined;
let disposable: vscode.Disposable | undefined;

export function activate(context: vscode.ExtensionContext) {
    console.log('Piano Keys extension is now active');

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

    panel.onDidDispose(() => {
        isEnabled = false;
        panel = undefined;
    });
}

function disablePianoKeys() {
    isEnabled = false;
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
    <title>Piano Keys Audio</title>
    <style>
        body {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 20px;
            background: #1e1e1e;
            color: #fff;
            font-family: sans-serif;
            gap: 15px;
        }
        #status {
            font-size: 14px;
            color: #888;
        }
        button {
            padding: 12px 24px;
            font-size: 16px;
            cursor: pointer;
            background: #0e639c;
            color: white;
            border: none;
            border-radius: 5px;
        }
        button:hover { background: #1177bb; }
        button:disabled { background: #444; cursor: default; }
        .ready { color: #4ec9b0 !important; }
        .controls {
            display: flex;
            gap: 20px;
            align-items: center;
            margin-top: 10px;
        }
        .control-group {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 5px;
        }
        label { font-size: 12px; color: #888; }
        select, input[type="range"] {
            background: #333;
            color: #fff;
            border: 1px solid #555;
            padding: 5px;
            border-radius: 4px;
        }
        .keyboard-hint {
            font-size: 11px;
            color: #666;
            max-width: 300px;
            text-align: center;
            line-height: 1.5;
            margin-top: 10px;
        }
        .note-display {
            font-size: 24px;
            font-weight: bold;
            color: #4ec9b0;
            min-height: 30px;
        }
    </style>
</head>
<body>
    <div style="font-size: 48px;">🎹</div>
    <button id="startBtn">Click to Enable Sound</button>
    <div id="status">Audio not started</div>
    
    <div class="controls">
        <div class="control-group">
            <label>Octave</label>
            <select id="octave">
                <option value="2">C2 (Low)</option>
                <option value="3">C3</option>
                <option value="4" selected>C4 (Middle)</option>
                <option value="5">C5</option>
                <option value="6">C6 (High)</option>
            </select>
        </div>
        <div class="control-group">
            <label>Volume</label>
            <input type="range" id="volume" min="0" max="100" value="50">
        </div>
    </div>
    
    <div class="note-display" id="noteDisplay"></div>
    
    <div class="keyboard-hint">
        <strong>Key Mapping:</strong><br>
        A-G → Notes A-G<br>
        Z,X,C,V,B,N,M → C,D,E,F,G,A,B<br>
        Numbers 1-7 → C,D,E,F,G,A,B<br>
        Other keys → Random note
    </div>
    
    <script>
        let audioContext = null;
        let isReady = false;
        let currentOctave = 4;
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
        
        // Map characters to notes
        function charToNote(char) {
            const c = char.toLowerCase();
            
            // Letters A-G map directly to notes
            if ('abcdefg'.includes(c)) {
                return c.toUpperCase();
            }
            
            // Z-M row maps to C-B
            const zRow = {'z':'C', 'x':'D', 'c':'E', 'v':'F', 'b':'G', 'n':'A', 'm':'B'};
            if (zRow[c]) return zRow[c];
            
            // Numbers 1-7 map to C-B
            const numMap = {'1':'C', '2':'D', '3':'E', '4':'F', '5':'G', '6':'A', '7':'B'};
            if (numMap[c]) return numMap[c];
            
            // Other keys: random note from scale
            const scale = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
            return scale[Math.floor(Math.random() * scale.length)];
        }
        
        document.getElementById('startBtn').addEventListener('click', async () => {
            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioContext.state === 'suspended') {
                await audioContext.resume();
            }
            isReady = true;
            document.getElementById('status').textContent = '✓ Ready! Start typing in the editor';
            document.getElementById('status').className = 'ready';
            document.getElementById('startBtn').textContent = 'Sound Enabled ✓';
            document.getElementById('startBtn').disabled = true;
            
            // Play a test chord
            playPianoNote(getFrequency('C', currentOctave));
            setTimeout(() => playPianoNote(getFrequency('E', currentOctave)), 100);
            setTimeout(() => playPianoNote(getFrequency('G', currentOctave)), 200);
        });
        
        document.getElementById('octave').addEventListener('change', (e) => {
            currentOctave = parseInt(e.target.value);
            if (isReady) playPianoNote(getFrequency('C', currentOctave));
        });
        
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
        
        // Listen for messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.type === 'playNote' && isReady) {
                const note = charToNote(message.char);
                const freq = getFrequency(note, currentOctave);
                playPianoNote(freq);
                
                // Display the note
                document.getElementById('noteDisplay').textContent = note + currentOctave;
            }
        });
    </script>
</body>
</html>`;
}

export function deactivate() {
    disablePianoKeys();
}
