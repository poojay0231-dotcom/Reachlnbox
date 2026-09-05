import { Client } from "@elastic/elasticsearch";
import { config } from "./index";

const esClient = new Client({ node: config.elasticsearch.url });

export async function ensureEmailIndex() {
  try {
    const exists = await esClient.indices.exists({ index: "emails" });
    if (!exists) {
      await esClient.indices.create({
        index: "emails",
        body: {
          mappings: {
            properties: {
              id: { type: "keyword" },
              jobId: { type: "keyword" },
              recipientEmail: { type: "text", fields: { keyword: { type: "keyword" } } },
              subject: { type: "text" },
              body: { type: "text" },
              senderEmail: { type: "keyword" },
              status: { type: "keyword" },
              scheduledTime: { type: "date" },
              sentTime: { type: "date" },
              createdAt: { type: "date" },
              batchId: { type: "keyword" },
              userId: { type: "keyword" },
            },
          },
        },
      });
      console.log("Elasticsearch index 'emails' created");
    }
  } catch (error) {
    console.warn("Elasticsearch not available, search features disabled:", (error as Error).message);
  }
}

export default esClient;
