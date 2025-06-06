import { Request, Response, NextFunction } from 'express';

// Extend Request interface to include environment override
declare global {
  namespace Express {
    interface Request {
      forceProduction?: boolean;
    }
  }
}

export function environmentOverrideMiddleware(req: Request, res: Response, next: NextFunction) {
  // Check for production override from frontend
  const forceProduction = req.headers['x-force-production'] === 'true';
  
  if (forceProduction) {
    req.forceProduction = true;
    console.log('🔀 Environment Override: Forcing production mode for this request');
  }
  
  next();
}