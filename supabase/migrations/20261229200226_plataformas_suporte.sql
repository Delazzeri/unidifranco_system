-- Contato do suporte de cada plataforma: e-mail e/ou WhatsApp (só números, com DDD).
alter table public.plataformas
  add column suporte_email text check (suporte_email is null or char_length(suporte_email) <= 200),
  add column suporte_whatsapp text check (suporte_whatsapp is null or suporte_whatsapp ~ '^[0-9]{10,13}$');
