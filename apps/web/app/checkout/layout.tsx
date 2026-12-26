import { redirigerGrossiste } from '@/lib-web/redirection-gros';

export default async function CartLayout({ children }: { children: React.ReactNode }) {
  await redirigerGrossiste();
  return <>{children}</>;
}
