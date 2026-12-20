# GINGA Vision Engine (`services/vision-engine`)

Fronteira reservada para o motor computacional local em Python, evoluído a partir dos experimentos validados da Fase 0 (`poc/vision/`).

## Princípios de Isolamento

1. **Desacoplamento total do frontend**: nenhuma biblioteca Python (`torch`, `rfdetr`, `opencv-python`, `onnxruntime`, `trackers`) é importada ou instalada no workspace Node.js/Next.js (`apps/web`).
2. **Processamento 100% local**: vídeos importados pelo usuário permanecem na máquina local; o motor nunca opera em funções serverless nem envia vídeos para APIs externas pagas.
3. **Integração por contrato versionado**: a comunicação futura ocorrerá exclusivamente via contratos validados em `packages/contracts` (`v1.0.0` da Fase 0 e extensão assistida `v1.1.0`) sobre interface loopback restrita (`127.0.0.1`).
4. **Falha graciosa**: quando o motor não estiver ativo ou disponível, o editor manual do GINGA Vision no frontend permanece integralmente funcional.

## Preservação da Fase 0

O código executável e os testes da prova de conceito continuam preservados e executáveis em [`poc/vision/`](../../poc/vision/) e [`poc/viewer/`](../../poc/viewer/). A migração controlada dos módulos produtivos do motor ocorrerá nas Fases 5 e 6.
