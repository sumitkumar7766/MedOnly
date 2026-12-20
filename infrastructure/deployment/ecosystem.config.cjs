module.exports = {
  apps: [
    {
      name: 'medonly-api',
      script: 'apps/api/dist/server.js',
      instances: 1,
      autorestart: true,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 5001,
      },
    },
  ],
};
