import { redirect } from "next/navigation";

// O sistema abre direto no login (decisão de 24/12/2026). Usuário logado é
// mandado para /alunos pelo proxy antes de chegar aqui.
export default function Inicio() {
  redirect("/login");
}
