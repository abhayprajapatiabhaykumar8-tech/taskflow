# Deployment guide (Render + MongoDB Atlas, both have free tiers)

## 1. Database: MongoDB Atlas
1. Create a free cluster at https://www.mongodb.com/atlas.
2. **Database Access** → add a user with a password.
3. **Network Access** → add `0.0.0.0/0` (allow from anywhere) so Render can connect.
4. **Connect → Drivers** → copy the connection string and put your password and a database name in it:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/taskflow?retryWrites=true&w=majority`

## 2. Push the code to GitHub
Make sure `.env` is **not** committed (it is in `.gitignore`).

## 3. Web service: Render
1. https://render.com → **New → Web Service** → connect your GitHub repo.
2. Settings: **Runtime** Node, **Build command** `npm install`, **Start command** `npm start`.
3. **Environment variables:**
   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | your Atlas connection string |
   | `JWT_SECRET` | a new long random string |
   | `JWT_EXPIRES_IN` | `7d` |
   | `CLIENT_ORIGIN` | your Render URL, for example `https://taskflow.onrender.com` |
4. Deploy. Open the Render URL and register the first account (it becomes admin).

## Notes
- Free Render services sleep when idle, so the first load can take about 30 seconds.
- Never reuse your local `JWT_SECRET` in production.
- Charts load Chart.js from a CDN, so they need an internet connection.
