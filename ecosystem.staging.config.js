module.exports = {
  apps: [
    {
      name: "screenboard-backend-staging",
      script: "dist/server.js",
      instances: 1,
      exec_mode: "fork",

      env_file: "./config.staging.env",

      env: {
        NODE_ENV: "staging"
      },

      watch: false,
      max_memory_restart: "500M"
    }
  ]
};
