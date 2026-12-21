export type CoverChapterId = "competicoes" | "vision" | "playbook";

export interface CoverResponsiveImage {
  readonly src: string;
  readonly srcSet: string;
  readonly width: number;
  readonly height: number;
  readonly objectPosition?: string;
}

export interface CoverChapter {
  readonly id: CoverChapterId;
  readonly number: "01" | "02" | "03";
  readonly label: string;
  readonly displayTitle: string;
  readonly href: "/competicoes" | "/vision" | "/playbook";
  readonly subtitle: string;
  readonly fallbackBg: string;
  readonly fallbackInk: string;
  readonly fallbackAccent: string;
  readonly image: CoverResponsiveImage;
}

/**
 * Lista tipada única dos três pilares exibidos na Capa Fotográfica.
 * A ordem determina tanto a navegação superior (`Competições`, `Vision`, `Playbook`)
 * quanto a rotação circular da galeria (iniciando em `01 Competições` ao centro,
 * com `03 Playbook` à esquerda e `02 Vision` à direita).
 */
export const COVER_CHAPTERS: readonly [CoverChapter, CoverChapter, CoverChapter] = [
  {
    id: "competicoes",
    number: "01",
    label: "Competições",
    displayTitle: "COMPETIÇÕES",
    href: "/competicoes",
    subtitle: "Organize a pelada e acompanhe o placar.",
    fallbackBg: "#D4A319",
    fallbackInk: "#121412",
    fallbackAccent: "#124CF0",
    image: {
      src: "/images/cover/competicoes-448.webp",
      srcSet:
        "/images/cover/competicoes-224.webp 224w, /images/cover/competicoes-448.webp 448w, /images/cover/competicoes-588.webp 588w",
      width: 448,
      height: 672,
      objectPosition: "50% 24%",
    },
  },
  {
    id: "vision",
    number: "02",
    label: "Vision",
    displayTitle: "VISION",
    href: "/vision",
    subtitle: "Analise um lance em vídeo e explore o campo 3D.",
    fallbackBg: "#A4421B",
    fallbackInk: "#F4F1E8",
    fallbackAccent: "#F1CC5A",
    image: {
      src: "/images/cover/vision-448.webp",
      srcSet:
        "/images/cover/vision-224.webp 224w, /images/cover/vision-448.webp 448w, /images/cover/vision-588.webp 588w",
      width: 448,
      height: 672,
      objectPosition: "50% 50%",
    },
  },
  {
    id: "playbook",
    number: "03",
    label: "Playbook",
    displayTitle: "PLAYBOOK",
    href: "/playbook",
    subtitle: "Estude 30 filosofias do futebol em movimento.",
    fallbackBg: "#124CF0",
    fallbackInk: "#F4F1E8",
    fallbackAccent: "#F1CC5A",
    image: {
      src: "/images/cover/playbook-448.webp",
      srcSet:
        "/images/cover/playbook-224.webp 224w, /images/cover/playbook-448.webp 448w, /images/cover/playbook-588.webp 588w",
      width: 448,
      height: 672,
      objectPosition: "50% 50%",
    },
  },
] as const;

export interface CoverEmbraceAsset extends CoverResponsiveImage {
  readonly alt: string;
}

export const COVER_EMBRACE_IMAGE: CoverEmbraceAsset = {
  src: "/images/cover/abraco-1024.webp",
  srcSet:
    "/images/cover/abraco-640.webp 640w, /images/cover/abraco-1024.webp 1024w, /images/cover/abraco-1536.webp 1536w",
  width: 1024,
  height: 683,
  alt: "Jogadores de várzea abraçados em comemoração sob o pôr do sol no campo de terra",
};

export type CoverPosterSlot = "left" | "center" | "right";

export function getChapterSlot(
  chapterIndex: number,
  activeIndex: number
): CoverPosterSlot {
  const rel = (chapterIndex - activeIndex + COVER_CHAPTERS.length) % COVER_CHAPTERS.length;
  if (rel === 0) return "center";
  if (rel === 1) return "right";
  return "left";
}
