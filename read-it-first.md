The safe setup

1. Use docker-compose.prod.yml, not the local docker-compose.yml. It runs Caddy (which handles HTTPS), the app, and MongoDB. Only Caddy publishes ports (80 and 443). The database and the app stay private inside Docker.
2. Make it HTTPS-only. Caddy gets the certificate for your domain automatically. Don't publish the plain-HTTP nginx container or port 3001 to the internet, because passwords and session ids would travel unencrypted.
3. Forward only ports 80 and 443 on your router to the server PC. Never forward 27017 (MongoDB) or 3001.
4. Set strong secrets in .env: ADMIN_PASSWORD of 12+ characters, and JWT_SECRET from openssl rand -hex 32. The production setup refuses to start without them.
5. Turn on the PC's firewall. On Ubuntu: ufw allow 80,443/tcp, ufw allow 22 (SSH, only if you need it), and ufw enable. If you use SSH, switch off password login and use keys.
6. Keep the OS and Docker updated, and back up MongoDB regularly (steps are in DEPLOY.md).
