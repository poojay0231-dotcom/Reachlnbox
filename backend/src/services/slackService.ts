import { config } from "../config";
import prisma from "../config/database";

interface SlackMessage {
  text: string;
  blocks?: any[];
}

export async function sendSlackRateLimitNotification(
  accessToken: string,
  senderEmail: string,
  limit: number
): Promise<boolean> {
  if (!accessToken) return false;

  const message: SlackMessage = {
    text: `Email rate limit reached for ${senderEmail}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: ":warning: Email Rate Limit Hit",
          emoji: true,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Sender:*\n${senderEmail}`,
          },
          {
            type: "mrkdwn",
            text: `*Hourly Limit:*\n${limit} emails/hour`,
          },
        ],
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "The remaining queued emails have been rescheduled to the next available hour window.",
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Sent from ReachInbox Scheduler at ${new Date().toISOString()}`,
          },
        ],
      },
    ],
  };

  try {
    const response = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        channel: config.slack.channel,
        ...message,
      }),
    });

    const data: any = await response.json();
    if (!data.ok) {
      console.warn("Slack notification failed:", data.error);
      return false;
    }

    return true;
  } catch (error) {
    console.warn("Slack notification failed:", (error as Error).message);
    return false;
  }
}

export function getSlackAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: config.slack.clientId || "",
    scope: "chat:write,channels:read",
    redirect_uri: config.slack.redirectUri || "",
    state,
  });

  return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
}

export async function exchangeSlackCode(code: string): Promise<{
  accessToken: string;
  teamId: string;
  userId: string;
} | null> {
  try {
    const response = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.slack.clientId || "",
        client_secret: config.slack.clientSecret || "",
        code,
        redirect_uri: config.slack.redirectUri || "",
      }).toString(),
    });

    const data: any = await response.json();
    if (!data.ok) {
      console.error("Slack OAuth error:", data.error);
      return null;
    }

    return {
      accessToken: data.access_token,
      teamId: data.team?.id || "",
      userId: data.authed_user?.id || "",
    };
  } catch (error) {
    console.error("Slack OAuth error:", error);
    return null;
  }
}
