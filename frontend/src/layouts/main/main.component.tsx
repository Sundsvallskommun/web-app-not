import { ReactNode } from 'react';

interface MainProps {
  children?: ReactNode;
  /** Drops the bottom padding, for pages whose content runs edge to edge. */
  fullBleed?: boolean;
}

export default function Main({ children, fullBleed = false }: Readonly<MainProps>) {
  return (
    <main className={`min-h-full h-auto w-full flex flex-col${fullBleed ? '' : ' pb-32'}`} id="content" tabIndex={-1}>
      {children}
    </main>
  );
}
