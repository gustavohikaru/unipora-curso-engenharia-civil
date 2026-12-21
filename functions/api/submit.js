const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbw1Ox3LIIM16wdVOeSATMz-Gimh-D6B3vSrap2HI4FYa94z5bcKL4Ui8ikhgjLY7x7bqQ/exec";

function message(status, title, description, headers = {}) {
  return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>UNIPORÁ</title><body style="font:1rem/1.6 system-ui;max-width:36rem;margin:8vh auto;padding:1rem"><h1>' + title + '</h1><p>' + description + '</p><p><a href="/">Voltar ao curso</a></p></body></html>', {
    status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}

export async function onRequestPost({ request, env }) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip || (origin && origin !== url.origin)) return message(403, "Envio recusado", "Volte à página do curso.");
  if (!env.PROXY_SIGNING_KEY) return message(503, "Envio indisponível", "Tente novamente mais tarde.");
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    return message(415, "Formato inválido", "Use o formulário do curso.");
  }
  let body = "";
  const reader = request.body?.getReader();
  if (!reader) return message(400, "Dados ausentes", "Use o formulário do curso.");
  const decoder = new TextDecoder();
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 12000) {
        await reader.cancel();
        return message(413, "Dados muito grandes", "Confira o formulário.");
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return message(400, "Dados inválidos", "Tente novamente.");
  }
  const input = new URLSearchParams(body);
  const fields = [String(Date.now()), ip, url.hostname, input.get("curso") || "", input.get("nome") || "", input.get("whatsapp") || "", input.get("website") || "", input.get("cf-turnstile-response") || ""];
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.PROXY_SIGNING_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("unipora-proxy-v1:" + JSON.stringify(fields)));
  const hex = Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, "0")).join("");
  const names = ["proxyTimestamp", "proxyIp", "site", "curso", "nome", "whatsapp", "website", "cf-turnstile-response"];
  const payload = new URLSearchParams();
  names.forEach((name, index) => payload.set(name, fields[index]));
  payload.set("proxySignature", hex);
  try {
    const result = await fetch(SCRIPT_URL, { method: "POST", body: payload, redirect: "follow" });
    if (!result.ok) throw new Error("upstream");
    const data = await result.json();
    if (typeof data.html !== "string") throw new Error("response");
    return new Response(data.html, { status: data.status || 200, headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
      ...(data.status === 429 ? { "Retry-After": String(data.retryAfter || 60) } : {})
    }});
  } catch {
    return message(503, "Envio indisponível", "Não foi possível confirmar o envio. Aguarde antes de tentar novamente.");
  }
}

export function onRequest() {
  return message(405, "Método indisponível", "Use o formulário do curso.", { Allow: "POST" });
}
