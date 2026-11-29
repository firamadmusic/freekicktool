# FreeKickTool project instructions

These maintenance instructions describe the entire FreeKickTool project. Paths below are relative to the project root.

- Update `docs/CHANGELOG.md` in the same edit as every app change. Record what shipped, including fixes and reversions.
- Keep the shipped history chronological, oldest to newest. Add each new entry after the previous shipped entry and before **Unreleased proposals**. If entries share a minute, keep the order in which the changes were made.
- Timestamp each new shipped entry with the actual date and time of the change in Asia/Jakarta, using the 24-hour heading format `## YYYY-MM-DD HH:mm WIB — Summary`. Keep legacy entries in their established order and use timestamps only where verified.
- Update `docs/PRD.md` when a change affects scope, workflows, product requirements, or acceptance criteria.
- Update `docs/TECHNICAL_SPEC.md` when a change affects implementation, parameter contracts, file formats, storage, or compatibility.
