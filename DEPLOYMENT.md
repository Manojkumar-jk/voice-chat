# 🚀 Deployment Guide

Deploy your PUBG-style voice chat to various hosting platforms.

## 🌐 Quick Deploy Options

### 1. Railway (Recommended - Free Tier)
[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template)

**Steps:**
1. Push code to GitHub
2. Go to [Railway.app](https://railway.app)
3. Click "Deploy from GitHub repo"
4. Select your repository
5. Railway auto-detects Node.js and deploys

**Features:**
- ✅ Free tier with 500 hours/month
- ✅ Automatic HTTPS
- ✅ WebSocket support
- ✅ Custom domains

### 2. Render (Free Tier)
1. Push code to GitHub
2. Go to [Render.com](https://render.com)
3. Create new "Web Service"
4. Connect GitHub repo
5. Use these settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`

**Features:**
- ✅ Free tier available
- ✅ Automatic SSL
- ✅ WebSocket support

### 3. Heroku
```bash
# Install Heroku CLI
npm install -g heroku

# Login and create app
heroku login
heroku create your-pubg-voice-chat

# Deploy
git add .
git commit -m "Deploy PUBG voice chat"
git push heroku main
```

### 4. DigitalOcean App Platform
1. Push to GitHub
2. Go to DigitalOcean Apps
3. Create app from GitHub
4. Select repository
5. Auto-detects Node.js settings

### 5. Vercel (Serverless)
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel

# Follow prompts
```

**Note**: Vercel works but has limitations with WebSocket connections.

## 🐳 Docker Deployment

### Build and Run Locally
```bash
# Build image
docker build -t pubg-voice-chat .

# Run container
docker run -p 3000:3000 pubg-voice-chat
```

### Deploy to Docker Hub
```bash
# Tag and push
docker tag pubg-voice-chat yourusername/pubg-voice-chat
docker push yourusername/pubg-voice-chat
```

## ☁️ Cloud Platforms

### AWS (EC2 + Load Balancer)
1. Launch EC2 instance (t3.micro for testing)
2. Install Node.js and PM2
3. Clone repository
4. Run with PM2:
```bash
npm install -g pm2
pm2 start server.js --name "pubg-voice"
pm2 startup
pm2 save
```

### Google Cloud Platform
```bash
# Deploy to Cloud Run
gcloud run deploy pubg-voice-chat \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

## 🔧 Environment Variables

Set these on your hosting platform:

```bash
NODE_ENV=production
PORT=3000  # Usually auto-set by platform
```

## 🌍 Custom Domain Setup

### Railway
1. Go to project settings
2. Add custom domain
3. Update DNS records as shown

### Render
1. Go to service settings
2. Add custom domain
3. Configure DNS CNAME

## 📊 Monitoring & Scaling

### Basic Health Check
Your app includes a health check at `/` that returns the HTML page.

### Scaling Considerations
- **Memory**: ~50MB per 100 concurrent users
- **CPU**: Low usage (no audio mixing on server)
- **Bandwidth**: ~64kbps per active voice connection

### Production Optimizations
```javascript
// Add to server.js for production
if (process.env.NODE_ENV === 'production') {
  // Enable compression
  app.use(require('compression')());
  
  // Security headers
  app.use(require('helmet')());
  
  // Rate limiting
  const rateLimit = require('express-rate-limit');
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
  }));
}
```

## 🔒 HTTPS Requirements

**Important**: Voice chat requires HTTPS in production because:
- `getUserMedia()` only works on HTTPS
- WebSocket connections need secure context
- Most hosting platforms provide automatic HTTPS

## 🧪 Testing Your Deployment

1. **Open multiple browser tabs** to your deployed URL
2. **Test voice chat** between different devices/networks
3. **Check WebSocket connections** in browser dev tools
4. **Monitor server logs** for any errors

## 🚨 Common Issues

### WebSocket Connection Failed
- Ensure hosting platform supports WebSockets
- Check firewall settings
- Verify HTTPS is working

### Microphone Access Denied
- Must use HTTPS in production
- Check browser permissions
- Test on different browsers

### High Latency
- Choose hosting region close to users
- Consider CDN for static assets
- Monitor server response times

## 💡 Recommended: Railway Deployment

Railway is the easiest option for this project:

1. **Push to GitHub**
2. **Connect Railway to your repo**
3. **Deploy automatically**
4. **Get HTTPS URL instantly**

Your voice chat will be live in under 2 minutes! 🚀