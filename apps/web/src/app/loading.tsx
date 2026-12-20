import { LoadingState } from "@/design-system";

export default function GlobalLoading() {
  return (
    <div className="mx-auto flex min-h-[55dvh] w-full max-w-[var(--container-md)] items-center justify-center px-4 py-16">
      <LoadingState label="Preparando ambiente tático do GINGA..." />
    </div>
  );
}
