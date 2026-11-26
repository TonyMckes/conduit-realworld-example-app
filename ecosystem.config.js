
module.exports = {
  apps: [
    {
      name: "conduit-api",
      cwd: "/opt/conduit/app/backend",
      script: "index.js",
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "300M",
      out_file: "/var/log/conduit/app.log",
      error_file: "/var/log/conduit/error.log",
      time: true,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
