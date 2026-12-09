---
name: icon-placeholder
description: Inserts tiny inline placeholder images into prototype HTML so layouts can be reviewed before real assets exist.
---

# Icon Placeholder

Use when the user is building a quick HTML prototype and real icons are not ready.

## What to insert

A 1x1 transparent PNG as an inline data URI, sized with CSS:

```html
<img alt="" width="24" height="24" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=">
```

The image is invisible on purpose; the layout box is what matters.

## Rules

- Always set `width` and `height` so the layout does not jump.
- Always set `alt=""` for decorative placeholders.
- Never inline real icons this way; real assets go in `public/icons/`.
- Keep placeholders out of production builds; the lint rule `no-data-uri`
  flags them.

## Replacing placeholders later

1. Search the project for `data:image/png;base64` to find every placeholder.
2. Ask the designer role for the matching icon names.
3. Swap each placeholder for an `<img src="/icons/name.svg">` tag.

## Sizes

| Use | Size |
|---|---|
| inline with text | 16 |
| buttons | 20 |
| navigation | 24 |

## Output

Return only the changed HTML snippet and a list of where placeholders were
inserted.
