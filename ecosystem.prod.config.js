module.exports = {
  apps: [
    {
      name: "screenboard-backend",
      script: "dist/server.js",
      instances: "max",
      exec_mode: "cluster",

      env_file: "./config.prod.env",

      env: {
        NODE_ENV: "production"
      },

      watch: false,
      max_memory_restart: "500M"
    }
  ]
};
