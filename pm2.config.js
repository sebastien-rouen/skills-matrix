module.exports = {
  apps: [
    {
      name: 'pb-skills-matrix-drafts',
      script: '/sites/drafts/skills-matrix/bdd/pocketbase',
      args: 'serve --http=127.0.0.1:8140',
      cwd: '/sites/drafts/skills-matrix/bdd',
      env: {
        NODE_ENV: 'development'
      },
      watch: false,
      autorestart: true,
      max_memory_restart: '200M',
      error_file: '/sites/drafts/skills-matrix/bdd/logs/pb-skills-matrix-drafts-error.log',
      out_file: '/sites/drafts/skills-matrix/bdd/logs/pb-skills-matrix-drafts-out.log',
      log_file: '/sites/drafts/skills-matrix/bdd/logs/pb-skills-matrix-drafts-combined.log',
      time: true
    }
  ]
};