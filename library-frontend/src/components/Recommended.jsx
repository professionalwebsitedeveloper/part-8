import { useEffect, useState } from "react";

const Recommended = ({ show, token }) => {
  const [favoriteGenre, setFavoriteGenre] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!show) return;
    if (!token) return;

    const fetchRecommendations = async () => {
      setLoading(true);
      setError(null);

      try {
        const meQuery = `
          query { me { username favoriteGenre id } }
        `;

        const meResp = await fetch("http://localhost:4000", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ query: meQuery }),
        });

        const meResult = await meResp.json();
        if (!meResp.ok || meResult.errors) {
          throw new Error(
            meResult.errors?.[0]?.message || "Failed to fetch user",
          );
        }

        const fav = meResult.data?.me?.favoriteGenre || null;
        setFavoriteGenre(fav);

        if (!fav) {
          setBooks([]);
          setLoading(false);
          return;
        }

        const booksQuery = `
          query AllByGenre($genre: String) {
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
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            query: booksQuery,
            variables: { genre: fav },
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

    fetchRecommendations();
  }, [show, token]);

  if (!show) return null;

  if (!token) return <p>Log in to see recommendations</p>;

  return (
    <div>
      <h2>books</h2>
      {favoriteGenre && (
        <p>
          in your favorite genre <b>{favoriteGenre}</b>
        </p>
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

export default Recommended;
