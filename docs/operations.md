# Alderney operations

## Backup

Back up `alderney-world.json` and the complete `alderney-world-chunks/` folder to a separate location regularly. Wait for the local application's saved status before copying, or use **Export Alderney world** in the local editor for a portable single-file backup. The hosted site is view-only and does not load or save world drafts; existing browser drafts are left untouched.

Keep dated copies, including one off the host. The existing Alderney pre-generation backup remains available in the project. The retired village and Highlands saves are no longer used.

## Restore

1. Keep copies of the current Alderney manifest and chunk folder.
2. In the local editor, import the intended Alderney export through **Import world** and check roads, buildings, features, airfields and edited trees.
3. Wait for the saved status, then upload `alderney-world.json` and the complete `alderney-world-chunks/` folder together. If deploying over an existing world, upload the chunks before the manifest so the manifest never references missing files.
4. Reload other open editing tabs before making further changes.

For an application update, upload the complete `src/` directory, `index.html`, `index.php`, `style.css` and `.htaccess` as well. Avoid opening the site while files are being uploaded: mixing versions can prevent modules from loading. The `.htaccess` cache policy asks browsers to revalidate application files; after an earlier update, a hard refresh may be needed to clear an already cached version.

Alderney uses JSON export/upload publishing. The old SQLite publication database is no longer served by the application; any historical private database backups are independent and are not deleted by this cleanup.
