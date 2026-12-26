import { redirect } from "next/navigation";
import { getRoleSite } from "@/lib-web/session-role";
import { redirigerGrossiste } from "@/lib-web/redirection-gros";

export default async function ProductsLayout({ children }: { children: React.ReactNode }) {
  const { role } = await getRoleSite();
  if (role === "livreur") redirect("/livraisons");
  await redirigerGrossiste() ;
  return <>{children}</>;
}
