# Hyperswitch SDK Core

Platform-neutral TypeScript packages shared by the [Hyperswitch Web SDK](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk) and the React Native SDK.

> **Status:** early development (milestone M0). Not published yet. The design lives in the web SDK repo: [`hyperswitch-web-sdk/docs`](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/tree/main/docs).

## Packages

| Package                   | Contents                                                                                                          | Status                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `@hyperswitch/core`       | Session engine, domain, backend contract layer, form compiler, next-action resolvers, telemetry. No DOM, no React | Foundations: errors, ports, `Result`, async helpers, ids |
| `@hyperswitch/core-react` | React hooks over core, for React DOM and React Native                                                             | Planned                                                  |
| `@hyperswitch/assets`     | Design tokens (W3C DTCG), locales (ICU), ISO 3166-2 subdivisions, icons                                           | Planned                                                  |
| `@hyperswitch/wire`       | Backend wire types generated from the Hyperswitch OpenAPI specs, plus the contract manifest                       | Planned                                                  |

## Development

```sh
pnpm install
pnpm build
pnpm check
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md).

Key design docs:

- [Shared core and React Native](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/blob/main/docs/17-shared-core-and-react-native.md)
- [Headless architecture](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/blob/main/docs/25-headless-architecture.md)
- [Form builder](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/blob/main/docs/24-form-builder.md)
- [Contract evolution](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/blob/main/docs/28-contract-evolution-and-changeability.md)
- [Repository, build and toolchain](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/blob/main/docs/29-repository-build-and-toolchain.md)

## License

[Apache-2.0](./LICENSE)
