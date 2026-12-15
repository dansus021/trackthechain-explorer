# TrackTheChain Node origin

This directory builds the loopback service for [trackthechain.app](https://trackthechain.app/). It shares the root Worker, Alchemy module, chain definitions, icons and images. The HTML, styles, translations, network client and dialog code here belong to the live site. The repository root retains the static Pages preview.

## Reproduce the release

From the repository root with Node.js 22 or later, run

```sh
npm --prefix origin test
```

This builds the four runtime modules in `origin/dist/`, prints their SHA-256 checksums and runs offline checks with simulated providers. No package installation or credentials are needed. The build normalizes line endings to reproduce the deployed bytes on Windows and Linux.

| Module | SHA-256 for the December 15, 2026 release |
| --- | --- |
| index.mjs | `6afb1b3c6e553da66a778361a4b0759302ae188ceb0536044f1020f5645b36b0` |
| server.mjs | `4202a451f31544294588e181f6668bf21b59a598f28b1b6b527c1077c38adb62` |
| guard.mjs | `35dd1b95723010060e2eb74ad3f5026b983e349d5dc401bcfc611fe371a37335` |
| start.mjs | `d36107109a1ec32155cfc0be2d7838253758b28b7f06d184fcd8bc3891161f23` |

## Runtime

Start with `node origin/dist/start.mjs` so the provider guard runs before the HTTP adapter. The service account needs a writable state directory at `/var/lib/trackthechain`. Inject the two provider keys through the service manager on the server. Keep their values out of the repository and client assets.

| Variable | Placeholder or default |
| --- | --- |
| `ALCHEMY_API_KEY` | `<server-supplied>` |
| `BLOCKCHAIR_API_KEY` | `<server-supplied>` |
| `PORT` | `8091` |

The server binds to loopback. A local GET to `/__ready` checks that both keys are present. It cannot verify provider access. Keep this path private. To check a live lookup, compare the height and hash of the newest block in `/api/{chain}/overview` with `/api/{chain}/block/{height}`. A live check consumes provider quota.

The guard counts upstream requests, including retries, in rolling one-minute and 24-hour windows. It assumes one Node process per state file. These limits count requests rather than provider billing units.

To check the dialog fix, close a pending search and submit another immediately. The second result should render even when the previous close event arrives late.
