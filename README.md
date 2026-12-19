# Docker

Build:
```
docker build -t homepage .
```

Run:
```
docker run --rm --name homepage -v ~/repos/gruppe-adler.de/api/config/:/usr/src/app/config -v ~/repos/gruppe-adler.de/db/:/usr/src/app/data --env SESSION_SECRET=secret -p9000:80 homepage
```

# Gallery token

Programs like the import script can add gallery items without a login by sending `Authorization: Bearer <token>`. They can't change or delete items. The token is set with the environment variable `GALLERY_TOKEN` and needs at least 32 characters; without it only logged in users can add items. Create one with:
```
openssl rand -hex 32
```

Import images chosen on the selection page (needs Node.js, but no `npm install`):
```
read -rs GALLERY_TOKEN && export GALLERY_TOKEN
node api/scripts/import-gallery.mjs --dry-run galerie-auswahl.json "<image folder>" https://gruppe-adler.de
node api/scripts/import-gallery.mjs galerie-auswahl.json "<image folder>" https://gruppe-adler.de
```
Images which are already in the gallery are skipped, so it can be run again after an error. Images which were deleted from the gallery are added again.
