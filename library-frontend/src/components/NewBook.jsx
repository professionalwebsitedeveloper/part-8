import { useState } from "react";

const NewBook = ({ show, onBookAdded, token }) => {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [published, setPublished] = useState("");
  const [genre, setGenre] = useState("");
  const [genres, setGenres] = useState([]);
  const [error, setError] = useState(null);

  if (!show) {
    return null;
  }

  const submit = async (event) => {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedAuthor = author.trim();
    const publishedYear = Number(published);

    if (!trimmedTitle || !trimmedAuthor || Number.isNaN(publishedYear)) {
      setError("Title, author, and published year are required");
      return;
    }

    try {
      const query = `
        mutation AddBook($title: String!, $author: String!, $published: Int!, $genres: [String!]!) {
          addBook(title: $title, author: $author, published: $published, genres: $genres) {
            title
            author { name }
            published
            id
          }
        }
      `;

      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch("http://localhost:4000", {
        method: "POST",
        headers,
        body: JSON.stringify({
          query,
          variables: {
            title: trimmedTitle,
            author: trimmedAuthor,
            published: publishedYear,
            genres,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok || result.errors) {
        console.error("GraphQL addBook error", result);
        throw new Error(result.errors?.[0]?.message || "Failed to add book");
      }

      setTitle("");
      setPublished("");
      setAuthor("");
      setGenres([]);
      setGenre("");
      onBookAdded?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const addGenre = () => {
    const trimmedGenre = genre.trim();
    if (!trimmedGenre) {
      return;
    }

    setGenres(genres.concat(trimmedGenre));
    setGenre("");
  };

  return (
    <div>
      <form onSubmit={submit}>
        <div>
          <label htmlFor="title">title</label>
          <input
            id="title"
            value={title}
            onChange={({ target }) => setTitle(target.value)}
          />
        </div>
        <div>
          <label htmlFor="author">author</label>
          <input
            id="author"
            value={author}
            onChange={({ target }) => setAuthor(target.value)}
          />
        </div>
        <div>
          <label htmlFor="published">published</label>
          <input
            id="published"
            type="number"
            value={published}
            onChange={({ target }) => setPublished(target.value)}
          />
        </div>
        <div>
          <label htmlFor="genre">genre</label>
          <input
            id="genre"
            value={genre}
            onChange={({ target }) => setGenre(target.value)}
          />
          <button onClick={addGenre} type="button">
            add genre
          </button>
        </div>
        <div>genres: {genres.join(" ")}</div>
        {error && <p>error: {error}</p>}
        <button type="submit">create book</button>
      </form>
    </div>
  );
};

export default NewBook;
