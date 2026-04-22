# 🎛️ Votik

**Votik** is a premium, Electron-based desktop soundboard built specifically for gamers and streamers. It natively integrates [MyInstants.com](https://www.myinstants.com) alongside your own local audio files, allowing you to instantly play sound effects directly into your microphone feed (Discord, Roblox, VRChat) while simultaneously monitoring the audio through your own headphones.

![Votik](https://via.placeholder.com/800x400.png?text=Votik) <!-- Replace with an actual screenshot of the app -->

---

## ✨ Features

- **Dual-Audio Routing**: Streams audio to a Virtual Audio Cable (for your lobby/party to hear) and a secondary output (for you to hear) at the same time.
- **Embedded Web Soundboard**: Fully working injection of MyInstants.com. Every web button seamlessly overrides the browser audio entirely to use our Dual-Audio system.
- **Custom Local Sounds**: Add your own soundbites via the sidebar. Supports `.mp3`, `.wav`, `.ogg`, and more.
- **Drag & Drop**: Easily add new local sounds by dropping them right into the app.
- **Volume & Playback Controls**: Independent pause, play, and volume control for each track, along with a master volume slider.
- **Sleek UI**: Frameless, dark-mode design with a modern aesthetic, custom title bar, and system status indicators.

---

## 🛠️ Prerequisites

To run this project, you need two things installed on your system:

1. **[Node.js](https://nodejs.org/en/download/)**: The JavaScript runtime needed to run the Electron app. (Download the LTS version).
2. **VB-CABLE Virtual Audio Device**: This is required to trick Discord/Roblox into thinking your soundboard is a microphone.
   - Download it for free from [VB-Audio here](https://vb-audio.com/Cable/).
   - Install it (Run as Administrator) and restart your computer if asked.

---

## 🚀 Setup & Installation (A to Z)

### Step 1: Install Dependencies
1. Open your terminal or command prompt.
2. Navigate to this project's folder.
3. Run the following command to install Electron and other necessary packages:
   ```bash
   npm install
   ```

### Step 2: Configure Your System Audio
1. Ensure your **VB-Cable** is installed.
2. Open **Discord** (or Roblox/game settings).
3. Go to **Voice & Video** settings.
4. Set your **Input Device (Microphone)** to `CABLE Output (VB-Audio Virtual Cable)`.
5. *(Optional but recommended)*: Disable Krisp, Echo Cancellation, and Noise Suppression in Discord for the clearest soundboard audio.

### Step 3: Run the Application
1. In your terminal, run:
   ```bash
   npm start
   ```
2. The Votik application will open.

### Step 4: App Configuration
1. In the app's top toolbar, set the **VB-Cable Output** to `CABLE Input (VB-Audio Virtual Cable)`.
2. Set the **Monitor Speaker** to your primary headphones or speakers.
3. You are ready! Click any sound on the MyInstants page or add your own local files to the sidebar. You'll hear it in your headset, and your friends will hear it in voice chat.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + O` | Open file dialog to add local sounds |
| `Ctrl + B` | Toggle the side panel open/closed |
| `F5` | Refresh the embedded MyInstants page |
| `Alt + ←` | Go back a page in the webview |
| `Alt + →` | Go forward a page in the webview |

---

## 🧑‍💻 Built With
- **Electron** (Main & Renderer IPC)
- **Vanilla JavaScript** (Audio API, Webview Injection)
- **HTML5 / CSS3** (Custom UI, SVG Icons, CSS Animations)

## ✨ Credits
- **Built & Developed by:** [Blanktik](https://www.instagram.com/blanktik/)
- **Name Suggested by:** [Arjun.sync](https://www.instagram.com/_arjun.sync_/)

## 📄 License
This project is licensed under the MIT License.
