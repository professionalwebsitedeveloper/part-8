require("dotenv").config();
const http = require("http");
const { ApolloServer } = require("@apollo/server");
const { WebSocketServer } = require("ws");
const mongoose = require("mongoose");
const typeDefs = require("./schema");
const resolvers = require("./resolvers");

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/library";

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch((error) => {
    console.error("MongoDB connection error", error);
  });

const server = new ApolloServer({
  typeDefs,
  resolvers,
});

const createHttpServer = async () => {
  const httpServer = http.createServer(async (req, res) => {
    if (req.method !== "POST") {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          errors: [{ message: "Only POST requests are supported" }],
        }),
      );
      return;
    }

    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", async () => {
      try {
        const parsed = JSON.parse(body);
        const result = await server.executeOperation(
          {
            query: parsed.query,
            variables: parsed.variables,
            operationName: parsed.operationName,
          },
          {
            contextValue: { req },
          },
        );

        const payload =
          result.body.kind === "single"
            ? result.body.singleResult
            : result.body;

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(payload));
      } catch (error) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ errors: [{ message: error.message }] }));
      }
    });
  });

  const wsServer = new WebSocketServer({ server: httpServer });
  const subscriptions = new Set();

  wsServer.on("connection", (socket) => {
    subscriptions.add(socket);

    socket.on("message", (message) => {
      try {
        const parsed = JSON.parse(message.toString());
        if (parsed.type === "connection_init") {
          socket.send(JSON.stringify({ type: "connection_ack" }));
        }

        if (parsed.type === "start") {
          socket.subscriptionId = parsed.id;
          socket.isSubscribed = true;
        }

        if (parsed.type === "stop") {
          socket.isSubscribed = false;
        }
      } catch (error) {
        console.error("Subscription message error", error);
      }
    });

    socket.on("close", () => {
      subscriptions.delete(socket);
    });
  });

  const publishBookAdded = (book) => {
    const payload = JSON.stringify({
      type: "data",
      payload: { data: { bookAdded: book } },
    });

    subscriptions.forEach((socket) => {
      if (socket.isSubscribed) {
        socket.send(payload);
      }
    });
  };

  resolvers.Subscription.bookAdded.subscribe = () => ({
    [Symbol.asyncIterator]: async function* () {
      const queue = [];
      const handler = (book) => queue.push(book);
      resolvers.Subscription.bookAdded._listeners.add(handler);
      try {
        while (true) {
          if (queue.length > 0) {
            yield queue.shift();
          } else {
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
        }
      } finally {
        resolvers.Subscription.bookAdded._listeners.delete(handler);
      }
    },
  });

  resolvers.Subscription.bookAdded._listeners = new Set();
  resolvers.Subscription.bookAdded.publish = (book) => {
    resolvers.Subscription.bookAdded._listeners.forEach((listener) =>
      listener(book),
    );
    publishBookAdded(book);
  };

  return httpServer;
};

if (require.main === module) {
  server.start().then(async () => {
    const httpServer = await createHttpServer();
    httpServer.listen(4000, () => {
      console.log("Server ready at http://localhost:4000");
    });
  });
}

module.exports = server;
