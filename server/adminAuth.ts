import type { Request, Response, NextFunction } from "express";
import { storage } from "./storage";

interface AuthenticatedRequest extends Request {
  user?: any;
}

export async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    // For now, temporarily allow all requests to admin endpoints
    // This needs to be properly implemented with Firebase Auth token verification
    console.log("Admin middleware - temporarily allowing all requests");
    console.log("TODO: Implement proper Firebase Auth token verification");
    
    // Set a temporary admin user for testing until proper auth is implemented
    req.user = {
      userId: 644303138, // Test admin user ID
      firebaseUid: 'Y26wGdwlI5VbyxDeEdl8OkLLIzf2',
      roles: ['admin']
    };
    
    next();
  } catch (error) {
    console.error("Admin auth middleware error:", error);
    res.status(500).json({ message: "Authentication error" });
  }
}

export async function requireAdminOrModerator(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    // For now, temporarily allow all requests to admin/moderator endpoints
    // This needs to be properly implemented with Firebase Auth token verification
    console.log("Admin/Moderator middleware - temporarily allowing all requests");
    console.log("TODO: Implement proper Firebase Auth token verification");
    
    // Set a temporary admin user for testing until proper auth is implemented
    req.user = {
      userId: 644303138, // Test admin user ID
      firebaseUid: 'Y26wGdwlI5VbyxDeEdl8OkLLIzf2',
      roles: ['admin'] // This would be checked in real implementation
    };
    
    next();
  } catch (error) {
    console.error("Admin/Moderator auth middleware error:", error);
    res.status(500).json({ message: "Authentication error" });
  }
}