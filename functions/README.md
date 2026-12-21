# Recebimento de contatos

A função `api/submit.js` assina o IP informado pelo Cloudflare e encaminha o formulário ao Apps Script. Configure o segredo de produção `PROXY_SIGNING_KEY` no Pages com a chave correspondente à integração central. O Apps Script valida a assinatura, o Turnstile e o telefone. O limite central é de 10 tentativas por IP em 60 segundos, compartilhado pelos cursos. A contagem usa o cache do Apps Script e pode ser reiniciada por descarte do cache.
