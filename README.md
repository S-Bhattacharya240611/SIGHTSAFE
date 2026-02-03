# SIGHTSAFE

**Assistive Vision Application for the Visually Impaired**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Platform](https://img.shields.io/badge/Platform-Android%207.0%2B-green.svg)](https://www.android.com/)

## 🎯 Overview

SIGHTSAFE is a real-time object detection application designed specifically for visually impaired individuals. Using AI-powered computer vision and audio guidance, it helps users navigate their environment safely by detecting and alerting them to potential obstacles, vehicles, and pedestrians.

## ✨ Features

### Core Functionality
- **Real-Time Object Detection**: Powered by TensorFlow.js and COCO-SSD model
- **Audio-First Design**: Voice alerts optimized for blind users
- **Priority-Based Warnings**: Critical (STOP) vs. Warning levels
- **Smart Detection Logic**: Only alerts for objects in the user's path
- **Auto-Clearing Alerts**: Warnings disappear when threats move away
- **Low False Positives**: Stricter thresholds for accurate detection

### Technical Features
- **WebView-Based Architecture**: Web app wrapped in Android native app
- **Offline Processing**: All detection happens on-device (after initial model download)
- **Battery Optimized**: 6-7 FPS inference to conserve power
- **Hardware Accelerated**: GPU-accelerated rendering

### Detected Objects
- 🚗 Vehicles (cars, trucks, buses, motorcycles)
- 👤 People and pedestrians
- 🚴 Bicycles and obstacles
- 🚦 Traffic signals (informational)

## 📱 Installation

### Requirements
- Android 7.0 (API 24) or higher
- Camera permission
- Microphone permission (for TTS)
- Internet connection (first launch only)

### Install from APK
1. Download `SIGHTSAFE-v1.0.1-FINAL.apk`
2. Enable "Install from Unknown Sources" in Settings
3. Install the APK
4. Grant Camera and Audio permissions when prompted

## 🚀 Usage

1. **Launch the app** - Wait for "System ready" voice confirmation
2. **Tap "Start System"** - Hear "System active. Scanning environment."
3. **Point camera forward** - Hold phone in portrait mode
4. **Listen for alerts**:
   - **STOP alerts**: Immediate danger (vehicles/people very close)
   - **Warning alerts**: Approaching hazards
5. **Tap "Stop System"** to pause

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│          Android WebView App            │
├─────────────────────────────────────────┤
│  Camera API  →  Video Stream            │
├─────────────────────────────────────────┤
│  TensorFlow.js + COCO-SSD (MobileNet)  │
├─────────────────────────────────────────┤
│  Detection Logic Engine (JavaScript)    │
├─────────────────────────────────────────┤
│  Audio Output (Web Speech API)          │
└─────────────────────────────────────────┘
```

### Tech Stack
- **Frontend**: HTML5, CSS3, JavaScript (ES6)
- **ML Framework**: TensorFlow.js
- **Model**: COCO-SSD (MobileNet v2 Lite)
- **Android**: Java, WebView
- **Audio**: Web Speech Synthesis API

## 📂 Project Structure

```
SIGHTSAFE/
├── index.html              # Main web app UI
├── app-bundle.js          # Application logic (WebView compatible)
├── style.css              # UI styling
├── manifest.json          # PWA manifest
├── android/               # Android project
│   ├── app/
│   │   ├── src/main/
│   │   │   ├── assets/    # Web app files
│   │   │   ├── java/      # MainActivity.java
│   │   │   └── res/       # Android resources
│   │   └── build.gradle
│   └── build.gradle
└── README.md
```

## 🔧 Building from Source

### Prerequisites
- Android Studio
- JDK 17+
- Gradle 8.0+
- Android SDK (API 34)

### Build Steps

1. **Clone the repository**
```bash
git clone https://github.com/YOUR_USERNAME/SIGHTSAFE.git
cd SIGHTSAFE
```

2. **Open in Android Studio**
```bash
# Open the android/ folder in Android Studio
```

3. **Build APK**
```bash
cd android
./gradlew assembleDebug
```

4. **Output**
```
android/app/build/outputs/apk/debug/app-debug.apk
```

## ⚙️ Configuration

### Detection Thresholds (in `app-bundle.js`)

```javascript
const CONFIG = {
    minConfidence: 0.65,      // Detection confidence (0-1)
    inferenceInterval: 150,   // MS between detections
    speakInterval: 3000,      // MS between same alerts
    alertClearDelay: 500,     // MS to clear old alerts
};
```

### Threat Levels

| Object Type | Critical Threshold | Warning Threshold |
|-------------|-------------------|-------------------|
| Vehicles    | >55% screen size  | >30% screen size  |
| People      | >50% screen size  | >35% screen size  |
| Obstacles   | >40% screen size  | N/A               |

*All thresholds require object to be centered (30-70% of frame)*

## 🎨 Customization

### Modify Detection Rules
Edit the `processJS()` function in `app-bundle.js`:

```javascript
if (['car', 'truck', 'bus'].includes(label)) {
    if ((h > 0.55 || w > 0.55) && isCentered) {
        // Your custom logic here
    }
}
```

### Change Voice Settings
Modify in `setupVoice()` function:

```javascript
utterance.rate = 1.2;    // Speed (0.1 - 10)
utterance.volume = 1.0;  // Volume (0 - 1)
utterance.pitch = 1.0;   // Pitch (0 - 2)
```

## 🧪 Testing

### Manual Testing Checklist
- [ ] App launches and loads AI model
- [ ] Camera permission granted
- [ ] Voice says "System ready"
- [ ] Start button triggers scanning
- [ ] Detects vehicles >30% of frame
- [ ] Detects people >35% of frame
- [ ] Warnings clear when object moves away
- [ ] No false positives for distant objects
- [ ] Audio alerts are clear and timely

## 🐛 Known Issues

1. **Internet Required**: First launch needs internet to download TensorFlow.js model
2. **Browser Compatibility**: WebView must support getUserMedia API
3. **Performance**: Lower-end devices may experience lag

## 🚧 Future Improvements

- [ ] Offline model bundling
- [ ] Hindi and regional language support
- [ ] Haptic feedback for deaf-blind users
- [ ] Distance estimation
- [ ] GPS integration for location context
- [ ] Cloud-based model updates
- [ ] User feedback mechanism
- [ ] Professional app icon and branding
- [ ] Release APK signing

## 👥 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- TensorFlow.js team for the ML framework
- COCO dataset contributors
- Web Speech API developers
- The visually impaired community for inspiration

## 📞 Contact

For questions, suggestions, or collaboration:
- **Project**: [SIGHTSAFE on GitHub](https://github.com/YOUR_USERNAME/SIGHTSAFE)
- **Issues**: [Report bugs here](https://github.com/YOUR_USERNAME/SIGHTSAFE/issues)

## 🏆 Awards & Recognition

*Developed for submission to Pradhan Mantri Rashtriya Bal Puraskar*

---

**Made with ❤️ for accessibility and inclusion**

*SIGHTSAFE - Empowering independence through AI*
