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
    
    next();
  } catch (error) {
    console.error("Admin auth middleware error:", error);
    res.status(500).json({ message: "Authentication error" });
  }
}