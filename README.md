# The Edge Journal

A trading journal for recording, reviewing, and analyzing trades, with a macro dashboard, performance analytics, playbooks, and an AI reflection coach.

- **Mac edition**: `mac/`, version 4.3.0, local-first journal and native Swift shell.
- **Web edition**: `web/`, version 0.2.0, separate web preview and database.

## Development

Install Node.js 24 or later. From either edition directory:

```sh
npm ci
npm run build
npm test
```

For a local preview, use the edition README and a fresh data directory. The Mac native packaging sources are in `mac/native/`. With the macOS 26 SDK, an official signed arm64 Node binary and its license, build frontend assets first, then run `NODE_BIN=/path/to/node NODE_LICENSE=/path/to/node-license zsh native/build.zsh release` from `mac/`. The native build is ad-hoc signed for local development, not notarized.

## Safety and deployment

This open-source repository contains development source code, not a hosted public service. No trading-account databases, user profiles, credentials, backups, compiled apps, dependencies, or personal trading records are included. See the edition documentation on data providers, setup and security. Public deployment requires security review and appropriate market-data and redistribution rights. The software does not execute broker trades. Third-party notices are retained in each edition.

## License

The project’s original source code and documentation are licensed under the [MIT License](LICENSE). Third-party components, fonts and assets remain subject to their respective licenses and notices. The license does not grant rights to third-party market data or trademarks.
