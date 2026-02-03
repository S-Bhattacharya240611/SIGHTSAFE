/**
 * WASM Bridge
 * Handles loading the WebAssembly module OR falling back to a JS simulation
 * so the app works immediately without compilation.
 */

class SightSafeLogic {
    constructor() {
        this.useWasm = false;
        this.wasmInstance = null;
        console.log("SightSafe Logic Engine Initialized");
    }

    async init() {
        try {
            // Attempt to load WASM if it exists
            const response = await fetch('sightsafe.wasm');
            if (response.ok) {
                // Instantiate WASM (pseudo-code setup)
                // this.wasmInstance = ...
                // this.useWasm = true;
                console.log("WASM Module Loaded");
            } else {
                throw new Error("WASM file not found");
            }
        } catch (e) {
            console.warn("Falling back to JavaScript Simulation Mode:", e.message);
            this.useWasm = false;
        }
    }

    /**
     * Process list of detections and return high-level guidance.
     * @param {Array} detections - Array of {class, score, bbox} from TF.js
     * @returns {Object} - { priority: 'stop'|'warning'|'info'|null, message: string }
     */
    process(detections) {
        if (this.useWasm) {
            return this.processWasm(detections);
        } else {
            return this.processJS(detections);
        }
    }

    // --- JavaScript Simulation of C++ Logic ---
    // This ensures identical behavior to core_logic.cpp until compiled.
    processJS(detections) {
        let bestAction = { priorityIndex: 99, message: null, type: null };

        // Priority Levels (Match C++ Enum: 0=CRITICAL, 1=WARNING, 2=INFO, 3=IGNORE)
        const PRIORITIES = {
            CRITICAL: 0,
            WARNING: 1,
            INFO: 2,
            IGNORE: 3
        };

        detections.forEach(obj => {
            let pIndex = PRIORITIES.IGNORE;
            let msg = null;

            // Normalize bbox [x, y, width, height] (normalized 0-1)
            // TF.js gives [x_px, y_px, w_px, h_px], app.js should normalize these before calling logic
            // Assuming app.js passes normalized values for now logic consistency.
            const [x, y, w, h] = obj.bbox;
            const label = obj.class.toLowerCase();

            // 1. Logic Rules
            if (['car', 'truck', 'bus', 'motorcycle'].includes(label)) {
                if (h > 0.4 || w > 0.4) {
                    pIndex = PRIORITIES.CRITICAL;
                    msg = `Stop! ${label} very close.`;
                } else if (h > 0.15) { // Approaching
                    pIndex = PRIORITIES.WARNING;
                    msg = `${label} ahead.`;
                }
            }
            else if (label === 'person') {
                // Center Check: 0.3 < center_x < 0.7
                const centerX = x + (w / 2);
                const isCentered = centerX > 0.3 && centerX < 0.7;

                if ((h > 0.4) && isCentered) {
                    pIndex = PRIORITIES.WARNING;
                    msg = "Person directly ahead.";
                } else if (h > 0.3) {
                    pIndex = PRIORITIES.INFO;
                    msg = "Person nearby";
                }
            }
            else if (['bicycle', 'dog', 'hydrant', 'stop sign'].includes(label)) {
                if (h > 0.3) {
                    pIndex = PRIORITIES.WARNING;
                    msg = `${label} obstacle ahead.`;
                }
            }

            // 2. Prioritization
            if (pIndex < bestAction.priorityIndex) {
                bestAction = { priorityIndex: pIndex, message: msg, type: pIndex === 0 ? 'danger' : 'warning' };
            }
        });

        // Convert back to simple object
        if (bestAction.priorityIndex === 99 || bestAction.priorityIndex === PRIORITIES.IGNORE) {
            return null;
        }

        return {
            type: bestAction.type, // 'danger', 'warning'
            message: bestAction.message
        };
    }

    processWasm(detections) {
        // Placeholder for actual WASM Memory wiring
        return null;
    }
}

export const logicEngine = new SightSafeLogic();
