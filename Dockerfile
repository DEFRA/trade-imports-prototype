ARG PARENT_VERSION=3.2.8-node24.22.3
ARG FRONTEND_NODE_VERSION=26.13.1
ARG FRONTEND_PARENT_VERSION=3.2.8-node${FRONTEND_NODE_VERSION}
ARG PORT=3000

FROM defradigital/node-development:${FRONTEND_PARENT_VERSION} AS frontend-runtime

FROM defradigital/node-development:${PARENT_VERSION} AS development
ARG PARENT_VERSION
ARG FRONTEND_NODE_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node-development:${PARENT_VERSION}
ENV IMAGE_FRONTEND_NODE_VERSION=${FRONTEND_NODE_VERSION}

ARG PORT
ENV PORT=${PORT}

USER root
RUN apk add --no-cache git
USER node

COPY --from=frontend-runtime --chown=node:node /usr/local/bin/node .real-frontends/node/v${FRONTEND_NODE_VERSION}/bin/node
COPY --from=frontend-runtime --chown=node:node /usr/local/lib/node_modules/npm .real-frontends/node/v${FRONTEND_NODE_VERSION}/lib/node_modules/npm
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js .real-frontends/node/v${FRONTEND_NODE_VERSION}/bin/npm

COPY --chown=node:node package*.json ./
RUN npm install
COPY --chown=node:node heroku.json ./
COPY --chown=node:node ./app ./app
COPY --chown=node:node ./content ./content
COPY --chown=node:node ./overlays ./overlays
COPY --chown=node:node ./scripts ./scripts
RUN npm run real-frontends:prepare
RUN npm run heroku-data:prepare
ARG WALKTHROUGHS=site
RUN mkdir -p .walkthroughs
RUN WALKTHROUGHS=${WALKTHROUGHS} npm run walkthroughs:prepare

CMD [ "npm", "run", "dev" ]

FROM defradigital/node:${PARENT_VERSION} AS production
ARG PARENT_VERSION
ARG FRONTEND_NODE_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node:${PARENT_VERSION}
ENV IMAGE_FRONTEND_NODE_VERSION=${FRONTEND_NODE_VERSION}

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
COPY --from=development /home/node/overlays ./overlays/
COPY --from=development /home/node/scripts ./scripts/
COPY --from=development --chown=node:node /home/node/.real-frontends ./.real-frontends/
COPY --from=development --chown=node:node /home/node/.walkthroughs ./.walkthroughs/

RUN npm ci --omit=dev

ARG PORT
ENV PORT=${PORT}
EXPOSE ${PORT}

CMD [ "npm", "start" ]
