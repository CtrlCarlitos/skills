---
name: cloudflare
description: "Use for any task that touches Cloudflare: zones, DNS records, Workers, Pages, R2, KV, D1, tunnels, Access, zone settings, cache purges, or deploying a static or full-stack site to Cloudflare. It says which CLI to run (the official `cf`, or the project's own `wrangler`), how to find the right command instead of guessing it, and where sign-in, tokens and updates stay with the operator. Do not use for a site that is only hosted behind Cloudflare when the work never touches Cloudflare itself, for writing Worker application code that needs no Cloudflare command, or for another provider's DNS or CDN."
---

# Cloudflare through `cf`

`cf` is Cloudflare's official CLI for the whole public API (npm package `cf`,
held on the 1.x line by the operator's dotfiles). Its command surface is
generated from Cloudflare's OpenAPI release and changes with it, so you look a
command up every time and never write one from memory.

## 1. Pick the tool

| The project has | Project commands (dev, build, deploy, bindings, migrations) | Read-only API lookups |
|---|---|---|
| `wrangler.jsonc`, `wrangler.json` or `wrangler.toml` | the project's own `npx wrangler` | `cf` |
| `cloudflare.config.ts`, or no Cloudflare config | `cf` | `cf` |

A Wrangler project stays a Wrangler project: run `cf migrate` (which rewrites
its config) only when the user asks for the migration, and show
`cf migrate --dry-run` first.

`cloudflared` remains the tool for running a tunnel's connector and for
`cloudflared tunnel route dns`; `cf` covers the rest of the API.

## 2. Find the command, then preview it

1. `cf cli search "<what you want to do>"`: a local search over `cf`'s own
   command list. It needs no network and no sign-in, and returns the top five
   matches as JSON (`command`, `summary`).
2. `cf <command> --help` for that command's arguments and flags.
3. Guides, when you need the concept rather than the command:
   `cf docs search "<topic>"` (live, no sign-in; returns `title`,
   `description`, `url`).

Results are JSON on stdout; progress, prompts, warnings and errors go to
stderr. On failure, parse only the last non-empty line of stderr, which is a
JSON error record in agent and CI sessions.

Before any create, update or delete, run the same command with `--dry-run`
and show the user what it prints: for an API command, the method, URL and
body it would send; for `cf deploy`, `cf migrate` and `cf self-update`, their
own plan; for other hand-written commands, only that the arguments parse.
Run the real command after the user agrees. This matters most for
`cf deploy` and `cf workers triggers deploy`, which skip some confirmations
when stdout is not a terminal. Generated deletes need `--force` in a
non-interactive session; add it only for a delete the user has confirmed.

## 3. Sign-in belongs to the operator

- Check whether anyone is signed in without echoing the account:

  ```sh
  cf auth whoami --json 2>/dev/null | jq -e '.authenticated == true and .tokenValid == true' >/dev/null
  ```

  Exit 0 means signed in with a working credential. Anything else is not
  confirmed: `authenticated: false` is nobody signed in, and a `tokenValid`
  of `false` or `null` is a credential that failed or could not be checked
  (a revoked token gives `null`). Without `jq`, read the same two fields with
  another JSON parser (PowerShell: `ConvertFrom-Json`), never by printing the
  output. The output names the email and the account IDs; keep them out of
  your replies, logs, commits and issues. `cf auth whoami` by itself exits 0
  even when nobody is signed in (read from the v1.4.0 source; not run live),
  so its exit code alone proves nothing.
- Not signed in, or not confirmed: tell the user to run `cf auth login`
  themselves, then stop the Cloudflare part of the task. Sign-in and tokens
  stay theirs: `cf auth login` (alias `cf login`), `cf auth create`,
  `cf tunnels login` and `cloudflared tunnel login` (both write a tunnel
  `cert.pem`), and any command that makes or stores a token. When not signed in, `cf`
  may suggest a temporary-account deploy (`cf deploy --temporary-account`):
  that is the user's choice, offered to them, never taken for them.
- `CLOUDFLARE_API_TOKEN` (or `CF_API_TOKEN`) in the environment wins over
  every stored profile. Treat its value as a secret: never print it, echo it,
  or write it to a file.

## 4. The operator updates `cf`

The installed `cf` stays on 1.x through the operator's `dot upgrade`. Leave
`cf self-update` (and its aliases `cf update`, `cf self-upgrade`) and
`npm install -g cf` to them; a self-update installs `latest` and leaves the
pin. If `cf` is missing or too old for a command, say so and name `dot up` or
`dot upgrade` as the operator's step.

## 5. A guarded session may lack egress

Under agent-guardrails, a call to `api.cloudflare.com` may be denied
(`cf docs search` reaches `ai-search.developers.cloudflare.com` instead). Hand
the operator the exact grant line the deny message (or `guardrail explain`)
names, as one line, and wait. Leave the deny in place: no other tool, proxy
or host for the same request.

## 6. What a tunnel's `cert.pem` can do

The token in `cloudflared`'s `cert.pem` (from `cloudflared tunnel login`) is
narrow. Seen on a real zone:

| Can | Cannot |
|---|---|
| create a DNS record with `cloudflared tunnel route dns` | purge the cache (401) |
| read the zone (pending or active, its nameservers) | read or change zone settings (403) |
| list the zone's DNS records | list Access applications (403) |
| read `cloudflared tunnel info` connections | |

Everything in the right column needs `cf` signed in, or an API token with
that permission, both the operator's to provide.

## 7. Public repositories

Account IDs, zone IDs, tunnel IDs, tokens and real hostnames stay out of
commits, issues, PR text, fixtures and docs. Write placeholders such as
`<account-id>`, `<zone-id>`, `<tunnel-id>` and `app.example.com`. A
`--dry-run` URL can contain the real account or zone ID, so redact it before
quoting it anywhere public.
