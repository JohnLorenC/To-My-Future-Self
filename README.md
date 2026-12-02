# To My Future Self

A local goal planner for building a tree of goals, tracking completion, and keeping a history of milestones.

## Start on Windows

1. Open PowerShell in the folder containing this README. Install Python 3 if `py -3 --version` is unavailable.
2. Keep PowerShell open while the server runs.

   ```powershell
   py -3 -m http.server 8765 --bind 127.0.0.1 --directory app
   ```

3. Open [To My Future Self](http://127.0.0.1:8765/) in your regular browser profile. Use the same hostname, port, and profile each time. To stop the server, press Ctrl+C in PowerShell.

If the page returns 404, run `Test-Path .\app\index.html` in a second PowerShell window in the project folder. It should return `True`. If an older server is already running from another folder, stop it and start it again here.

## Plan and track goals

- Start with **New goal**. Select a goal to edit it, add a subgoal, or mark it complete when it has no children.
- In the goal editor, select text in **Title** or **Notes**, then use the toolbar for bold, italics, underline, strikethrough, text color, or highlighting. **Clear formatting** removes styling from the selection. Pasted text uses plain text.
- Use **Parent goal** and **Move goal** to move a branch. **Move up** and **Move down** reorder siblings.
- Parent progress is the fraction of completed terminal goals in the subtree. A goal that loses its final child becomes an incomplete terminal goal.
- **History** preserves the title, path, and time of each completion, including when a parent reaches 100%. Reopening a goal preserves its earlier completion entries.

## Back up and restore

Use **Export JSON** to save your goals and history to a location you choose. **Import JSON** validates a backup and asks before replacing your current data. Browser storage is tied to the site address and browser profile. Clearing site data can erase the active dataset. Use one editing tab to avoid conflicting saves.

## Maintain the app

Edit `app/index.html` and `app/style.css` for layout and styling. `app/main.mjs` handles the interface, `app/goals.mjs` contains tree rules, and `app/storage.mjs` handles local persistence and backups. Refresh after edits. Keep personal backups outside the app folder.

Run the [browser checks](http://127.0.0.1:8765/checks.html) after changing the goal or storage logic. If Node.js is already installed, you can also run `node app/checks.mjs` from PowerShell. The application itself uses Python and a browser.

For a manual check, use a separate regular browser profile so your test goals stay separate from your personal data. Build a four-level branch, use Tab and Enter to navigate, move and reorder a branch, cancel and confirm a deletion, then export and reimport a backup. Reload the page to check persistence. Repeat the workflow with internet access disconnected while the local server is running.

See [ROADMAP.md](ROADMAP.md) for milestones, [CHANGELOG.md](CHANGELOG.md) for user-visible changes, and [AGENTS.md](AGENTS.md) for development and Git guidelines.
