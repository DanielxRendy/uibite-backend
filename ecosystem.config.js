module.exports = {
  apps: [
    {
      name: "screenboard-backend",
      script: "dist/server.js", // Enty File 
      instances: "max",
      exec_mode: "cluster",

      // Load env file
      env_file: "./config.prod.env",

      env: {
        NODE_ENV: "production"
        // PORT akan otomatis terbaca dari env_file
      },

      watch: false,
      max_memory_restart: "500M"
    }
  ]
};
