module.exports = {
  apps: [
    {
      name: 'kudo-billiards',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: '/var/www/kudobilliards',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: 'logs/err.log',
      out_file: 'logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
