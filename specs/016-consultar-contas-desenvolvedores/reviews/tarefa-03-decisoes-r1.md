# Decisões — Tarefa 3 (frontend listagem), rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| 1 | CA1 não integralmente atendido — campos id, email, role, data de criação ausentes na tabela | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. CA1 exige exibição de id, email, nome, role, data de criação. |
| 2 | Coluna CONTA GITHUB exibe dado derivado do nome (não do contrato da API) | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. O DTO não expõe githubLogin; derivar do nome cria dado falso. |
| 3 | Rota Sidebar (/contas-desenvolvedores) inconsistente com App.tsx (/developers) | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Clicar no Sidebar não chega à tela. |
| 4 | Ciclo Teste Primeiro (RED) não evidenciado — ambos arquivos new file no mesmo diff | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. TDD exige teste falhar antes da tela existir. |
| 5 | Teste de paginação ausente | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. CA1 exige paginação validada por teste. |
| 6 | Erro de API engolido silenciosamente — falha renderizada como lista vazia | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. CA4 pode ser falso-positivo se houver erro de rede/API. |
| 7 | Identificadores em português no componente (iniciais, termoBusca, handleBuscaChange, handleLimparBusca) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Padrão do codebase é inglês para identificadores. |
| 8 | Campo de busca sem rótulo acessível (sem aria-label/aria-labelledby) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Usuário de leitor de tela não identifica o propósito do campo. |
| 9 | colSpan informado como estilo CSS (ignorado) na linha de estado vazio | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Layout da linha vazia não abrange as colunas. |

## Resultado da triagem

Todos os 9 apontamentos foram **aceitos**. Com apontamentos aceitos na rodada de revisão 1, o fluxo volta ao **Passo 2** com um **implementador novo** (não o anterior), transcrevendo **apenas os apontamentos aceitos**. Não se repete o tutor (rodada 1 já foi explicada).

## Apontamentos a corrigir (rodada 2)

1. Exibir campos id, email, role, data de criação na tabela (atender CA1 integralmente).
2. Conectar CONTA GITHUB ao campo real da API (ou ajustar quando o backend expor githubLogin).
3. Alinhar rota Sidebar com App.tsx (usar /developers em ambos).
4. Executar ciclo RED → GREEN: remover tela temporariamente para teste falhar, depois restaurar.
5. Adicionar teste de paginação (navegação Anterior/Próxima, envio de page/limit).
6. Tratar erro de API (query.error) sem renderizar como lista vazia.
7. Renomear identificadores PT → EN no componente.
8. Adicionar rótulo acessível ao campo de busca.
9. Corrigir colSpan na linha de estado vazio (usar atributo HTML, não estilo CSS).
