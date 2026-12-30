-- Matrícula em abandono não cobra documentos (como trancada e cancelada).
create or replace view public.pendencias with (security_invoker = true) as
 SELECT m.aluno_id,
    m.id AS matricula_id,
    e.id AS exigencia_id,
    e.nome AS documento
   FROM matriculas m
     JOIN exigencias e ON e.ativo AND (e.todos_cursos OR (EXISTS ( SELECT 1
           FROM exigencia_cursos ec
          WHERE ec.exigencia_id = e.id AND ec.curso_id = m.curso_id)))
  WHERE (m.status <> ALL (ARRAY['cancelado'::matricula_status, 'trancado'::matricula_status, 'abandono'::matricula_status])) AND NOT (EXISTS ( SELECT 1
           FROM documentos d
             JOIN exigencia_documentos ed ON ed.exigencia_id = e.id AND ed.tipo_id = d.tipo_id
          WHERE d.aluno_id = m.aluno_id AND (d.matricula_id IS NULL OR d.matricula_id = m.id) AND d.status <> 'pendente'::documento_status));
