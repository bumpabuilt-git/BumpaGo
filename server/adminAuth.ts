import type { Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import admin from "firebase-admin";

interface AuthenticatedRequest extends Request {
  user?: any;
  userId?: number;
}

export async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log("Admin middleware - no valid auth header found");
      return res.status(401).json({ message: "Authentication required" });
    }

    const token = authHeader.split('Bearer ')[1];
    
    try {
      // Verify the Firebase Auth token
      const decodedToken = await admin.auth().verifyIdToken(token);
      const firebaseUid = decodedToken.uid;
      
      // Get user from database using Firebase UID
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      
      if (!user) {
        console.log("Admin middleware - user not found in database");
        return res.status(401).json({ message: "User not found" });
      }
      
      // Check if user has admin or moderator role
      if (!user.roles.includes('admin') && !user.roles.includes('moderator')) {
        console.log("Admin middleware - user lacks admin/moderator privileges");
        return res.status(403).json({ message: "Admin privileges required" });
      }
      
      // Add user info to request object
      req.user = user;
      req.userId = user.id;
      
      console.log(`Admin middleware - authenticated user: ${user.email} (${user.id})`);
      next();
      
    } catch (tokenError) {
      console.error("Admin middleware - token verification failed:", tokenError);
      return res.status(401).json({ message: "Invalid authentication token" });
    }
    
  } catch (error) {
    console.error("Admin auth middleware error:", error);
    res.status(500).json({ message: "Authentication error" });
  }
}