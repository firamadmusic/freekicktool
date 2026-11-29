# FreeKickTool project instructions

These maintenance instructions describe the entire FreeKickTool project. Paths below are relative to the project root.

- Update `docs/CHANGELOG.md` in the same edit as every app change. Record what shipped, including fixes and reversions.
- Keep the shipped history as a Markdown table with Date and time, Change, and Details columns, ordered oldest to newest. Add each new row after the previous shipped entry and before **Unreleased proposals**. If entries share a minute, keep the order in which the changes were made.
- Timestamp each new shipped row with the actual date and time of the change in Asia/Jakarta. Use the 24-hour format `YYYY-MM-DD HH:mm WIB` in Date and time. Keep historical entries in their established order and use timestamps only where verified. Use `<br><br>` for paragraph breaks within a Details cell and escape literal pipe characters.
- Update `docs/PRD.md` when a change affects scope, workflows, product requirements, or acceptance criteria.
- Update `docs/TECHNICAL_SPEC.md` when a change affects implementation, parameter contracts, file formats, storage, or compatibility.
- Whenever `README.md` changes, update `readme.html` in the same edit. Treat README.md as the source of truth and preserve its wording, capitalization, links, and emphasis.
- Include only the README.md TLDR section (including heading variants such as `tl;dr`) and the Using the instrument section in `readme.html`, in that order. Keep the app title, guide navigation, and existing HTML styling; exclude every other Markdown section from the HTML guide.
