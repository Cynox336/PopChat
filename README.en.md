<p align="right">
  <a href="README.md"><img src="docs/es.svg" width="24" alt="Flag of Spain"> Español</a> &nbsp;|&nbsp;
  <img src="docs/en.svg" width="24" alt="Flag of the United Kingdom"> <b>English</b>
</p>

# PopChat Overlay

Shows your Twitch chat in OBS and over your game when someone redeems a channel point reward.

**[Download for Windows](https://github.com/Cynox336/PopChat/releases/latest)**

## Requirements

- Windows.
- A Twitch Affiliate or Partner channel, which channel points require.
- OBS, if you want to show the chat on stream.

## Installation

1. Download `PopChat-Overlay-Instalador` from [Releases](https://github.com/Cynox336/PopChat/releases/latest) and open it.
2. Choose the language, the folder, and whether you want shortcuts on the desktop and in the Start menu.

If you delete the shortcuts, you can open the program with `PopChat Overlay.exe`, in the folder where you installed it.

Windows may show “Windows protected your PC” because the installer is not digitally signed. To continue, click **More info** and then **Run anyway**.

## Setup (only once)

1. **Create the reward** in the Twitch Creator Dashboard, under Channel Points.
2. **Click “Connect to Twitch”** in PopChat Overlay and authorize with your channel account. The program does not see your password.
3. **Choose the reward** from the list.
4. **In OBS**, add a Browser source with `http://127.0.0.1:4747/overlay` and the size of your canvas (for example, 1920 × 1080). The chat appears in the same place and size as on your screen. Do not move the source in OBS: use “Move or resize” in the program.
5. Click **Test**. It does not spend points.

## Everyday use

- **OBS:** open it before or after the program; the source connects by itself. The program only needs to be open the first time.
- **Closing the panel:** the program keeps running next to the Windows clock. To quit, right-click the icon and click “Exit”.
- **Moving the chat:** click “Move or resize”, drag it or pull an edge, then click “Save”.
- **Always show chat:** keeps the chat on your screen and in OBS, even without redemptions.
- **Hiding the chat instantly:** `Ctrl+Shift+H`.
- **Game mode:** use borderless window. In exclusive fullscreen, the chat may not show over the game.
- **Chat GIFs:** they appear as text. To see them, check “Show chat GIFs”.
- **Opening with OBS:** click “Open when OBS starts…” and follow the steps.
- **Language:** change it in “Program”, under “Idioma / Language”.

## Updates

The program looks for new versions on GitHub when it opens and every 6 hours. If there is one, it tells you, and only downloads it if you click **Update**.

## Privacy

- Your settings and session are stored on your PC, in `%APPDATA%\PopChat Overlay`. The session is encrypted with your Windows user. Do not share that folder.
- “Disconnect” deletes the session from your PC and revokes access on Twitch.
- With 7TV and BTTV emotes turned on, the program queries those services with your channel's public ID.

## For developers

With [Node.js](https://nodejs.org) installed, `Iniciar.bat` opens the program from source and `npm test` runs the tests.

To publish a version, raise the `version` number in `package.json` and push the change to `main`. GitHub builds the installer and publishes it in Releases.
