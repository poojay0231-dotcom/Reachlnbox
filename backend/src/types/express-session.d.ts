declare module "express-session" {
  interface SessionData {
    userId?: string;
    user?: any;
  }
}
