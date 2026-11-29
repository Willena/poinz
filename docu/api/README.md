# Poinz API specifications

| File | Describes | Standard |
|------|-----------|----------|
| [openapi.yaml](./openapi.yaml) | The REST api (`/api/whoami`, `/api/status`, `/api/errorlog`, `/api/room/{roomId}`, `/api/export/room/{roomId}`) | OpenAPI 3.1 |
| [asyncapi.yaml](./asyncapi.yaml) | The websocket communication: 24 commands (client to server), 30 events (server to client) | AsyncAPI 3.0 |

Both files are **generated**. Do not edit them. The types in [`shared/src`](../../shared/src) (domain model, commands, events, REST DTOs, with their JSDoc) are the single source of truth.

## How it is generated

`docu/src/generateApiSpecs.mjs`

1. converts the types of `shared/src/index.ts` to JSON schema with [ts-json-schema-generator](https://github.com/vega/ts-json-schema-generator) and rewrites them for `components/schemas`
   (descriptions and constraints come from the JSDoc / `@format`, `@minLength` ... tags).
2. adds the hand-written parts: [templates/openapi.yaml](./templates/openapi.yaml) (paths, auth, info) and [templates/asyncapi.yaml](./templates/asyncapi.yaml) (info, servers, channel, operations, flows),
   and the realistic examples of [templates/examples.yaml](./templates/examples.yaml).
3. adds, for every command and every event, a message (`joinRoomCommand`, `joinedRoomEvent`, ...) with `x-produces-events` (command: which events with which `restricted` flag), `x-produced-by-commands` and `x-restricted` (event).
   These relations are gathered from the server's command handlers by `docu/src/gatherData.mjs` (the same source as [commandAndEventDocu.md](../commandAndEventDocu.md)).

The output is deterministic (no timestamps, `info.version` is the version of the root `package.json`).

### Formats and patterns

Custom formats of the server's validation (`server/src/validation/customFormats.*`) are kept as `format` annotation, and the regular expressions are copied (read from the server sources) to `pattern`, so that generated clients can validate.
The standard formats `uuid` and `email` are named `nanoid-or-uuid` and `email-or-empty` in the specs, because their meaning differs from the standard (Poinz ids are mostly nanoids, an empty email is valid).
Clients that validate with `format` must register these (or ignore unknown formats). The `pattern` is enough.

Commands are strict (`additionalProperties: false`, as validated by the server). Events and REST responses are not: clients should ignore unknown properties.

## Commands

```
npm run api              # regenerate docu/api/openapi.yaml and docu/api/asyncapi.yaml (also done by "npm run docu")
npm run api:check        # exit 1 if the committed files are outdated, or fail the validators. Writes nothing. (for CI)
npm run api:consistency  # compare the types with the server's runtime schemas, validate examples and real events
```

`api:check` validates the OpenAPI document with the OpenAPI 3.1 JSON schema and the Spectral `oas` ruleset, and the AsyncAPI document with `@asyncapi/parser`
(plus all message examples against their schemas). `api:consistency` additionally

- compares for every command property names, `required`, types, formats and lengths of the type with the tv4 schema of the command handler,
- validates all real events of the client test scenarios (`client/test/integration/eventActionReducersScenarios/events`) and rejects hundreds of broken commands,
- compares the "Produces: ..." / "Produced by ..." docs and the restricted events in the types with what the handlers actually do.

Known and accepted differences are listed in `docu/src/checkApiSpecs.mjs` (`KNOWN_DIFFERENCES`).

Whenever you change a type in `shared/` or a command handler, run `npm run api` and commit the result.

## The Socket.IO caveat

AsyncAPI has no Socket.IO binding. `asyncapi.yaml` models the connection as `ws`/`wss` channel `/socket.io/` and uses the extension `x-socketio`.
A Socket.IO server cannot be spoken to with a plain WebSocket client: use `socket.io-client` 4.x. There are two Socket.IO events in the default namespace:
`command` (client to server) and `event` (server to client). The operations are described from the server's point of view: `receiveCommand` (the client sends) and `sendEvent` (the client receives).
Read `info.description` of `asyncapi.yaml` for sessions, reconnects, delivery and the typical flows.

## Using the specs

The schemas (`components/schemas`) are plain JSON schema, and can be used by any generator. Examples, only as pointers (not part of our build):

```
# TypeScript types / client for the REST api
npx openapi-typescript docu/api/openapi.yaml -o rest.d.ts

# models for the websocket messages (e.g. for a bot) from the AsyncAPI document
npx @asyncapi/cli generate models typescript docu/api/asyncapi.yaml -o models
# HTML documentation
npx @asyncapi/cli generate fromTemplate docu/api/asyncapi.yaml @asyncapi/html-template -o docs
```

For TypeScript clients inside this repository, import the types directly from `@poinz/shared` instead.
When generating code for the websocket api, only the messages `anyCommand` (`command`) and `anyEvent` (`event`) are bound to operations. Use them with `socket.emit('command', ...)` and `socket.on('event', ...)`.
