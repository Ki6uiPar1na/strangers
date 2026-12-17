# Deploying AnonChat JKKNIU (VPS + Docker + HTTPS)

You need: a Linux VPS (Ubuntu, 1-2 GB RAM) and a domain name.

## 1. Point the domain
Create an **A record** for your domain (e.g. `chat.example.com`) pointing to the server's public IP.

## 2. Prepare the server
```bash
curl -fsSL https://get.docker.com | sh
sudo ufw allow 22 && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 3. Copy the project
Use `git clone <your repo>` or `rsync -av --exclude node_modules --exclude .env ./ user@server:~/anonchat/`.

## 4. Configure
```bash
cd ~/anonchat
cp .env.production.example .env
nano .env        # set DOMAIN, MONGO_PASSWORD, JWT_SECRET (openssl rand -hex 32), ADMIN_EMAIL, ADMIN_PASSWORD
```

## 5. Start
```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f app     # watch it start
```
Open `https://your-domain`. The first visit can take a few seconds while Caddy gets the certificate.
Admin panel: `https://your-domain/admin`.

## Only ports 80 and 443 are public
MongoDB and the Node app are not published, only Caddy is. Do not add `ports:` to `mongo` or `app`.

## Update after code changes
```bash
git pull   # or rsync again
docker compose -f docker-compose.prod.yml up -d --build
```

## Backup / restore the database
```bash
docker compose -f docker-compose.prod.yml exec -T mongo sh -c 'mongodump -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive' > backup-$(date +%F).archive
# restore:
docker compose -f docker-compose.prod.yml exec -T mongo sh -c 'mongorestore -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --drop' < backup-YYYY-MM-DD.archive
```

## Quick test without a server (Cloudflare Tunnel)
Run the stack locally and share a temporary link: `cloudflared tunnel --url http://localhost:80`
(only works while your computer is on).

## Checklist
- [ ] Strong `ADMIN_PASSWORD` and random `JWT_SECRET`
- [ ] DNS A record points to the server
- [ ] Ports 80/443 open, nothing else
- [ ] Regular database backups
