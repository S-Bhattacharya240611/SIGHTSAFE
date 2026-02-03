import { logicEngine } from './wasm_bridge.js';

// Configuration
const CONFIG = {
    minConfidence: 0.6, // Only trust reliable detections
    inferenceInterval: 200, // Run ML every 200ms (5 FPS) to save battery
    speakInterval: 2500, // Don't repeat alerts too often (2.5s)
};

class SightSafeApp {
    constructor() {
        // DOM Elements
        this.video = document.getElementById('cameraFeed');
        this.canvas = document.getElementById('detectionOverlay');
        this.ctx = this.canvas.getContext('2d');

        // UI Elements
        this.statusDot = document.getElementById('systemStatusDot');
        this.statusText = document.getElementById('systemStatusText');
        this.alertBox = document.getElementById('priorityAlert');
        this.alertText = document.getElementById('alertText');
        this.alertIcon = document.getElementById('alertIcon');
        this.debugFps = document.getElementById('fpsCounter');
        this.debugObj = document.getElementById('objCounter');
        this.btnToggle = document.getElementById('btnToggle');

        // State
        this.model = null;
        this.isRunning = false;
        this.lastInferenceTime = 0;
        this.lastSpeakTime = 0;
        this.isSpeaking = false;

        // Voice
        this.synth = window.speechSynthesis;
        this.voice = null;

        this.init();
    }

    async init() {
        this.updateStatus('Initializing...', 'active');

        // Setup Button
        this.btnToggle.addEventListener('click', () => this.toggleSystem());

        // 1. Load Logic
        await logicEngine.init();

        // 2. Load ML Model
        this.updateStatus('Loading AI...', 'active');
        try {
            this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' }); // Use Lite model for mobile
            console.log("Model loaded");
        } catch (e) {
            console.error("Model load failed", e);
            this.updateStatus('AI Error', 'error');
            return;
        }

        // 3. Setup Camera
        this.updateStatus('Requesting Camera...', 'active');
        await this.setupCamera();

        // 4. Setup Audio
        this.setupVoice();

        this.updateStatus('Ready', 'active');
        this.btnToggle.textContent = "Start System";
    }

    async setupCamera() {
        const constraints = {
            audio: false,
            video: {
                facingMode: 'environment', // Use rear camera
                // Request ideal mobile resolution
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
            this.updateStatus('Cam Permission Needed', 'error');
            alert("Camera permission is required for this app to work.");
        }
    }

    resizeCanvas() {
        this.canvas.width = this.video.videoWidth;
        this.canvas.height = this.video.videoHeight;
    }

    setupVoice() {
        // Try to get a decent English voice
        const voices = this.synth.getVoices();
        this.voice = voices.find(v => v.lang.includes('en-IN')) || voices.find(v => v.lang.includes('en-US')) || null;

        if (this.synth.onvoiceschanged !== undefined) {
            this.synth.onvoiceschanged = () => {
                const updatedVoices = this.synth.getVoices();
                this.voice = updatedVoices.find(v => v.lang.includes('en-IN')) || updatedVoices.find(v => v.lang.includes('en-US')) || null;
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
        this.isRunning = true;
        this.btnToggle.textContent = "Stop System";
        this.btnToggle.classList.add('stop');
        this.updateStatus('Scanning...', 'active');
        this.loop();

        // Speak start confirmation
        this.speak("System Active. Scanning.");
    }

    stop() {
        this.isRunning = false;
        this.btnToggle.textContent = "Start System";
        this.btnToggle.classList.remove('stop');
        this.updateStatus('Paused', 'active');
        this.hideAlert();
    }

    async loop() {
        if (!this.isRunning) return;

        const now = Date.now();

        // Throttle Inference for performance check
        if (now - this.lastInferenceTime > CONFIG.inferenceInterval) {
            await this.detect();
            this.lastInferenceTime = now;

            // Debug FPS
            this.debugFps.textContent = Math.round(1000 / (now - (this.lastInferenceTime - CONFIG.inferenceInterval)));
        }

        requestAnimationFrame(() => this.loop());
    }

    async detect() {
        if (!this.model || this.video.readyState !== 4) return;

        // TF.js Inference
        const predictions = await this.model.detect(this.video);

        // Filter predictions
        const validDetections = predictions.filter(p => p.score > CONFIG.minConfidence);
        this.debugObj.textContent = validDetections.length;

        // Draw Bounding Boxes (Debug/User Visibility)
        this.draw(validDetections);

        // Normalize Detections for Logic Engine
        // box format: [x, y, width, height] (pixels)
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

        // Run Logic (WASM/JS fallback)
        const guidance = logicEngine.process(normalizedInput);

        // Handle Output
        if (guidance) {
            this.showAlert(guidance.type, guidance.message);
            this.manageVoice(guidance.message, guidance.type === 'danger'); // High priority interrupts
        } else {
            this.hideAlert();
        }
    }

    draw(predictions) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.font = '16px Inter';
        this.ctx.lineWidth = 4;

        predictions.forEach(prediction => {
            const [x, y, width, height] = prediction.bbox;
            const isDanger = ['car', 'bus', 'truck'].includes(prediction.class);

            this.ctx.strokeStyle = isDanger ? '#ef4444' : '#10b981';
            this.ctx.fillStyle = isDanger ? '#ef4444' : '#10b981';

            this.ctx.strokeRect(x, y, width, height);

            // Label background
            const text = `${prediction.class} ${Math.round(prediction.score * 100)}%`;
            const textWidth = this.ctx.measureText(text).width;
            this.ctx.fillRect(x, y > 20 ? y - 25 : y, textWidth + 10, 25);

            // Text
            this.ctx.fillStyle = '#000000';
            this.ctx.fillText(text, x + 5, y > 20 ? y - 7 : y + 18);
        });
    }

    // --- Output System ---

    showAlert(type, message) {
        this.alertBox.classList.remove('hidden');
        this.alertText.textContent = message;
        this.alertBox.className = `priority-alert ${type}`; // danger or warning
        this.alertIcon.textContent = type === 'danger' ? '🛑' : '⚠️';
    }

    hideAlert() {
        this.alertBox.classList.add('hidden');
    }

    speak(message, forceInterrupt = false) {
        const now = Date.now();

        // Don't spam unless it's critical
        if (!forceInterrupt && (this.isSpeaking || (now - this.lastSpeakTime < CONFIG.speakInterval))) {
            return;
        }

        if (forceInterrupt) {
            this.synth.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(message);
        if (this.voice) utterance.voice = this.voice;
        utterance.rate = 1.1; // Slightly faster for utility
        utterance.pitch = 1.0;

        utterance.onstart = () => { this.isSpeaking = true; };
        utterance.onend = () => {
            this.isSpeaking = false;
            this.lastSpeakTime = Date.now();
        };

        this.synth.speak(utterance);
    }

    manageVoice(message, isDanger) {
        // Special logic: If danger, interrupt immediately.
        // If warning, wait for slot.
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
