-- pg_net fora do esquema public (aviso de segurança). As funções continuam em net.*; o job do pg_cron não muda.
drop extension if exists pg_net;
create extension pg_net with schema extensions;
