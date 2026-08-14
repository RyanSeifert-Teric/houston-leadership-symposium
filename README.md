# Houston Leadership Symposium

Static website for the Houston Leadership Symposium temporary launch.

## Pages

- `index.html` - homepage
- `event-ai-rollout.html` - upcoming AI symposium details
- `profiles.html` - member and advisor profiles

## Local Preview

```powershell
python -m http.server 8097 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8097/`.

## Deployment Notes

This is intentionally static HTML/CSS/assets so it can deploy directly on Vercel with no build step.

Temporary target domain requested:

```text
hls.terictechnology.com
```
