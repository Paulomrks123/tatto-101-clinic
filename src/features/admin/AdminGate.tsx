import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { AdminPanel } from "./AdminPanel";

const BACKDROP = "https://images.unsplash.com/photo-1753260724749-25110c0ce91c?auto=format&fit=crop&fm=jpg&q=85&w=2400";

export function AdminGate() {
  const [unlocked, setUnlocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.authenticated === true) setUnlocked(true);
        else if (response.status === 503) setError(data.error || "A administração ainda não foi configurada.");
      })
      .catch(() => setError("Não foi possível verificar a sessão. Tente novamente."))
      .finally(() => setReady(true));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "login", password: secret }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Não foi possível entrar.");
        return;
      }
      setUnlocked(true);
      setSecret("");
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <main className="min-h-screen bg-[#080808]" />;
  if (unlocked) return <AdminPanel />;

  return (
    <main
      data-admin-login="true"
      className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#080808] px-5 py-10 text-white"
    >
      <div className="absolute inset-0 -z-20 bg-cover bg-[center_38%]" style={{ backgroundImage: `url("${BACKDROP}")` }} />
      <div className="absolute inset-0 -z-10 bg-black/45" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(0,0,0,.68),rgba(0,0,0,.18)_55%,rgba(0,0,0,.48))]" />

      <section className="w-full max-w-sm rounded-2xl border border-white/25 bg-white/[0.10] p-7 shadow-[0_20px_80px_rgba(0,0,0,.42)] backdrop-blur-2xl sm:p-9">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[.32em] text-white/75">101Clinic</p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">Área administrativa</h1>
          <p className="mt-3 text-sm leading-5 text-white/70">Acesso restrito ao administrador. Use sua senha para entrar em qualquer aparelho.</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-2 block text-xs font-medium text-white/80">Senha administrativa</span>
            <input
              autoComplete="current-password"
              type="password"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              placeholder="Digite sua senha"
              className="w-full rounded-xl border border-white/25 bg-black/25 px-4 py-3.5 text-sm text-white outline-none backdrop-blur-xl transition placeholder:text-white/45 focus:border-white/65 focus:bg-black/35"
              required
              minLength={8}
              maxLength={256}
            />
          </label>

          {error && <p role="alert" className="rounded-lg border border-red-300/35 bg-red-950/45 px-3 py-2.5 text-sm text-red-100">{error}</p>}

          <button
            type="submit"
            disabled={busy || secret.length < 8}
            className="group flex w-full items-center justify-center gap-3 rounded-xl border border-cyan-200/55 bg-cyan-400/20 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_32px_-12px_rgba(34,211,238,.65)] backdrop-blur-xl transition hover:border-cyan-100/80 hover:bg-cyan-400/35 active:scale-[.99] disabled:cursor-wait disabled:opacity-60"
          >
            <span>{busy ? "Aguarde..." : "Entrar"}</span>
            <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
          </button>
        </form>
      </section>
    </main>
  );
}
