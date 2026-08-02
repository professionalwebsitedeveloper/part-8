import { useState, useEffect } from "react";
import Authors from "./components/Authors";
import Books from "./components/Books";
import NewBook from "./components/NewBook";
import Login from "./components/Login";
import Recommended from "./components/Recommended";

const App = () => {
  const [page, setPage] = useState("authors");
  const [refreshKey, setRefreshKey] = useState(0);
  const [token, setToken] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem("library-user-token");
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:4000");

    ws.addEventListener("open", () => {
      ws.send(JSON.stringify({ type: "connection_init", payload: {} }));
      ws.send(
        JSON.stringify({
          id: "book-added-subscription",
          type: "start",
          payload: {
            query: `subscription {
              bookAdded {
                title
                author { name }
                published
                genres
                id
              }
            }`,
          },
        }),
      );
    });

    ws.addEventListener("message", (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "data" && message.payload?.data?.bookAdded) {
          const book = message.payload.data.bookAdded;
          window.alert(`New book added: ${book.title} by ${book.author?.name}`);
          setRefreshKey((value) => value + 1);
        }
      } catch (error) {
        console.error("Subscription message handling failed", error);
      }
    });

    return () => {
      ws.close();
    };
  }, []);

  return (
    <div>
      <div>
        <button onClick={() => setPage("authors")}>authors</button>
        <button onClick={() => setPage("books")}>books</button>
        <button onClick={() => setPage("add")}>add book</button>
        <button onClick={() => setPage("recommended")}>recommended</button>
        <button onClick={() => setPage("login")}>login</button>
        {token && (
          <button
            onClick={() => {
              setToken(null);
              localStorage.removeItem("library-user-token");
              setPage("authors");
            }}
          >
            logout
          </button>
        )}
      </div>

      <Authors
        show={page === "authors"}
        refreshTrigger={refreshKey}
        token={token}
      />

      <Books show={page === "books"} refreshTrigger={refreshKey} />

      <NewBook
        show={page === "add"}
        token={token}
        onBookAdded={() => setRefreshKey((value) => value + 1)}
      />

      <Recommended show={page === "recommended"} token={token} />

      <Login
        show={page === "login"}
        onLogin={(t) => {
          setToken(t);
          localStorage.setItem("library-user-token", t);
          setPage("authors");
        }}
      />
    </div>
  );
};

export default App;
