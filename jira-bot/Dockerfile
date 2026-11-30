# Build context is the repository root: docker build -f jira-bot/Dockerfile .
FROM node:18-bullseye

WORKDIR /app/bot-sdk
COPY bot-sdk/dist/ ./dist/
COPY bot-sdk/package.json ./
RUN npm install --omit=dev

WORKDIR /app/jira-bot
COPY jira-bot/dist/ ./dist/
COPY jira-bot/package.json ./
RUN npm install --omit=dev

CMD node dist/jirabot.js
