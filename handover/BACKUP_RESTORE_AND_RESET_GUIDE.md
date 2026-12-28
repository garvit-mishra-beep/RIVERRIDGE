# RIVERRIDGE — Backup, Isolated Restoration & Demo Reset Guide

---

## 1. Creating Verified Backups (`BACKUP_RIVERRIDGE.cmd`)

- Double-click **`BACKUP_RIVERRIDGE.cmd`** (or run `pnpm backup`).
- Creates a timestamped folder `backups\<yyyyMMdd-HHmmss>-manual\` containing:
  - `database.dump` (`pg_dump -Fc` compressed PostgreSQL archive)
  - `storage-uploads.zip` (product images & media uploads archive)
  - `manifest.json` (database metadata, entity row counts, migration count — zero passwords)
  - `SHA256SUMS.txt` (SHA-256 verification digests for every artifact)
- History logged cleanly to `logs/backup/backup.log`.

---

## 2. Verifying Backups Safely (`pnpm restore:verify`)

- Run **`pnpm restore:verify`** (`scripts/restore.ps1`).
- Default **Isolated Verification Mode**:
  1. Validates every SHA-256 hash in `SHA256SUMS.txt`.
  2. Restores `database.dump` into temporary `riverridge_restore_test` (never touches live `riverridge_dev`!).
  3. Extracts `storage-uploads.zip` into a temp directory and confirms media file integrity (`154` files).
  4. Asserts 128 base tables (`>= 60` products, `>= 50` workers), logs result, and cleans up `riverridge_restore_test`.
- **Emergency Live Recovery:** Stop servers (`STOP_RIVERRIDGE.cmd`), then run:
  ```powershell
  powershell.exe -NoProfile -File .\scripts\restore.ps1 -BackupDir .\backups\<folder> -TargetDatabase riverridge_dev -ConfirmToken YES_OVERWRITE_DATABASE
  ```
  *(Automatically creates a `pre-restore` snapshot before overwriting.)*

---

## 3. Resetting Demonstration Data (`RESET_DEMO_DATA.cmd`)

1. Double-click **`RESET_DEMO_DATA.cmd`**.
2. Type `YES_RESET_DEMO` at the confirmation prompt (any other input cancels safely).
3. Script automatically stops tracked servers, saves a `pre-reset` backup in `backups/`, re-seeds the 24-month baseline (`reset-demo.ts --confirm`), syncs `PRODUCTION_MANAGER` permissions, and runs `audit-database.ts` to guarantee zero discrepancies.
