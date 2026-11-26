import { Router, Request, Response } from "express";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
const session = require("express-session");
import { config } from "../config";
import { findOrCreateUser } from "../middleware/auth";
import prisma from "../config/database";

const router = Router();

export function hasGoogleCredentialsConfigured() {
  const clientId = config.google.clientId?.trim();
  const clientSecret = config.google.clientSecret?.trim();

  return Boolean(
    clientId &&
      clientSecret &&
      clientId !== "your_google_client_id" &&
      clientSecret !== "your_google_client_secret"
  );
}

export function sessionMiddleware() {
  return session({
    secret: config.session.secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: config.nodeEnv === "production",
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: config.nodeEnv === "production" ? "none" : "lax",
    },
  });
}

export function setupPassport() {
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { id } });
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  if (!hasGoogleCredentialsConfigured()) {
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: config.google.clientId,
        clientSecret: config.google.clientSecret,
        callbackURL: config.google.callbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const user = await findOrCreateUser({
            googleId: profile.id,
            email: profile.emails?.[0]?.value || "",
            name: profile.displayName,
            avatar: profile.photos?.[0]?.value,
          });
          done(null, user);
        } catch (error) {
          done(error as Error);
        }
      }
    )
  );
}

router.get("/dev-login", async (req: Request, res: Response, next: any) => {
  try {
    const demoUser = await findOrCreateUser({
      googleId: "local-dev-user",
      email: "dev@localhost.local",
      name: "Local Developer",
      avatar: undefined,
    });

    const sessionData = req.session as any;
    sessionData.userId = demoUser.id;
    sessionData.user = demoUser;

    req.login(demoUser, (loginError) => {
      if (loginError) {
        return next(loginError);
      }

      return res.redirect(`${config.frontendUrl}/dashboard`);
    });
  } catch (error) {
    next(error);
  }
});

router.get(
  "/google",
  (req: Request, res: Response, next: any) => {
    if (!hasGoogleCredentialsConfigured()) {
      return res.redirect(`${config.frontendUrl}/dashboard`);
    }

    return passport.authenticate("google", { scope: ["profile", "email"] })(req, res, next);
  }
);

router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: `${config.frontendUrl}/login` }),
  (_req: Request, res: Response) => {
    res.redirect(config.frontendUrl);
  }
);

router.get("/me", async (req: Request, res: Response) => {
  if (req.isAuthenticated()) {
    const user = req.user as any;
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
    });
    return;
  }

  const sessionData = req.session as any;
  const userId = sessionData?.userId;
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      res.json({
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
      });
      return;
    }
  }

  res.status(401).json({ error: "Not authenticated" });
});

router.post("/logout", (req: Request, res: Response) => {
  req.logout((err) => {
    if (err) {
      res.status(500).json({ error: "Logout failed" });
      return;
    }

    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        res.status(500).json({ error: "Logout failed" });
        return;
      }

      res.json({ success: true });
    });
  });
});

export default router;
