# Fretwork: install it on your phone, and update it later

Fretwork is an "installable web app" (a PWA). It's a small website that Chrome on Android can install
to your home screen. After you open it once, it keeps a copy on the phone and works with no internet.

To get it onto your phone, the files have to be online at a secure (https) address once. We use
**GitHub Pages**, which is free. You do Part 1 once, then Part 2 on the phone. Part 3 is for updates.

---

## Part 1: Put the app online (one time, about 10 minutes, on your PC)

### 1. Create a free GitHub account
1. Go to https://github.com/signup and create an account. Choose a short username, because it becomes part
   of your app's address (for example `yourname.github.io/fretwork`).
2. Confirm your email when GitHub asks.

### 2. Create an empty "repository" (a folder on GitHub)
1. Signed in to GitHub, go to https://github.com/new
2. **Repository name:** `fretwork`
3. Choose **Public**. (Free GitHub Pages needs a public repository. People could see the app's code,
   but nothing personal is in it. Your practice history is stored only on your phone, never on GitHub.)
4. Leave every other option as it is. Don't add a README. Click **Create repository**.
5. Copy the address it shows, which looks like `https://github.com/yourname/fretwork.git`.

### 3. Upload the app with the publish script
1. Open **PowerShell** (press the Windows key, type `PowerShell`, press Enter).
2. Paste this and press Enter:

   ```powershell
   powershell -ExecutionPolicy Bypass -File "$HOME\Desktop\Guitar Practice App\tools\publish.ps1"
   ```

3. The first time, it asks three things:
   - **Your name**: anything you like. It is shown on GitHub next to each update.
   - **Email**: to keep your real email private, use the "noreply" address GitHub shows at
     https://github.com/settings/emails (it looks like `12345+yourname@users.noreply.github.com`).
   - **GitHub repository address**: paste the address from step 2.5.
4. A browser window opens asking you to sign in to GitHub and allow "Git Credential Manager".
   Sign in and allow it. This only happens once.
5. When it finishes, it prints your app's address, e.g. `https://yourname.github.io/fretwork/`.

### 4. Turn on GitHub Pages
1. On GitHub, open your `fretwork` repository, click **Settings**, then **Pages** (left side menu).
2. Under **Build and deployment** → **Source**, choose **Deploy from a branch**.
3. Under **Branch**, choose **main** and **/ (root)**, then click **Save**.
4. Wait a minute or two. Refresh the page; it shows "Your site is live at …".
   Open that link on your PC to check it works.

---

## Part 2: Install on your Android phone

1. On the phone, open **Chrome** (not Samsung Internet or another browser).
2. Go to your app's address (e.g. `https://yourname.github.io/fretwork/`).
3. Wait for it to load fully, then tap the **⋮** menu (top right) → **Add to Home screen** → **Install**.
   (Chrome may show an **Install app** banner instead; that does the same thing.)
4. Open **Fretwork** from your home screen. It opens full screen, like a normal app.
5. Tap the gear icon (top right) to open Settings. When the bottom line says *"ready to work offline"*, it's saved.
6. **Test it offline:** turn on Aeroplane mode, close the app fully (swipe it away), then open it again.
   It should work normally. Turn Aeroplane mode off afterwards.

Tips
- Pick your key once with the **Key** button at the top: every tab follows it.
- **Play**, the tempo (− / +) and the **Drone** live in the bar just above the tabs, on every screen.
- **Scales**: scales and modes on the neck. **Exercises**: scale drills, exercises and your own licks.
  **Chords**: key chords, progressions, a trainer, and alternate tunings. **Practice**: metronome, timer and progress.
- Tap **More ▾** or **Show chord charts ▾** whenever you want the extra detail.
- Turn your phone sideways to see the neck horizontally. Hold it upright for a vertical neck.
- The screen stays awake while the metronome, a drone, playback or the practice timer is running.
- If there's no sound, check the phone isn't on silent and the media volume is up.

---

## Part 3: Updating the app later

Whenever the app changes (for example, you ask Claude to add licks or features):

1. On your PC, run the same command as before:

   ```powershell
   powershell -ExecutionPolicy Bypass -File "$HOME\Desktop\Guitar Practice App\tools\publish.ps1"
   ```

   It stamps a new version number and uploads the changes. No questions this time.
2. Wait a minute or two for GitHub to publish.
3. On the phone, open Fretwork **with internet on**. After a few seconds it shows
   *"A new version of Fretwork is ready"*. Tap **Update now**.
   (If you don't see it, close the app fully and open it again.)

Your practice history and settings are kept through updates.

---

## Part 4: Share it with others

Just send people your app's address (for example `https://yourname.github.io/fretwork/`) by text,
email or WhatsApp. There's nothing else to set up and it's free for everyone.

- **Android:** open the link in **Chrome** → **⋮** menu → **Add to Home screen** → **Install** (same as Part 2).
- **iPhone / iPad:** open the link in **Safari** → the **Share** button (square with an arrow) →
  **Add to Home Screen** → **Add**. On iPhone, flip the silent switch off, or there's no sound.
- **Computer:** just open the link in Chrome or Edge. Chrome and Edge also show an install icon in the address bar.

Each person gets the app working offline on their own device, with their own key, practice history and
"My licks", saved only on their device. Nobody can see anyone else's data, and you can't see theirs.
When you publish an update (Part 3), everyone gets the "Update now" message the next time they open
the app with internet on.

---

## Your practice history (backups)

Your history lives only on your phone, inside Chrome's storage. It will be lost if you uninstall the app,
reset the phone, or clear Chrome's site data. Now and then, tap the gear icon (top right) → **Save backup file**.
To bring it back, use **Restore from file**.

---

## Trying the app on your PC (optional)

Run this in PowerShell, then open http://localhost:8080 in Edge or Chrome. Press Ctrl+C to stop.

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\Desktop\Guitar Practice App\tools\preview.ps1"
```

---

## Why a web app and not a "real" Android app (APK)?

| | Web app (what you have) | Real Android app (APK) |
|---|---|---|
| Set-up on your PC | Nothing extra | Android Studio (about 10 GB) and a signing key |
| Installing | From Chrome, in two taps | Allow "install unknown apps", then copy the file over, or pay to use the Play Store |
| Updating | Run one script, tap "Update now" | Rebuild, copy and reinstall each time |
| Works offline | Yes, after the first visit | Yes |
| Limits | Can't run in the background with the screen off | Can do more, but this app doesn't need it |

---

## If something goes wrong

- **"Add to Home screen" only makes a shortcut, or there's no Install option:** make sure you're using Chrome
  and the `https://…github.io/…` address, and let the page finish loading before you open the menu.
- **The publish script says "rejected" or "failed to push":** check you created the repository *empty*
  (no README), and that the address you pasted is right. To change the address, run
  `git -C "$HOME\Desktop\Guitar Practice App" remote set-url origin NEW-ADDRESS`.
- **GitHub page shows 404:** wait a couple of minutes after turning Pages on, and check you chose the
  **main** branch and **/ (root)**.
