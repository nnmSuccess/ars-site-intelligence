# Rollback and workspace recovery

## Previous release before the camera-selection repair

Git tag `v0.5.0` points to the released source before v0.5.1. Its complete history bundle is `G:\AI\Site Intelligence\backups\ars-site-intelligence-v0.5.0.bundle`. The recorded production Worker version was `867413c7-5e1c-41bb-897c-78ce2964329a`, at 100 percent deployment. To undo only the camera-selection repair, restore this version/tag with the same verification steps below. Preserve D1.

## Preserved baseline

The known working baseline before plate detection is Git commit `d20133857625daf37a1d9be4b5c25e75963eeb18`, preserved by annotated GitHub tag `rollback/pre-plate-detection-d201338`. The original `v0.4.0` release tag also remains intact.

The current production Worker at the time of backup was version `028380da-82c9-4d84-a917-5ac4078442a8` (100 percent deployment). It serves the login-free camera reader and the protected dashboard.

Local full-history bundle: `G:\AI\Site Intelligence\backups\ars-site-intelligence-d201338-before-detection.bundle`. `git bundle verify` confirmed a complete history, including branches, tags and the paused recovery stash. The former C: source checkout remains unchanged as another baseline copy. The Word notes already present on G: were not replaced.

## Code recovery

The active development worktree is `G:\AI\Site Intelligence\workspace`; its common Git repository is `G:\AI\Site Intelligence\ars-site-intelligence`. Work on a branch; do not overwrite published tags or force-push shared history.

To inspect the old version without changing the active branch:

```text
git worktree add --detach <new-empty-local-folder> rollback/pre-plate-detection-d201338
```

To recover if the repository itself is lost:

```text
git clone "G:\AI\Site Intelligence\backups\ars-site-intelligence-d201338-before-detection.bundle" <new-empty-folder>
git remote set-url origin https://github.com/nnmSuccess/ars-site-intelligence.git
```

Use a new empty folder for either operation. The bundle does not include the production D1 database, which remains a separate Cloudflare resource.

## Production rollback

An authorized Cloudflare operator can restore the recorded Worker version using the pinned Wrangler CLI:

```text
wrangler rollback 028380da-82c9-4d84-a917-5ac4078442a8
```

If that version is no longer retained by Cloudflare, check out the rollback tag in a separate worktree, install the locked dependencies and deploy that source to the existing Worker. Preserve the configured production D1 binding. A production rollback should also be represented by a normal Git revert/release so the next GitHub-triggered deployment does not unexpectedly reapply the faulty change.

This release has no database schema migration. Restoring its previous code does not require resetting D1, deleting users/events, running demo seeding or copying the preview database over production. Future releases with schema changes require a separate compatibility/backup decision.

After rollback, verify `/api/health`, public camera OCR, protected record access, authenticated Save/reload and an exact duplicate replay. Perform actual-camera acceptance separately. Record the commit/version restored and the reason.

## NAS development dependencies

The Synology share does not support the package-manager symlinks used by the default install layout. Pinned build packages are available in `%USERPROFILE%\.cache\ars-site-intelligence\dependencies`. Only packages are cached there; source and Git history remain on G:.

`scripts/run-on-nas.ps1` explicitly loads `scripts/nas-dependencies.mjs` and selects a local SQLite cache for development. It does not enable an authentication bypass. The cache is replaceable from the project package manifest, lockfile and pnpm workspace configuration. Do not mistake an npm cache for a source backup, and do not store a live development SQLite/WAL database on SMB.
