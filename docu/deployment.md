
# Deployment

Poinz is currently deployed on a free-tier [heroku](https://www.heroku.com/) dyno. With mongodb as persistent storage on [MongoDB atlas](https://www.mongodb.com/cloud/atlas).

Custom domain **poinz.app** points to https://poinz.herokuapp.com/

### Heroku deployment

* Build Docker image with ```$ npm run build:dockerImage```

* Retrieve heroku auth token : ```$ heroku auth:token```. (If you are not already logged in, you have to login first: ```$ heroku auth:login``` ).

* login to heroku's docker registry ```$ docker login -u=xeronimus@gmail.com registry.heroku.com``` (use the heroku auth token as password)

* push tagged image to heroku registry ```$ docker push registry.heroku.com/poinz/web```

* release new image ```$ heroku container:release web -a poinz``` (this will finally replace the currently running version on https://poinz.herokuapp.com)


A more suitable deployment might be needed in the future.

### MongoDB

in August 2020 we had to switch from mLab to mongoDB Atlas. (https://cloud.mongodb.com/).

Currently, we use a free-tier (AWS / Ireland (eu-west-1), M0 Sandbox (General),  Replica Set - 3 node, no backups). 
See also https://docs.atlas.mongodb.com/reference/free-shared-limitations/ for limitations.

Environment variable "ATLAS_DB_URI" is set via heroku dashboard. It's read in settings.js and toggles persistent storage.

### Side panel for links (e.g. issue tracker)

Links in story descriptions can be opened in a side panel next to the board (an iframe) instead of a new browser tab.
This is toggled by the environment variable "SIDE_PANEL_LINK_PATTERNS" of the server: a comma-separated list of url patterns, `*` is a wildcard.
Only links that match one of the patterns (whole url, case-insensitive) open in the side panel, all other links open as regular links in a new tab.

```
SIDE_PANEL_LINK_PATTERNS="https://jira.example.com/browse/*,https://github.com/myorg/*/issues/*"
```

If the variable is not set, the feature is off. The client reads the patterns from `GET /api/config`.

Note: The linked site must allow to be embedded in an iframe (no `X-Frame-Options: DENY/SAMEORIGIN` and no restrictive `frame-ancestors` in its Content-Security-Policy), otherwise the panel stays blank.
The panel always provides a button to open the page in a new tab.
