import { useState } from "react";

const Login = ({ show, onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);

  if (!show) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);

    try {
      const query = `
        mutation Login($username: String!, $password: String!) {
          login(username: $username, password: $password) {
            value
          }
        }
      `;

      const response = await fetch("http://localhost:4000", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          variables: { username: username.trim(), password },
        }),
      });

      const result = await response.json();

      if (!response.ok || result.errors) {
        throw new Error(result.errors?.[0]?.message || "Login failed");
      }

      const token = result.data?.login?.value;
      if (!token) throw new Error("No token received");

      onLogin(token);
      setUsername("");
      setPassword("");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      <div
        style={{
          width: 340,
          border: "1px solid #ddd",
          padding: 16,
          borderRadius: 6,
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        }}
      >
        <h2>login</h2>
        <form onSubmit={submit}>
          <div style={{ marginBottom: 8 }}>
            <label htmlFor="username">username</label>
            <input
              id="username"
              style={{ width: "100%" }}
              value={username}
              onChange={({ target }) => setUsername(target.value)}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label htmlFor="password">password</label>
            <input
              id="password"
              type="password"
              style={{ width: "100%" }}
              value={password}
              onChange={({ target }) => setPassword(target.value)}
            />
          </div>
          {error && <p>error: {error}</p>}
          <button type="submit">login</button>
        </form>
      </div>
    </div>
  );
};

export default Login;
