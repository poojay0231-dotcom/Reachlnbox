import { Client } from "@elastic/elasticsearch";

export interface SearchEmailsParams {
  query?: string;
  status?: string;
  recipientEmail?: string;
  senderEmail?: string;
  batchId?: string;
  userId?: string;
  from?: number;
  size?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

import esClient from "../config/elasticsearch";
import prisma from "../config/database";

export async function searchEmails(params: SearchEmailsParams) {
  const {
    query,
    status,
    recipientEmail,
    senderEmail,
    batchId,
    userId,
    from = 0,
    size = 50,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = params;

  const must: any[] = [];
  const filter: any[] = [];

  if (userId) {
    filter.push({ term: { userId } });
  }
  if (status) {
    filter.push({ term: { status } });
  }
  if (recipientEmail) {
    filter.push({ term: { "recipientEmail.keyword": recipientEmail } });
  }
  if (senderEmail) {
    filter.push({ term: { senderEmail } });
  }
  if (batchId) {
    filter.push({ term: { batchId } });
  }
  if (query) {
    must.push({
      multi_match: {
        query,
        fields: ["subject^3", "body^2", "recipientEmail", "senderEmail"],
        type: "best_fields",
        fuzziness: "AUTO",
      },
    });
  }

  const body: any = {
    query: {
      bool: {
        must: must.length > 0 ? must : [{ match_all: {} }],
        filter,
      },
    },
    sort: [{ [sortBy]: { order: sortOrder } }],
    from,
    size,
    highlight: {
      fields: {
        subject: {},
        body: {},
      },
    },
  };

  try {
    const result = await esClient.search({
      index: "emails",
      body,
    });

    return {
      total: (result.hits.total as any)?.value || 0,
      hits: result.hits.hits.map((hit: any) => ({
        ...hit._source,
        _score: hit._score,
        _highlights: hit.highlight,
      })),
    };
  } catch (error) {
    console.warn("Elasticsearch search failed, falling back:", (error as Error).message);
    const statuses = status === "scheduled"
      ? ["scheduled", "queued", "rate_limited"]
      : status === "sent"
        ? ["sent", "failed"]
        : status
          ? [status]
          : undefined;
    const textFilter = query
      ? {
          OR: [
            { subject: { contains: query } },
            { body: { contains: query } },
            { recipientEmail: { contains: query } },
            { senderEmail: { contains: query } },
          ],
        }
      : {};
    const where = {
      ...(userId ? { userId } : {}),
      ...(statuses ? { status: { in: statuses } } : {}),
      ...(recipientEmail ? { recipientEmail } : {}),
      ...(senderEmail ? { senderEmail } : {}),
      ...(batchId ? { batchId } : {}),
      ...textFilter,
    };
    const [hits, total] = await Promise.all([
      prisma.emailJob.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: from,
        take: size,
      }),
      prisma.emailJob.count({ where }),
    ]);
    return { total, hits };
  }
}
