import Leads from "./Leads";

export default function Home({ logout }) {
  return (
    <div style={{ padding: 40 }}>
      <h2>CRM Dashboard</h2>
      <button onClick={logout}>Logout</button>
      <hr />
      <Leads />
    </div>
  );
}
