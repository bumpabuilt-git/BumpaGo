import type { Request, Response, NextFunction } from "express";
import { storage } from "./storage";

interface AuthenticatedRequest extends Request {
  user?: any;
}

export async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    // Get Firebase UID from request (could be from session, header, or query param)
    const firebaseUid = req.headers['x-firebase-uid'] as string || 
                       req.query.firebaseUid as string ||
                       req.body?.firebaseUid;
    
    if (!firebaseUid) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // Get user data from storage
    const user = await storage.getUserByFirebaseUid(firebaseUid);
    
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    // Check if user has admin role
    if (!user.roles || !user.roles.includes('admin')) {
      return res.status(403).json({ message: "Admin access required" });
    }

    // Add user to request object
    req.user = user;
    next();
  } catch (error) {
    console.error("Admin auth middleware error:", error);
    res.status(500).json({ message: "Authentication error" });
  }
}