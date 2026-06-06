import { NextFunction, Request, Response } from "express";

// Rate limiting disabled — passthrough middleware
export const loginLimiter = (_req: Request, _res: Response, next: NextFunction) => next();
