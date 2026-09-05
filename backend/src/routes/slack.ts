import { Router, Request, Response } from "express";
import { getSlackAuthUrl, exchangeSlackCode } from "../services/slackService";
import { isAuthenticated } from "../middleware/auth";
import prisma from "../config/database";
import { v4 as uuidv4 } from "uuid";

const router = Router();

router.get("/connect", isAuthenticated, (req: Request, res: Response) => {
  const state = uuidv4();
  (req.session as any).slackState = state;
  const url = getSlackAuthUrl(state);
  res.json({ url });
});

router.get("/callback", async (req: Request, res: Response) => {
  const { code, state } = req.query;

  if ((req.session as any)?.slackState !== state) {
    res.status(400).json({ error: "Invalid state" });
    return;
  }

  delete (req.session as any).slackState;

  const result = await exchangeSlackCode(code as string);
  if (!result) {
    res.status(500).json({ error: "Slack OAuth failed" });
    return;
  }

  const userId = (req.session as any)?.passport?.user;
  if (userId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        slackAccessToken: result.accessToken,
        slackTeamId: result.teamId,
        slackUserId: result.userId,
      },
    });
  }

  res.redirect(`${process.env.FRONTEND_URL}`);
});

router.post("/disconnect", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        slackAccessToken: null,
        slackRefreshToken: null,
        slackTeamId: null,
        slackUserId: null,
      },
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to disconnect Slack" });
  }
});

router.get("/status", isAuthenticated, async (req: Request, res: Response) => {
  const user = req.user as any;
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  res.json({
    connected: !!dbUser?.slackAccessToken,
    teamId: dbUser?.slackTeamId,
  });
});

export default router;
