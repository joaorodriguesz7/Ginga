import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import { CompeticoesWorkspace } from "@/features/competicoes/CompeticoesWorkspace";

describe("GINGA Competições — Fluxo Operacional Completo (Fase 3)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("executa jornada real ponta a ponta: 17 atletas em 5+1 -> sorteio -> partida -> gol -> empréstimo -> próxima partida -> resumo persistido", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <CompeticoesWorkspace />
      </AppProviders>
    );

    // 1. Estado inicial sem histórico fictício -> Criar pelada
    const createBtn = await screen.findByRole("button", {
      name: /Criar primeira pelada/i,
    });
    await user.click(createBtn);

    // 2. Selecionar 5+1 e colar 17 jogadores de uma vez
    await user.click(screen.getByRole("radio", { name: /5\+1/i }));
    await user.click(screen.getByRole("button", { name: /Colar lista de nomes/i }));

    const names17 = Array.from({ length: 17 }, (_, i) => `Amigo ${i + 1}`).join("\n");
    const textarea = screen.getByLabelText(/Lista de nomes para adicionar em lote/i);
    fireEvent.change(textarea, { target: { value: names17 } });
    await user.click(screen.getByRole("button", { name: /^Adicionar jogadores$/i }));

    expect(screen.getByText(/Pronto para sortear \(17 atletas\)/i)).toBeInTheDocument();

    // 3. Sortear equipes -> exibe 3 equipes (2 em campo + próxima equipe com +1 empréstimo)
    await user.click(screen.getByRole("button", { name: /Sortear equipes/i }));
    expect(screen.getByText(/Equipes sorteadas/i)).toBeInTheDocument();
    expect(screen.getByText(/\+1 empréstimo\(s\)/i)).toBeInTheDocument();

    // 4. Iniciar partida 1 -> registrar gol -> encerrar partida
    await user.click(screen.getByRole("button", { name: /Iniciar partida/i }));
    expect(screen.getByText(/JOGO #1 · AO VIVO/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Gol para Time Azul/i }));
    expect(screen.getByText("1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Encerrar partida/i }));
    await user.click(screen.getByRole("button", { name: /Confirmar encerramento/i }));

    // 5. Entre partidas -> Time Verde entra com empréstimo sugerido -> 1 toque para iniciar Jogo #2
    expect(screen.getByText(/Próxima partida pronta/i)).toBeInTheDocument();
    expect(screen.getByText(/Empréstimos sugeridos/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Iniciar próxima partida/i }));
    expect(screen.getByText(/JOGO #2 · AO VIVO/i)).toBeInTheDocument();
    expect(screen.getByText(/Emprestado:/i)).toBeInTheDocument();

    // 6. Encerrar Jogo #2 e encerrar pelada -> Resumo final salvo no dispositivo
    await user.click(screen.getByRole("button", { name: /Gol para Time Verde/i }));
    await user.click(screen.getByRole("button", { name: /Encerrar partida/i }));
    await user.click(screen.getByRole("button", { name: /Confirmar encerramento/i }));

    await user.click(screen.getByRole("button", { name: /Encerrar pelada e ver resumo/i }));
    await user.click(screen.getByRole("button", { name: /^Encerrar pelada$/i }));

    await waitFor(() => {
      expect(screen.getByText(/PELADA CONCLUÍDA/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Resultados \(2\)/i)).toBeInTheDocument();
  });
});
