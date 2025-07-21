import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { initializeFirestoreData } from "./lib/initializeFirestore";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Initialize Firestore data on startup
  await initializeFirestoreData();
  
  // Register API routes FIRST with explicit middleware to ensure they're handled before static files - Updated June 30, 2025
  app.use('/api', (req, res, next) => {
    console.log(`API Request: ${req.method} ${req.path}`);
    next();
  });
  
  const server = await registerRoutes(app);

  // Hunt-specific Open Graph middleware for social media link previews
  // This must be added before Vite middleware to intercept requests
  app.get("*", async (req, res, next) => {
    // Only handle requests from social media bots
    const userAgent = req.headers['user-agent'] || '';
    const isBot = /facebookexternalhit|twitterbot|LinkedInBot|WhatsApp|Slack|Telegram|discord|googlebot/i.test(userAgent);
    
    if (!isBot) {
      return next();
    }

    console.log(`SSR: Bot detected, checking for hunt data. User-Agent: ${userAgent.slice(0, 50)}...`);

    const url = new URL(req.url, `${req.protocol}://${req.get('host')}`);
    const huntParam = url.searchParams.get('hunt');

    try {
      // Import storage dynamically to get hunt data
      const { storage } = await import('./storage');
      const hunts = await storage.getAllHunts();
      let hunt = null;
      
      if (huntParam) {
        // Look for specific hunt from URL parameter
        hunt = hunts.find((h: any) => 
          h.id.toString() === huntParam || 
          h.name.toLowerCase().replace(/\s+/g, '-') === huntParam.toLowerCase()
        );
      } else {
        // No hunt parameter - use default collection, or fall back to first active hunt with banner
        hunt = hunts.find((h: any) => h.isDefault) || 
               hunts.find((h: any) => h.isActive && h.bannerImageUrl) || null;
      }
      
      if (!hunt || !hunt.bannerImageUrl) {
        return next();
      }

      const huntSource = huntParam ? `hunt-specific (${huntParam})` : 'default collection';
      console.log(`SSR: Serving ${huntSource} page for: ${hunt.name}, User-Agent: ${userAgent}`);

      // Generate HTML with hunt-specific Open Graph tags
      const huntTitle = `${hunt.name} - BumpaGo`;
      const huntDescription = hunt.description || 'Embark on exciting scavenger hunts, collect digital miniatures, and explore local businesses with BumpaGo. Family-friendly adventures start here!';
      const currentUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

      const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1" />
    
    <!-- Favicon -->
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/favicon.png" />
    
    <!-- Primary Meta Tags -->
    <title>${huntTitle}</title>
    <meta name="title" content="${huntTitle}" />
    <meta name="description" content="${huntDescription}" />
    
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${currentUrl}" />
    <meta property="og:title" content="${huntTitle}" />
    <meta property="og:description" content="${huntDescription}" />
    <meta property="og:image" content="${hunt.bannerImageUrl}" />
    <meta property="og:image:width" content="1024" />
    <meta property="og:image:height" content="512" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:site_name" content="BumpaGo" />
    
    <!-- Twitter -->
    <meta property="twitter:card" content="summary_large_image" />
    <meta property="twitter:url" content="${currentUrl}" />
    <meta property="twitter:title" content="${huntTitle}" />
    <meta property="twitter:description" content="${huntDescription}" />
    <meta property="twitter:image" content="${hunt.bannerImageUrl}" />
    
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@100;200;300;400;500;600;700;800;900&display=swap" rel="stylesheet">
    
    <!-- Redirect to main app after meta tags are loaded -->
    <script>
      // For bots, don't redirect to let them scrape the meta tags
      if (!/facebookexternalhit|twitterbot|LinkedInBot|WhatsApp|Slack|Telegram|discord|googlebot/i.test(navigator.userAgent)) {
        ${huntParam ? 
          `window.location.replace("${currentUrl.split('?')[0]}?hunt=${encodeURIComponent(huntParam)}");` :
          `window.location.replace("${currentUrl.split('?')[0]}");`
        }
      }
    </script>
  </head>
  <body>
    <div style="text-align: center; padding: 50px; font-family: Arial, sans-serif;">
      <h1>${hunt.name}</h1>
      <p>${huntDescription}</p>
      <img src="${hunt.bannerImageUrl}" alt="${hunt.name}" style="max-width: 100%; height: auto; margin: 20px 0;" />
      <p><a href="${currentUrl.split('?')[0]}" style="color: #3B82F6; text-decoration: none;">Continue to BumpaGo →</a></p>
    </div>
  </body>
</html>`;

      res.set('Content-Type', 'text/html');
      res.send(html);
    } catch (error) {
      console.error('Error in hunt-specific SSR:', error);
      next();
    }
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
    
    // Add catch-all route for client-side routing in production
    // This must come after serveStatic to ensure static files are served first
    app.get("*", (req, res) => {
      // Don't interfere with API routes
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API route not found' });
      }
      
      // For all other routes (including /collect/*, /admin/*, etc.), serve the React app
      const path = require('path');
      const distPath = path.resolve(__dirname, "public");
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
