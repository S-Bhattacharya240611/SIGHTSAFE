/**
 * SIGHTSAFE - WebView Compatible Bundle (FIXED)
 * - Stricter thresholds (less false positives)
 * - Warnings auto-clear when threat moves away
 * - Audio-first design for blind users
 */

// ========== LOGIC ENGINE ==========
class SightSafeLogic {
    constructor() {
        this.useWasm = false;
        this.wasmInstance = null;
        console.log("SightSafe Logic Engine Initialized");
    }

    async init() {
        console.log("Logic engine initialized (JS fallback mode)");
        this.useWasm = false;
    }

    process(detections) {
        return this.processJS(detections);
    }

    processJS(detections) {
        let bestAction = { priorityIndex: 99, message: null, type: null };

        const PRIORITIES = {
            CRITICAL: 0,
            WARNING: 1,
            INFO: 2,
            IGNORE: 3
        };

        detections.forEach(obj => {
            let pIndex = PRIORITIES.IGNORE;
            let msg = null;

            const [x, y, w, h] = obj.bbox;
            const label = obj.class.toLowerCase();
            const centerX = x + (w / 2);
            const isCentered = centerX > 0.3 && centerX < 0.7;

            // STRICTER THRESHOLDS - Reduced false positives
            if (['car', 'truck', 'bus', 'motorcycle'].includes(label)) {
                // CRITICAL: Very large on screen (immediate danger)
                if ((h > 0.55 || w > 0.55) && isCentered) {
                    pIndex = PRIORITIES.CRITICAL;
                    msg = `STOP! ${label.toUpperCase()} VERY CLOSE!`;
                } 
                // WARNING: Medium size and centered (approaching)
                else if ((h > 0.3 || w > 0.35) && isCentered) {
                    pIndex = PRIORITIES.WARNING;
                    msg = `${label} approaching ahead.`;
                }
                // Ignore if small or not centered
            }
            else if (label === 'person') {
                // CRITICAL: Large person directly in path
                if ((h > 0.5 || w > 0.4) && isCentered) {
                    pIndex = PRIORITIES.CRITICAL;
                    msg = "STOP! Person directly ahead!";
                }
                // WARNING: Medium person in path
                else if ((h > 0.35 || w > 0.3) && isCentered) {
                    pIndex = PRIORITIES.WARNING;
                    msg = "Person ahead in your path.";
                }
            }
            else if (['bicycle', 'motorbike', 'dog'].includes(label)) {
                // WARNING: Only if large and centered
                if ((h > 0.4 || w > 0.4) && isCentered) {
                    pIndex = PRIORITIES.WARNING;
                    msg = `${label} obstacle ahead.`;
                }
            }
            else if (['stop sign', 'traffic light'].includes(label)) {
                // INFO: Traffic signals
                if (h > 0.25 && isCentered) {
                    pIndex = PRIORITIES.INFO;
                    msg = `${label} ahead.`;
                }
            }

            // 2. Prioritization - Keep highest priority only
            if (pIndex < bestAction.priorityIndex) {
                bestAction = { 
                    priorityIndex: pIndex, 
                    message: msg, 
                    type: pIndex === 0 ? 'danger' : 'warning' 
                };
            }
        });

        // Return null if no real threats (this clears warnings!)
        if (bestAction.priorityIndex === 99 || bestAction.priorityIndex >= PRIORITIES.INFO) {
            return null;
        }

        return {
            type: bestAction.type,
            message: bestAction.message
        };
    }
}

const logicEngine = new SightSafeLogic();

// ========== MAIN APP ==========

const CONFIG = {
    minConfidence: 0.65,  // Higher confidence = less false positives
    inferenceInterval: 150,  // Faster checks (6-7 FPS)
    speakInterval: 3000,  // 3 seconds between same alert
    alertClearDelay: 500,  // Clear visual after 500ms if no threat
};

class SightSafeApp {
    constructor() {
        this.video = document.getElementById('cameraFeed');
        this.canvas = document.getElementById('detectionOverlay');
        this.ctx = this.canvas.getContext('2d');

        this.statusDot = document.getElementById('systemStatusDot');
        this.statusText = document.getElementById('systemStatusText');
        this.alertBox = document.getElementById('priorityAlert');
        this.alertText = document.getElementById('alertText');
        this.alertIcon = document.getElementById('alertIcon');
        this.debugFps = document.getElementById('fpsCounter');
        this.debugObj = document.getElementById('objCounter');
        this.btnToggle = document.getElementById('btnToggle');

        this.model = null;
        this.isRunning = false;
        this.lastInferenceTime = 0;
        this.lastSpeakTime = 0;
        this.lastSpokenMessage = "";
        this.isSpeaking = false;
        this.lastAlertTime = 0;  // Track when last alert was shown

        this.synth = window.speechSynthesis;
        this.voice = null;

        this.init();
    }

    async init() {
        this.updateStatus('Initializing...', 'active');

        this.btnToggle.addEventListener('click', () => this.toggleSystem());

        // 1. Load Logic
        await logicEngine.init();

        // 2. Load ML Model
        this.updateStatus('Loading AI...', 'active');
        try {
            this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
            console.log("Model loaded successfully");
        } catch (e) {
            console.error("Model load failed", e);
            this.updateStatus('AI Error - No Internet', 'error');
            alert("Failed to load AI model. Please check your internet connection and restart the app.");
            return;
        }

        // 3. Setup Camera
        this.updateStatus('Requesting Camera...', 'active');
        await this.setupCamera();

        // 4. Setup Audio
        this.setupVoice();

        this.updateStatus('Ready', 'active');
        this.btnToggle.textContent = "Start System";
        
        // Announce ready state
        setTimeout(() => {
            this.speak("System ready. Tap start to begin.", true);
        }, 500);
    }

    async setupCamera() {
        const constraints = {
            audio: false,
            video: {
                facingMode: 'environment',
                width: { ideal: 640 },
                height: { ideal: 480 }
            }
        };

        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.video.srcObject = stream;

            return new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    this.resizeCanvas();
                    resolve();
                };
            });
        } catch (err) {
            console.error("Camera denied", err);
            this.updateStatus('Camera Error', 'error');
            alert("Camera permission required. Please enable camera access in settings and restart.");
        }
    }

    resizeCanvas() {
        this.canvas.width = this.video.videoWidth;
        this.canvas.height = this.video.videoHeight;
    }

    setupVoice() {
        const voices = this.synth.getVoices();
        this.voice = voices.find(v => v.lang.includes('en-IN')) || 
                     voices.find(v => v.lang.includes('en-US')) || 
                     voices.find(v => v.lang.includes('en')) || null;

        if (this.synth.onvoiceschanged !== undefined) {
            this.synth.onvoiceschanged = () => {
                const updatedVoices = this.synth.getVoices();
                this.voice = updatedVoices.find(v => v.lang.includes('en-IN')) || 
                           updatedVoices.find(v => v.lang.includes('en-US')) ||
                           updatedVoices.find(v => v.lang.includes('en')) || null;
            };
        }
    }

    toggleSystem() {
        if (this.isRunning) {
            this.stop();
        } else {
            this.start();
        }
    }

    start() {
        if (!this.model) {
            this.speak("Please wait, model is loading.", true);
            return;
        }
        
        this.isRunning = true;
        this.btnToggle.textContent = "Stop System";
        this.btnToggle.classList.add('stop');
        this.updateStatus('Scanning...', 'active');
        this.loop();
        
        // Audio confirmation for blind users
        this.speak("System active. Scanning environment.", true);
    }

    stop() {
        this.isRunning = false;
        this.btnToggle.textContent = "Start System";
        this.btnToggle.classList.remove('stop');
        this.updateStatus('Paused', 'active');
        this.hideAlert();
        
        // Audio confirmation
        this.speak("System stopped.", true);
    }

    async loop() {
        if (!this.isRunning) return;

        const now = Date.now();

        if (now - this.lastInferenceTime > CONFIG.inferenceInterval) {
            await this.detect();
            this.lastInferenceTime = now;
            
            // Update FPS counter
            const fps = Math.round(1000 / CONFIG.inferenceInterval);
            this.debugFps.textContent = fps;
        }

        requestAnimationFrame(() => this.loop());
    }

    async detect() {
        if (!this.model || this.video.readyState !== 4) return;

        const predictions = await this.model.detect(this.video);
        const validDetections = predictions.filter(p => p.score > CONFIG.minConfidence);
        this.debugObj.textContent = validDetections.length;

        this.draw(validDetections);

        const normalizedInput = validDetections.map(p => {
            return {
                class: p.class,
                score: p.score,
                bbox: [
                    p.bbox[0] / this.video.videoWidth,
                    p.bbox[1] / this.video.videoHeight,
                    p.bbox[2] / this.video.videoWidth,
                    p.bbox[3] / this.video.videoHeight
                ]
            };
        });

        const guidance = logicEngine.process(normalizedInput);

        const now = Date.now();

        if (guidance) {
            // THREAT DETECTED
            this.showAlert(guidance.type, guidance.message);
            this.lastAlertTime = now;
            
            // Audio alert (primary for blind users)
            this.manageVoice(guidance.message, guidance.type === 'danger');
        } else {
            // NO THREAT - Clear alert if it's been shown for a bit
            if (now - this.lastAlertTime > CONFIG.alertClearDelay) {
                this.hideAlert();
            }
        }
    }

    draw(predictions) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.font = '18px Inter';
        this.ctx.lineWidth = 3;

        predictions.forEach(prediction => {
            const [x, y, width, height] = prediction.bbox;
            const isDanger = ['car', 'bus', 'truck', 'motorcycle'].includes(prediction.class);

            this.ctx.strokeStyle = isDanger ? '#ef4444' : '#10b981';
            this.ctx.fillStyle = isDanger ? '#ef4444' : '#10b981';

            this.ctx.strokeRect(x, y, width, height);

            const text = `${prediction.class} ${Math.round(prediction.score * 100)}%`;
            const textWidth = this.ctx.measureText(text).width;
            this.ctx.fillRect(x, y > 25 ? y - 30 : y, textWidth + 12, 28);

            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillText(text, x + 6, y > 25 ? y - 8 : y + 20);
        });
    }

    showAlert(type, message) {
        this.alertBox.classList.remove('hidden');
        this.alertText.textContent = message;
        this.alertBox.className = `priority-alert ${type}`;
        this.alertIcon.textContent = type === 'danger' ? '🛑' : '⚠️';
    }

    hideAlert() {
        this.alertBox.classList.add('hidden');
    }

    speak(message, forceInterrupt = false) {
        const now = Date.now();

        // Don't repeat same message too quickly
        if (!forceInterrupt && 
            (this.isSpeaking || 
             (now - this.lastSpeakTime < CONFIG.speakInterval && this.lastSpokenMessage === message))) {
            return;
        }

        // Critical messages interrupt everything
        if (forceInterrupt) {
            this.synth.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(message);
        if (this.voice) utterance.voice = this.voice;
        
        // Faster speech for danger, normal for others
        utterance.rate = forceInterrupt ? 1.2 : 1.1;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;  // Max volume for blind users

        utterance.onstart = () => { 
            this.isSpeaking = true; 
        };
        
        utterance.onend = () => {
            this.isSpeaking = false;
            this.lastSpeakTime = Date.now();
            this.lastSpokenMessage = message;
        };

        this.synth.speak(utterance);
    }

    manageVoice(message, isDanger) {
        // Danger messages always interrupt
        this.speak(message, isDanger);
    }

    updateStatus(msg, state) {
        this.statusText.textContent = msg;
        this.statusDot.className = `status-dot ${state}`;
    }
}

// Start App when DOM Ready
window.addEventListener('DOMContentLoaded', () => {
    window.sightSafe = new SightSafeApp();
});
