module.exports = {
  apps: [{
    name: 'bicup',
    script: '/home/kudo/.local/node-v24.15.0/bin/node',
    interpreter: 'none',
    args: ['/home/kudo/apps/bicup/node_modules/next/dist/bin/next', 'start', '-p', '3005'],
    cwd: '/home/kudo/apps/bicup',
    exec_mode: 'fork',
    instances: 1,
    autorestart: true,
    time: true,
    env: { NODE_ENV: 'production', REQUIRE_HTTPS: 'true', PORT: '3005' },
  }],
};
