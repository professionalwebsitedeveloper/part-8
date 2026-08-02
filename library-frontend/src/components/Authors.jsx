import { useEffect, useState } from "react";

const Authors = ({ show, refreshTrigger, token }) => {
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [name, setName] = useState("");
  const [born, setBorn] = useState("");
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    if (!show) {
      return;
    }

    const fetchAuthors = async () => {
      setLoading(true);
      setError(null);

      try {
        const query = `
          query {
            allAuthors {
              name
              born
              bookCount
            }
          }
        `;

        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;

        const response = await fetch("http://localhost:4000", {
          method: "POST",
          headers,
          body: JSON.stringify({ query }),
        });

        const result = await response.json();

        if (!response.ok || result.errors) {
          console.error("GraphQL authors error", result);
          throw new Error(
            result.errors?.[0]?.message || "Failed to fetch authors",
          );
        }

        setAuthors(result.data?.allAuthors || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAuthors();
  }, [show, refreshTrigger]);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitError(null);

    const trimmedName = name.trim();
    const parsedBorn = Number(born);
    if (!trimmedName || Number.isNaN(parsedBorn)) {
      setSubmitError(
        "Please select an existing author and enter a valid birth year",
      );
      return;
    }

    try {
      const mutation = `
        mutation EditAuthor($name: String!, $setBornTo: Int!) {
          editAuthor(name: $name, setBornTo: $setBornTo) {
            name
            born
            bookCount
          }
        }
      `;

      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch("http://localhost:4000", {
        method: "POST",
        headers,
        body: JSON.stringify({
          query: mutation,
          variables: {
            name: trimmedName,
            setBornTo: parsedBorn,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok || result.errors) {
        console.error("GraphQL editAuthor error", result);
        throw new Error(
          result.errors?.[0]?.message || "Failed to update author",
        );
      }

      setName("");
      setBorn("");
      setSubmitError(null);
      setError(null);

      const refreshed = await fetch("http://localhost:4000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `
            query {
              allAuthors {
                name
                born
                bookCount
              }
            }
          `,
        }),
      });

      const refreshedResult = await refreshed.json();
      if (!refreshed.ok || refreshedResult.errors) {
        throw new Error(
          refreshedResult.errors?.[0]?.message || "Failed to refresh authors",
        );
      }

      setAuthors(refreshedResult.data?.allAuthors || []);
    } catch (err) {
      setSubmitError(err.message);
    }
  };

  if (!show) {
    return null;
  }

  return (
    <div>
      <h2>authors</h2>
      {loading && <p>loading...</p>}
      {error && <p>error: {error}</p>}
      {!loading && !error && (
        <>
          <table>
            <tbody>
              <tr>
                <th></th>
                <th>born</th>
                <th>books</th>
              </tr>
              {authors.map((author) => (
                <tr key={author.name}>
                  <td>{author.name}</td>
                  <td>{author.born ?? "unknown"}</td>
                  <td>{author.bookCount}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {token ? (
            <form onSubmit={submit}>
              <div>
                <label htmlFor="author-name">name</label>
                <select
                  id="author-name"
                  value={name}
                  onChange={({ target }) => setName(target.value)}
                >
                  <option value="">Select author</option>
                  {authors.map((author) => (
                    <option key={author.name} value={author.name}>
                      {author.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="born-year">born</label>
                <input
                  id="born-year"
                  type="number"
                  value={born}
                  onChange={({ target }) => setBorn(target.value)}
                />
              </div>
              {submitError && <p>error: {submitError}</p>}
              <button type="submit">update author</button>
            </form>
          ) : (
            <p>Log in to set birthyear</p>
          )}
        </>
      )}
    </div>
  );
};

export default Authors;
