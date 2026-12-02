# Poinz technical documentation

This page provides information about building and developing Poinz, as well as its architecture.

Checkout the [user manual](./manual.md), if you need help with Poinz features and use cases...

## Development

### Prerequisites

* Install `nodeJS` at v14+ and `npm` at v6+.
* Install git
* Install `docker` if you want to build Poinz
* Install a local mongodb instance  (or run it in a local docker container  $docker run -v mongo_volume:/data/db --name flyx-mongo -p 27017:27017 -d mongo )

Fork & checkout the repository then install all npm dependencies.

`$ npm install`  (This will also install *client*, *server*, *bot-sdk* and *jira-bot* npm dependencies)

Poinz is written in [TypeScript](https://www.typescriptlang.org/) (strict mode). The wire protocol (commands, events, domain model, REST DTOs) is defined once, type-only, in `shared/src/`
and imported by *client*, *server*, *bot-sdk* and *jira-bot* via `import type {...} from '@poinz/shared'`.

Start the backend (runs the TypeScript sources with `tsx`, restarts on changes)

`$ cd server/ && npm run start:dev`

(`npm run build` compiles the server to `server/dist/`, `npm start` runs the compiled output. The database migrations are compiled with `npm run build:migrations` and run with `npm run migrate`.)

Serve the client in dev mode via webpack-dev-server

`$ cd client/ && npm start`

Then you can open the app at http://localhost:9000/

#### Bots

`bot-sdk/` (`@poinz/bot-sdk`) is the SDK for building bots: subclass `PoinzBot`, override `handleEvent` and register commands via `registerCommand({name, aliases, args, options, handler})`.
A command is triggered by a story whose title starts with a slash (e.g. `/loadIssue POINZ-1 POINZ-2`). The SDK parses the arguments (typed positionals, `--option value` / `-o value`, quotes) and passes them to the handler; invalid input is reported back in the story.
The SDK has no built-in commands, except `/<botName>.help`. Every registered command is available as `/<command>` and as `/<botName>.<command>` (the bot name is the username, case-sensitive); aliases are available as declared. Bots ignore commands they do not know, as another bot in the room might own them.
A bot name must be unique within a room: if another connected user with the same name already is in the room, `connect()` fails with a `BotNameConflictError`.
`jira-bot/` is a bot built on that SDK (loads Jira issues as stories, pushes estimates back to Jira) and is shipped as docker image `poinz-jira-bot`.
It resolves the SDK via `"@poinz/bot-sdk": "file:../bot-sdk"`, so build the SDK first (`cd bot-sdk && npm run build`) before running `jira-bot` (`npm run start:dev`).

#### Style

Run ```$ npm t``` in the root directory to type-check, lint all files and run tests.

#### Build

Our build produces a docker image that contains nodejs and our poinz server.
Make sure you have docker installed on your machine and your user is in the "docker" usergroup. (```$ sudo groupadd docker``` and ```$ sudo usermod -aG docker $USER```)

In project root, run

```
$ npm run build
```

This will copy all backend and client files to `deploy/`.
And then start the docker build.

See [Deployment](/docu/deployment.md) for more information.

To start the newly built image locally, in detached mode with port forwarding:
```
$ docker run -p 3000:3000 -d xeronimus/poinz
```

## Architecture

### Technologies and Frameworks

The Poinz Client is built with [ReactJS](https://facebook.github.io/react/) and [redux](https://github.com/reactjs/redux).
[Webpack](https://webpack.github.io/) serves as bundling tool.

The Poinz Backend is a nodeJS [express](http://expressjs.com/) server.

Client and server communicate mostly over websockets ([socket.io](https://socket.io/)). The Backend provides a few REST endpoints as well.

### Command and Events documentation

Our backend handles commands sent by the client over a websocket connection.
Every command produces one or multiple events that modify the respective room (aka "aggregate").
Then the events are sent back to the client. (This is somewhat inspired by [CQRS](https://martinfowler.com/bliki/CQRS.html).)

The following diagram shows the basic attributes of every command and event:

![command event structure](./diagrams/ermCommandEvent.md-1.svg)


Simple sequence diagram that shows the basic flow and command handling:

![Generic command handling](./diagrams/sequenceCommandHandlingGeneric.md-1.svg)


Example with a simple command that produces just one event:

![Simple example](./diagrams/sequenceCommandHandlingExample.md-1.svg)

For a list of all the commands and their respective events, see the generated [command and event docu](/docu/commandAndEventDocu.md);

### API specifications

The wire protocol is specified as [OpenAPI](/docu/api/openapi.yaml) (REST api) and [AsyncAPI](/docu/api/asyncapi.yaml) (websocket: commands and events) documents.
They are generated from the TypeScript types in `shared/src/` (`npm run api`, also part of `npm run docu`), and verified with `npm run api:check`.
See [docu/api/README.md](/docu/api/README.md) for details, e.g. how to generate clients.


## Integration testing backend events & frontend reducing (eventActionReducer Scenario Tests)

Our react client application handles backend-sent events like "roomJoined" or "storyAdded". They are transformed into
redux actions and reduced by the "eventReducer" (**client/app/services/reducers/eventReducer.js**).

In order to test the correct reducing of these events to the redux store, we decided to not unit-test every single
reducer but to choose a more "real-life" approach by reducing a series of events (called "scenarios").

To make sure, that the test-input (series of events) is valid/correct/up-2-date, there is a backend system test that
produces these scenarios and stores them as json files.

See **server/test/system/eventReducerScenarioGenerators/**

