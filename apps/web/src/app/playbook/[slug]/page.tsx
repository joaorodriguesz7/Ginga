import * as React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getPlaybookEnrichedLessonBySlug,
  getPlaybookLessonChaptersBySlug,
  PLAYBOOK_LESSONS,
} from "@ginga/domain";
import { LoadingState } from "@/design-system";
import { PlaybookLessonView } from "@/features/playbook/PlaybookLessonView";

export const dynamicParams = false;

export function generateStaticParams() {
  return PLAYBOOK_LESSONS.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const enriched = getPlaybookEnrichedLessonBySlug(slug);
  if (!enriched) {
    return { title: "Aula não encontrada" };
  }
  return {
    title: `${enriched.plus.headline} (${enriched.lesson.team} ${enriched.lesson.period})`,
    description: `${enriched.plus.summary} Estudo tático 2D em 12 passos.`,
  };
}

export default async function PlaybookLessonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const enriched = getPlaybookEnrichedLessonBySlug(slug);
  const chapters = getPlaybookLessonChaptersBySlug(slug);

  if (!enriched || !chapters) {
    notFound();
  }

  return (
    <React.Suspense
      fallback={
        <div className="mx-auto flex min-h-[50dvh] max-w-[var(--container-md)] items-center justify-center px-4">
          <LoadingState label="Preparando prancheta 2D em 12 passos..." />
        </div>
      }
    >
      <PlaybookLessonView enriched={enriched} chapters={chapters} />
    </React.Suspense>
  );
}
