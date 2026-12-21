# Alderney operations

## Backup

Back up `alderney-world.json` to a separate location regularly. Wait for the local application's saved status before copying, or use **Export Alderney world** in the local editor. The hosted site is view-only and does not load or save world drafts; existing browser drafts are left untouched.

Keep dated copies, including one off the host. The existing Alderney pre-generation backup remains available in the project. The retired village and Highlands saves are no longer used.

## Restore

1. Keep a copy of the current Alderney file.
2. In the local editor, import the intended Alderney export through **Import world** and check roads, buildings, features, airfields and edited trees.
3. Wait for the saved status, then upload `alderney-world.json` using a temporary filename and rename it after the transfer completes.
4. Reload other open editing tabs before making further changes.

Alderney uses JSON export/upload publishing. The old SQLite publication database is no longer served by the application; any historical private database backups are independent and are not deleted by this cleanup.
