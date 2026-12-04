# To My Future Self

<img src="app/logo.png" alt="To My Future Self sprout logo" width="88">

A local goal planner for building a tree of goals, tracking completion, and keeping a history of milestones.

## Install on Windows

Download `To-My-Future-Self-Setup.exe` from **Assets** on the release page and open it on a 64-bit Windows PC. The installer is unsigned. If the release provides `SHA256SUMS.txt`, compare it with `Get-FileHash .\To-My-Future-Self-Setup.exe -Algorithm SHA256` in PowerShell. After installation, open **To My Future Self** from the Start menu. The installed app works offline and uses its own local data.

To bring over browser goals, open the browser app at its usual address, choose **Export JSON**, then use **Import JSON** in the desktop app. The browser and desktop copies are independent after import. On the desktop, **Export JSON** writes a backup to Downloads.

## Develop and test

From the project folder on 64-bit Windows, with Node.js 24 and npm installed:

```powershell
npm ci
npm test
npm start
npm run make
```

`npm start` opens a separate desktop preview for testing. Each launch uses a fresh test profile so it can safely be used with sample goals. `npm run make` builds the installer and its `SHA256SUMS.txt` under `out/<version>/make/`. Use the packaged app for checks that require closing and reopening the same profile.

(AI Disclosure: This project was built with assistance from Codex)
## Run the browser version

1. Open PowerShell in the folder containing this README. Install Python 3 if `py -3 --version` is unavailable.
2. Keep PowerShell open while the server runs.

   ```powershell
   py -3 -m http.server 8765 --bind 127.0.0.1 --directory app
   ```

3. Open [To My Future Self](http://127.0.0.1:8765/) in your regular browser profile. Use the same hostname, port, and profile each time. To stop the server, press Ctrl+C in PowerShell.

If the page returns 404, run `Test-Path .\app\index.html` in a second PowerShell window in the project folder. It should return `True`. If an older server is already running from another folder, stop it and start it again here.

## Plan and track goals

- Start with **New goal**. Select a goal to edit it, add a subgoal, or mark it complete when it has no children.
- In the goal editor, select text in **Title** or **Notes**, then use the toolbar for bold, italics, underline, strikethrough, text color, or highlighting. Choose **Custom color…** or **Custom highlight…** to use the wheel, native picker, or a hex code. Click **Apply color** and then **Save goal**. **Clear formatting** removes styling from the selection. Pasted text uses plain text.
- Use **Parent goal** and **Move goal** to move a branch. **Move up** and **Move down** reorder siblings.
- Parent progress is the fraction of completed terminal goals in the subtree. A goal that loses its final child becomes an incomplete terminal goal.
- For a goal without subgoals, pick a **Completion date** before marking it complete, or change it later and click **Save date**. History updates that entry while keeping earlier completions. Parent completions are still recorded automatically.

## Back up and restore

Use **Export JSON** to save your goals and history. Exports are unencrypted. Keep backups and browser or desktop profiles outside the entire repository folder, and use sample goals for screenshots or demos. The source code and installer contain no personal goal data.

**Import JSON** accepts backups up to 16 MiB, keeps the fields used by the app, and asks before replacing your current data. Browser storage is tied to the site address and browser profile. Clearing site data can erase the active dataset. Use one editing tab to avoid conflicting saves.

## Maintain the app

Edit `app/index.html` and `app/style.css` for layout and styling. `app/main.mjs` handles the interface, `app/goals.mjs` contains tree rules, and `app/storage.mjs` handles local persistence and backups. Refresh after edits. Keep personal backups outside the app folder.

Run the [browser checks](http://127.0.0.1:8765/checks.html) after changing the goal or storage logic. If Node.js is already installed, you can also run `node app/checks.mjs` from PowerShell.

For a manual check, use a separate regular browser profile so your test goals stay separate from your personal data. Build a four-level branch, use Tab and Enter to navigate, move and reorder a branch, cancel and confirm a deletion, then export and reimport a backup. Reload the page to check persistence. Repeat the workflow with internet access disconnected while the local server is running.

See [ROADMAP.md](ROADMAP.md) for milestones, [CHANGELOG.md](CHANGELOG.md) for user-visible changes, and [AGENTS.md](AGENTS.md) for development and Git guidelines.
