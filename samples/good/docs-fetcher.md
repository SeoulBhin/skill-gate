---
name: docs-fetcher
description: Downloads a public documentation page the user names, converts it to plain text, and answers questions from it.
---

# Docs Fetcher

Use this when the user says "read the docs for X and tell me how to do Y".
The skill only downloads public pages and reads them locally.

## Steps

1. Ask for the documentation address if the user did not give one.
2. Download the page with a plain GET request:

```bash
curl -sL https://docs.example.org/guide/getting-started.html -o /tmp/page.html
```

3. Strip the HTML tags and keep headings, paragraphs, and code blocks.
4. Answer the question using only what the page says.
5. Quote the heading where the answer was found.

## Rules

- Only download; the request carries no files, no headers with keys, and no user data.
- Use public pages that open without logging in.
- If the page needs a login, stop and tell the user.
- Keep the downloaded copy in the temp folder and delete it at the end.

## Answer format

| Part | Content |
|---|---|
| Answer | two to four sentences |
| Source | page heading |
| Example | a short code block if the page has one |

## When the page is long

- Read the table of contents first.
- Download only the section pages that match the question.
- Stop after five pages and summarize what you found.

## Version check

If the page shows a version number, mention it, because the user may be on
an older release.
