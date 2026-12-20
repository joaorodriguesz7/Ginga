import * as React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getPlaybookLessonBySlug,
  getPlaybookSceneBySlug,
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
  const lesson = getPlaybookLessonBySlug(slug);
  if (!lesson) {
    return { title: "Aula não encontrada" };
  }
  return {
    title: `${lesson.title} (${lesson.team} ${lesson.period})`,
    description: `${lesson.question} Modelo de ${lesson.coach} em prancheta tática 2D.`,
  };
}

export default async function PlaybookLessonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lesson = getPlaybookLessonBySlug(slug);
  const scene = getPlaybookSceneBySlug(slug);

  if (!lesson || !scene) {
    notFound();
  }

  return (
    <React.Suspense
      fallback={
        <div className="mx-auto flex min-h-[50dvh] max-w-[var(--container-md)] items-center justify-center px-4">
          <LoadingState label="Preparando prancheta 2D..." />
        </div>
      }
    >
      <PlaybookLessonView lesson={lesson} scene={scene} />
    </React.Suspense>
  );
}
