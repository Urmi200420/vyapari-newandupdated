// Who is logged in on this browser. Login saves the role (see api/auth.js and api/authMock.js);
// logout removes it. RequireRole still asks the server when VITE_REAL_AUTH=true.
export const storedRole = () => {
  try {
    return localStorage.getItem("vyapari_role");
  } catch {
    return null;
  }
};
export const isCustomerSession = () => storedRole() === "customer";

// Where to send the person after they log in. Only paths inside the customer area are
// accepted, so a crafted /login?next=https://evil.example link cannot redirect elsewhere.
export function safeNext(next) {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/customer") || next.startsWith("//") || next.includes("\\")) return null;
  return next;
}
