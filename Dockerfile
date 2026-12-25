ARG PARENT_VERSION=3.2.13-node26.15.1
ARG PORT=3000

FROM defradigital/node-development:${PARENT_VERSION} AS development
ARG PARENT_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node-development:${PARENT_VERSION}

ARG PORT
ENV PORT=${PORT}

USER root
RUN apk add --no-cache git
USER node

COPY --chown=node:node package*.json ./
RUN npm install
COPY --chown=node:node heroku.json ./
COPY --chown=node:node ./app ./app
COPY --chown=node:node ./content ./content
COPY --chown=node:node ./snapshots ./snapshots
COPY --chown=node:node ./scripts ./scripts
RUN npm run heroku-data:prepare
ARG WALKTHROUGHS=site
RUN mkdir -p .walkthroughs
RUN WALKTHROUGHS=${WALKTHROUGHS} npm run walkthroughs:prepare

CMD [ "npm", "run", "dev" ]

FROM defradigital/node:${PARENT_VERSION} AS production
ARG PARENT_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node:${PARENT_VERSION}

# Add curl to template.
# CDP platform healthcheck requirement
USER root
RUN apk add --no-cache curl
USER node

# CDP takes care of https in the nginx layer, so we don't need to force https in the app
ENV USE_HTTPS=false
ENV NODE_ENV=production

COPY --from=development /home/node/package*.json /home/node/heroku.json ./
COPY --from=development /home/node/app ./app/
COPY --from=development /home/node/content ./content/
COPY --from=development /home/node/snapshots ./snapshots/
COPY --from=development /home/node/scripts ./scripts/
COPY --from=development --chown=node:node /home/node/.walkthroughs ./.walkthroughs/

RUN npm ci --omit=dev

ARG PORT
ENV PORT=${PORT}
EXPOSE ${PORT}

CMD [ "npm", "start" ]
