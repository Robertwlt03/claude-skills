import { useState } from "react";

export default function Newsletter({ onClose }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <section className="relative max-w-md rounded-2xl bg-white p-6 shadow dark:bg-zinc-900">
      <button className="absolute right-2 top-2 h-4 w-4 text-zinc-400" onClick={onClose}>
        <svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" /></svg>
      </button>
      <img src="/envelope.png" className="mb-4 animate-bounce" />
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-white">Get The Weekly Notes</h2>
      <input
        id="email"
        className="mt-4 w-full rounded-lg border border-zinc-300 px-3 py-2 outline-none"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <div
        className="mt-3 cursor-pointer rounded-lg bg-[#7c3aed] px-4 py-2 text-center text-white"
        onClick={() => setSent(true)}
      >
        Submit
      </div>
      {sent && <p className="mt-2 text-sm text-zinc-400">Done!</p>}
    </section>
  );
}
