import { MongoMemoryServer } from "mongodb-memory-server-core";
import { MongoClient } from "mongodb";
import { mkdir } from "node:fs/promises";

export async function connect({ temporary = false, uri } = {}) {
  let local;
  if (temporary || !uri) {
    if (!temporary) await mkdir(".data", { recursive: true });
    local = await MongoMemoryServer.create({
      binary: { version: "7.0.24" },
      instance: {
        args: process.platform === "win32" ? [] : ["--nounixsocket"],
        storageEngine: "wiredTiger",
        dbPath: temporary ? undefined : ".data",
      },
    });
    uri = local.getUri("cloudguard");
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  async function close() {
    await client.close();
    await local?.stop();
  }
  try {
    await client.connect();
    const collection = client.db().collection("findings");
    await collection.createIndex(
      { provider: 1, resource: 1 },
      { unique: true },
    );
    await collection.createIndex({ updatedAt: -1, _id: -1 });
    return { collection, close };
  } catch (error) {
    await close();
    throw error;
  }
}
