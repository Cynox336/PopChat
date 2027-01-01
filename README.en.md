<p align="right">
  <a href="README.md"><img src="docs/es.svg" width="24" alt="Flag of Spain"> Español</a> &nbsp;|&nbsp;
  <img src="docs/en.svg" width="24" alt="Flag of the United Kingdom"> <b>English</b>
</p>

# PopChat Overlay

Put your Twitch chat on top of your game. You can use it in two ways:

- **For yourself, always visible:** read the chat while you play, without needing a second monitor or your phone.
- **With channel points:** the chat appears for a while when someone redeems the reward you choose, on your screen, on stream through OBS, or both.

**[Download for Windows](https://github.com/Cynox336/PopChat/releases/latest)**

## Requirements

- Windows.
- A Twitch account.
- Only for redemptions: channel points turned on. If your channel is not an Affiliate or Partner, Twitch may not let the program read redemptions.
- Only to show the chat on stream: OBS.

## Installation

1. Download `PopChat-Overlay-Instalador` from [Releases](https://github.com/Cynox336/PopChat/releases/latest) and open it.
2. Accept the administrator permission that Windows asks for.
3. Choose the language, the folder, and whether you want shortcuts on the desktop and in the Start menu. If you do not change it, the folder is `C:\Program Files (x86)\PopChat Overlay`.

If you delete the shortcuts, you can open the program with `PopChat Overlay.exe`, in the folder where you installed it.

Windows may show “Windows protected your PC” because the installer is not digitally signed. To continue, click **More info** and then **Run anyway**.

## Setup (only once)

First, click **Connect to Twitch** and authorize with your channel account. The program does not see your password. Then follow the steps for the way you want to use it.

### Keep the chat always on your screen

1. Check **Show on my monitor** and **Always show chat**.
2. If you do not want the chat on stream, uncheck **Show in OBS** and leave **Hide from screenshots and recordings** checked.
3. Click **Move or resize** to place it where it does not get in your way.

You do not need to create a reward or use OBS.

### Show the chat when points are redeemed

1. **Create the reward** in the Twitch Creator Dashboard, under Channel Points.
2. **Choose the reward** from the list in the program, and how long the chat stays visible.
3. **To see it on your screen**, check “Show on my monitor”.
4. **To show it on stream**, check “Show in OBS”. In OBS, add a Browser source with `http://127.0.0.1:4747/overlay` and the size of your canvas (for example, 1920 × 1080). The chat appears in the same place and size as on your screen. Do not move the source in OBS: use “Move or resize” in the program.
5. Click **Test**. It does not spend points.

### See your alerts while you play (optional)

1. Under “Stream alerts”, paste the link to your Streamlabs, StreamElements or similar alerts. It is the same one you use in OBS.
2. Click **Move or resize** to place them where they do not bother you, then **Save**. You can also type the position and size in pixels. The alert adapts to the window size.
3. To test them, click **Open my alerts site** and send a test alert from there. The app cannot send them.

To hear them, check **Hear on my PC** and set their volume, which does not change the stream's. If OBS captures your PC audio, the stream will hear them twice.

For your viewers, keep the alerts source you already have in OBS. If you prefer to show or hide them from the app, check **Show in OBS** in that section and replace that source with the address shown. Their position and size on stream are always chosen in OBS.

## Everyday use

- **OBS:** open it before or after the program; the source connects by itself. The program only needs to be open the first time.
- **Closing the panel:** the program keeps running next to the Windows clock. To quit, right-click the icon and click “Exit”.
- **Moving the chat:** click “Move or resize”, drag it or pull an edge, then click “Save”.
- **Hiding the chat instantly:** `Ctrl+Shift+H`.
- **Game mode:** use borderless window. In exclusive fullscreen, the chat may not show over the game.
- **Chat GIFs:** they appear as text. To see them, check “Show chat GIFs”.
- **Opening with OBS:** click “Open when OBS starts…” and follow the steps.
- **Language:** change it in “Program”, under “Idioma / Language”.

## Updates

The program looks for new versions on GitHub when it opens and every 6 hours. If there is one, it tells you, and only downloads it if you click **Update**.

## Privacy

- Your settings and session are stored on your PC, in `%APPDATA%\PopChat Overlay`. The session is encrypted with your Windows user. Do not share that folder.
- Your alerts link is private, and anyone who has it can see them. It is stored unencrypted in that folder, and the program only uses it to open the alerts page.
- “Disconnect” deletes the session from your PC and revokes access on Twitch.
- With 7TV and BTTV emotes turned on, the program queries those services with your channel's public ID.

## For developers

With [Node.js](https://nodejs.org) installed, `Iniciar.bat` opens the program from source and `npm test` runs the tests.

To publish a version, raise the `version` number in `package.json` and push the change to `main`. GitHub builds the installer and publishes it in Releases.
