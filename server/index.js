require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Queue } = require("bullmq");
const multer = require("multer");
const { OpenAIEmbeddings } = require("@langchain/openai");
const { QdrantVectorStore } = require("@langchain/qdrant");
const OpenAI = require("openai");

const PORT = process.env.PORT || 8000;
let vectorStore;
const openaiClient = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL, // set to https://openrouter.ai/api/v1 for OpenRouter
});
const queue = new Queue("pdf-queue", {
  connection: {
    host: "localhost",
    port: 6379,
  },
});
async function initVectorStore() {
  const embeddings = new OpenAIEmbeddings({
    model: process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL, // e.g. https://openrouter.ai/api/v1
  });
  vectorStore = await QdrantVectorStore.fromExistingCollection(embeddings, {
    url: process.env.QDRANT_URL || "http://localhost:6333",
    apiKey: process.env.QDRANT_API_KEY,
    collectionName: process.env.QDRANT_COLLECTION || "pdf-rag",
  });
}

const storage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    cb(null, "uploads/");
  },
  filename: function (_req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + ".pdf");
  },
});
const upload = multer({ storage });

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Basic root route
app.get("/", (_req, res) => {
  res.send("PDF-RAG Express server is running.");
});

app.post("/upload", upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  await queue.add("process-pdf", {
    filename: file.originalname,
    mimetype: file.mimetype,
    path: file.path,
    size: file.size,
  });

  return res.json({ status: "file uploaded to backend!" });
});

app.get("/chat", async (req, res) => {
  const query = req.query.query || req.query.q;
  if (!query) {
    return res.status(400).json({ error: "No query provided" });
  }
  if (!vectorStore) {
    return res.status(503).json({ error: "Vector store not initialized yet" });
  }
  try {
    const k = Number(req.query.k) || 2;
    const retriever = vectorStore.asRetriever({ k });
    let results = await retriever.invoke(query);
    const systemPrompt = `You are a helpful assistant that answers the user's query based on the provided context.\nContext: ${JSON.stringify(
      results
    )}`;

    const chatResult = await openaiClient.chat.completions.create({
      model:
        process.env.OPENAI_CHAT_MODEL ||
        "gpt-3.5-turbo", // set in .env to your preferred model
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: query },
      ],
    });
    return res.json({ status: "ok", data: chatResult.choices[0].message.content });
  } catch (err) {
    console.error("/chat error:", err);
    return res.status(500).json({ error: "Search failed" });
  }
});

initVectorStore()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Express server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize vector store:", err);
    process.exit(1);
  });
