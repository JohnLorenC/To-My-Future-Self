# Roadmap

| Milestone | Status | Completion criteria |
| --- | --- | --- |
| Goal tree and editing | Complete | Create and edit nested goals, move and reorder branches, and confirm deletions. |
| Progress and history | Complete | Weight terminal goals equally and record completion snapshots. |
| Local persistence and backups | Verified on desktop | Verify persistence, JSON validation, and the desktop file-picker round trip. A browser file-picker check and a disconnected-network run remain open. |
| Goal text formatting | Complete | Format titles and notes, reload with styling intact, and preserve compatibility with existing backups. |
| Private repository setup | Complete | Connect the existing private remote, preserve both commit histories, and obtain owner approval for the initial push. |
| Windows desktop preview | Complete | Launch the existing interface in an isolated desktop window and verify editing and formatting. |
| Windows installer | Built and smoke-tested | Build an x64 installer. Verify the packaged executable, restart persistence, and JSON import and export. A full install from the setup executable remains open. |
| Custom colors and completion dates | Complete | Verify wheel and picker colors, backdate and correct a completion, and confirm existing backups still load. |
| Portfolio privacy and branding | Local update | Harden backup imports, build the branded installer and checksum, and review sanitized history before publishing. |

The owner approves changes to scope and significant pushes. Each feature should have a small acceptance checklist and a local commit once stable.
