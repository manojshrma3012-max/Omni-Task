import { MongoClient } from "mongodb";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
const client = new MongoClient(process.env.MONGO_DB_URI!);
export const initializeCheckpointer = async () => {
  await client.connect();
  const checkpointer = new MongoDBSaver({
    client: client as unknown as ConstructorParameters<typeof MongoDBSaver>[0]["client"],
    dbName: "omni_task",
  });
  await checkpointer.setup();
  console.log("LangGraph checkpointer initialized");
  return checkpointer;
};