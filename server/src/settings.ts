// properties / settings for Poinz backend

process.env.NODE_ENV = process.env.NODE_ENV || 'development';

interface Settings {
  serverPort: string | number;
  log: {
    file: {level: string; name: string};
    console: {level: string};
  };
  persistentStore: string | false;
  sidePanelLinkPatterns: string[];
}

const settings: Settings = {
  // port for webserver & socketserver
  serverPort: process.env.PORT || 3000,

  // configuration for winston logging
  log: {
    file: {
      level: process.env.NODE_ENV === 'test' ? 'warn' : 'info',
      name: 'poinz.log'
    },
    console: {
      level: process.env.NODE_ENV === 'test' ? 'warn' : 'info'
    }
  },

  // if environment variable "ATLAS_DB_URI" is set (in heroku deployment), persistent store is used.
  // the db uri already contains username and password
  // if env variable is not set, "persistentStore" is false and in-memory store is used.
  // as of august 2020, switched from mLab to mongoDB Atlas
  persistentStore: process.env.ATLAS_DB_URI ? process.env.ATLAS_DB_URI : false,

  // comma-separated list of url patterns ("*" is a wildcard), e.g. "https://jira.example.com/browse/*,https://github.com/myorg/*"
  // Links in story descriptions that match one of the patterns are opened in a side panel (iframe) in the client.
  sidePanelLinkPatterns: (process.env.SIDE_PANEL_LINK_PATTERNS || '')
    .split(',')
    .map((pattern) => pattern.trim())
    .filter((pattern) => pattern.length > 0)
};

export default settings;
