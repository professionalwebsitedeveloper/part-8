import { useEffect, useState } from "react";

const Books = ({ show, refreshTrigger }) => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedGenre, setSelectedGenre] = useState(null);
  const [genres, setGenres] = useState([]);

  useEffect(() => {
    if (!show) {
      return;
    }

    const fetchAll = async () => {
      setLoading(true);
      setError(null);

      try {
        // fetch all books (no genre) to build the available genres list
        const genresQuery = `
          query {
            allBooks {
              genres
            }
          }
        `;

        const genresResp = await fetch("http://localhost:4000", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: genresQuery }),
        });

        const genresResult = await genresResp.json();
        if (!genresResp.ok || genresResult.errors) {
          throw new Error(
            genresResult.errors?.[0]?.message || "Failed to fetch genres",
          );
        }

        const all = genresResult.data?.allBooks || [];
        const unique = Array.from(
          new Set(all.flatMap((b) => b.genres || [])),
        ).sort();
        setGenres(unique);

        // fetch books filtered by selected genre (server-side)
        const booksQuery = `
          query AllBooks($genre: String) {
            allBooks(genre: $genre) {
              title
              author { name }
              published
              genres
              id
            }
          }
        `;

        const booksResp = await fetch("http://localhost:4000", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: booksQuery,
            variables: { genre: selectedGenre },
          }),
        });

        const booksResult = await booksResp.json();
        if (!booksResp.ok || booksResult.errors) {
          throw new Error(
            booksResult.errors?.[0]?.message || "Failed to fetch books",
          );
        }

        setBooks(booksResult.data?.allBooks || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [show, refreshTrigger, selectedGenre]);

  if (!show) {
    return null;
  }

  return (
    <div>
      <h2>books</h2>
      {/* genre filter buttons */}
      {genres.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <button
            onClick={() => setSelectedGenre(null)}
            style={{
              fontWeight: selectedGenre ? "normal" : "bold",
              marginRight: 6,
            }}
          >
            all genres
          </button>
          {genres.map((g) => (
            <button
              key={g}
              onClick={() => setSelectedGenre(g)}
              style={{
                fontWeight: selectedGenre === g ? "bold" : "normal",
                marginRight: 6,
              }}
            >
              {g}
            </button>
          ))}
        </div>
      )}
      {loading && <p>loading...</p>}
      {error && <p>error: {error}</p>}
      {!loading && !error && (
        <table>
          <tbody>
            <tr>
              <th></th>
              <th>author</th>
              <th>published</th>
            </tr>
            {books.map((book) => (
              <tr key={book.id}>
                <td>{book.title}</td>
                <td>{book.author?.name}</td>
                <td>{book.published}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default Books;
