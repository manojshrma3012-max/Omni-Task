import { MongoClient } from "mongodb";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";

let client: MongoClient | null = null;
let checkpointerInstance: MongoDBSaver | null = null;

export const initializeCheckpointer = async (): Promise<MongoDBSaver> => {
  if (checkpointerInstance) {
    return checkpointerInstance;
  }

  const uri = process.env.MONGO_DB_URI;
  if (!uri) {
    throw new Error("MONGO_DB_URI environment variable is not set");
  }

  // Created lazily after dotenv.config() runs in index.ts.
  client = new MongoClient(uri);
  await client.connect();

  const checkpointer = new MongoDBSaver({
    client: client as unknown as ConstructorParameters<typeof MongoDBSaver>[0]["client"],
    dbName: "omni_task",
  });
  await checkpointer.setup();

  checkpointerInstance = checkpointer;
  console.log("LangGraph checkpointer initialized");
  return checkpointer;
};

export const closeCheckpointer = async (): Promise<void> => {
  if (client) {
    await client.close();
    client = null;
    checkpointerInstance = null;
  }
};