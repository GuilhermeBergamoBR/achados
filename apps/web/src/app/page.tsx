import { redirect } from "next/navigation";

/** Rota padrão autenticada (flows.md §1). */
export default function Home() {
  redirect("/achados");
}
