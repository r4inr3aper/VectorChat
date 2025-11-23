require("dotenv").config();
const { Worker } = require("bullmq");
const { OpenAIEmbeddings } = require("@langchain/openai");
const { QdrantVectorStore } = require("@langchain/qdrant");
const { Document } = require("@langchain/core/documents");
// NOTE: The PDF loader is ESM-only and must be imported from the correct subpath.
// We will import it dynamically inside the job handler to avoid CJS/ESM issues.
// const { CharacterTextSplitter } = require("langchain/text_splitter"); // if needed later

console.log("Worker starting; connecting to Redis at localhost:6379...");

const worker = new Worker(
  "pdf-queue",
  async (job) => {
    const data = typeof job.data === "string" ? JSON.parse(job.data) : job.data;
    console.log("Job received:", data);
    const { PDFLoader } = await import(
      "@langchain/community/document_loaders/fs/pdf"
    );
    const loader = new PDFLoader(data.path);
    const docs = await loader.load();
    console.log("Loaded documents:", docs);
    // const text_splitter = new CharacterTextSplitter({
    //   separator: "\n",
    //   chunkSize: 500,
    //   chunkOverlap: 0,
    // });
    // const texts = await text_splitter.splitText(docs);
    // console.log("Split texts:", texts);
    if (!process.env.OPENAI_API_KEY && !process.env.OPENAI_BASE_URL) {
      console.warn(
        "OpenAI API key not set. Set OPENAI_API_KEY (for OpenAI) or OPENAI_BASE_URL+key (for a proxy like OpenRouter)."
      );
    }
    const embeddings = new OpenAIEmbeddings({
      // Prefer widely supported model name
      model: process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_BASE_URL, // e.g. https://openrouter.ai/api/v1
    });
    const vectorStore = await QdrantVectorStore.fromExistingCollection(
        embeddings,
        {
            url: process.env.QDRANT_URL || "http://localhost:6333",
            collectionName: process.env.QDRANT_COLLECTION || "pdf-rag",
        }
    );
    await vectorStore.addDocuments(docs);
    console.log("Documents added to Qdrant collection.");
  },
  {
    concurrency: 100,
    connection: {
      host: "localhost",
      port: 6379,
    },
  }
);

worker
  .waitUntilReady()
  .then(() => console.log("Worker connected to Redis and ready."))
  .catch((err) => console.error("Worker failed to connect to Redis:", err));

worker.on("active", (job) => console.log(`Processing job ${job.id}...`));
worker.on("completed", (job) => console.log(`Job ${job.id} completed.`));
worker.on("failed", (job, err) => console.error(`Job ${job?.id} failed:`, err));
worker.on("error", (err) => console.error("Worker error:", err));
