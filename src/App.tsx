import { useMemo, useState } from "react";
import { validar, type CronogramaInput } from "./validar";

const HORARIOS_PADRAO: Record<string, string> = {
  "Seg–Qua": "18:00 · 19:30 · 21:00",
  Sexta: "17:00 · 18:30 · 20:00 · 22:00",
  Sábado: "08:00 · 09:30 · 11:00 · 12:30 · 14:30 · 16:00",
  Domingo: "08:00 · 09:30 · 11:00",
};

const DIRETRIZES = [
  "Fora de Campina Grande: só a partir de sexta (ou data liberada por atleta), exceto quem tiver restrição particular — aí vale só a restrição, mesmo liberando dias antes de sexta.",
  "Evitar mais de um jogo por dia do mesmo jogador, sempre que possível.",
  "Se 2 jogos no dia: classe menor primeiro; na mesma categoria, Master antes do normal.",
  "Priorizar fases iniciais no início da semana, salvo atletas de fora.",
  "Fase de grupos (TT) entre segunda e sexta.",
  "Feminino antes das 21:00, se não houver impedimento.",
];

const SAMPLE_JSON: CronogramaInput = {
  fora_cg: {
    "Heloisa Freire": "2026-09-25",
    "Beatriz Ramos": "2026-09-25",
  },
  restricoes: {
    "Beatriz Ramos": { dias_proibidos: ["segunda", "sexta"] },
  },
  jogos: [
    {
      id: "4FS-TT",
      prova: "4FS",
      rodada: "TT",
      data: "2026-09-22",
      hora: "18:00",
      jogadores: ["Beatriz Ramos", "Alanny Macedo"],
    },
    {
      id: "4FS-1",
      prova: "4FS",
      rodada: "TT",
      data: "2026-09-25",
      hora: "18:00",
      jogadores: ["Alanny Macedo", "Heloisa Freire"],
    },
    {
      id: "3FS-1",
      prova: "3FS",
      rodada: "TT",
      data: "2026-09-25",
      hora: "19:30",
      jogadores: ["Heloisa Freire", "Fernanda Lima"],
    },
  ],
};

const STEPS = [
  "Torneio",
  "Horários",
  "Diretrizes",
  "Jogos",
  "Fora de CG",
  "Restrições",
  "Validar",
];

export default function App() {
  const [step, setStep] = useState(0);
  const [nome, setNome] = useState("");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [feriado, setFeriado] = useState("nao");
  const [feriadoDetalhe, setFeriadoDetalhe] = useState("");
  const [quadras, setQuadras] = useState("");
  const [jsonText, setJsonText] = useState(
    JSON.stringify(SAMPLE_JSON, null, 2)
  );
  const [foraText, setForaText] = useState("Heloisa Freire\nCláudia Silva");
  const [restrText, setRestrText] = useState(
    "Beatriz Ramos: não segunda, não sexta\nAna Valgueiro: quarta e quinta só a partir das 20:00"
  );

  const parsed = useMemo(() => {
    try {
      return JSON.parse(jsonText) as CronogramaInput;
    } catch {
      return null;
    }
  }, [jsonText]);

  const validation = useMemo(() => {
    if (!parsed?.jogos?.length) return null;
    return validar(parsed);
  }, [parsed]);

  function canNext(): boolean {
    if (step === 0) return nome.trim() !== "" && inicio !== "" && fim !== "";
    if (step === 1 && feriado === "sim")
      return feriadoDetalhe.trim() !== "";
    if (step === 3) return parsed !== null && (parsed.jogos?.length ?? 0) > 0;
    return true;
  }

  function exportCsv() {
    if (!parsed?.jogos) return;
    const lines = [
      "DATA,HORA,PROVA,RODADA,ID,JOGADORES",
      ...parsed.jogos.map((j) =>
        [
          j.data,
          j.hora,
          j.prova,
          j.rodada,
          j.id,
          j.jogadores.join(" x "),
        ]
          .map((c) => `"${String(c).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cronograma.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="app">
      <header>
        <h1>
          Cronograma de Torneios
          <span className="badge-sample">dados de exemplo</span>
        </h1>
        <p>
          Fluxo da skill <code>/cronograma-torneios</code>: coleta insumos,
          valida diretrizes e prepara exportação. O agendamento completo com PDF
          pode ser feito no agente; aqui você valida o JSON do cronograma.
        </p>
      </header>

      <nav className="steps" aria-label="Etapas">
        {STEPS.map((s, i) => (
          <span
            key={s}
            className={`step-pill ${i === step ? "active" : ""} ${i < step ? "done" : ""}`}
          >
            {i + 1}. {s}
          </span>
        ))}
      </nav>

      {step === 0 && (
        <section className="card">
          <h2>Dados do torneio</h2>
          <label htmlFor="nome">Nome do torneio</label>
          <input
            id="nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="CONVIVE OPEN"
          />
          <div className="grid2">
            <div>
              <label htmlFor="inicio">Data de início</label>
              <input
                id="inicio"
                type="date"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="fim">Data de fim</label>
              <input
                id="fim"
                type="date"
                value={fim}
                onChange={(e) => setFim(e.target.value)}
              />
            </div>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="card">
          <h2>Horários padrão</h2>
          <table className="horarios-table">
            <thead>
              <tr>
                <th>Dia</th>
                <th>Horários</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(HORARIOS_PADRAO).map(([d, h]) => (
                <tr key={d}>
                  <td>{d}</td>
                  <td>{h}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <label htmlFor="feriado">Há feriado na semana?</label>
          <select
            id="feriado"
            value={feriado}
            onChange={(e) => setFeriado(e.target.value)}
          >
            <option value="nao">Não</option>
            <option value="sim">Sim — informar horários</option>
          </select>
          {feriado === "sim" && (
            <>
              <label htmlFor="feriadoDet">Datas e horários do feriado</label>
              <textarea
                id="feriadoDet"
                value={feriadoDetalhe}
                onChange={(e) => setFeriadoDetalhe(e.target.value)}
                placeholder="Ex.: 25/09/2026 — 14:00, 16:00"
              />
            </>
          )}
          <label htmlFor="quadras">Número de quadras (opcional)</label>
          <input
            id="quadras"
            type="number"
            min={1}
            value={quadras}
            onChange={(e) => setQuadras(e.target.value)}
            placeholder="Ex.: 8"
          />
        </section>
      )}

      {step === 2 && (
        <section className="card">
          <h2>Diretrizes (prioridade)</h2>
          <ul className="diretrizes">
            {DIRETRIZES.map((d, i) => (
              <li key={i}>
                <strong>{i + 1}.</strong> {d}
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === 3 && (
        <section className="card">
          <h2>Jogos definidos (JSON)</h2>
          <p style={{ fontSize: "0.85rem", color: "#64748b", marginTop: 0 }}>
            Cole o cronograma exportado pelo agente ou substitua pelo seu. No
            chat, envie PDF/planilha; aqui usamos JSON para validação.
          </p>
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
          />
          {parsed === null && (
            <p className="validation err">JSON inválido.</p>
          )}
        </section>
      )}

      {step === 4 && (
        <section className="card">
          <h2>Atletas fora de Campina Grande</h2>
          <textarea
            value={foraText}
            onChange={(e) => setForaText(e.target.value)}
            placeholder="Um nome por linha"
          />
          <p style={{ fontSize: "0.8rem", color: "#64748b" }}>
            Inclua no JSON em <code>fora_cg</code> com data mínima (YYYY-MM-DD).
            Quem também tiver entrada em <code>restricoes</code> ignora esta
            regra e segue só a restrição.
          </p>
        </section>
      )}

      {step === 5 && (
        <section className="card">
          <h2>Restrições particulares</h2>
          <textarea value={restrText} onChange={(e) => setRestrText(e.target.value)} />
          <p style={{ fontSize: "0.8rem", color: "#64748b" }}>
            Registre no JSON em <code>restricoes</code> (dias_proibidos,
            hora_minima). Se o atleta for de fora, esta restrição substitui a
            data mínima de sexta.
          </p>
        </section>
      )}

      {step === 6 && (
        <section className="card">
          <h2>Validação</h2>
          {nome && (
            <p>
              <strong>{nome}</strong> — {inicio} a {fim}
            </p>
          )}
          {!validation && (
            <p className="validation err">Nenhum jogo para validar.</p>
          )}
          {validation && (
            <div className="validation">
              {validation.erros.length === 0 ? (
                <p className="ok">Nenhuma violação obrigatória.</p>
              ) : (
                validation.erros.map((e, i) => (
                  <p key={i} className="err">
                    {e}
                  </p>
                ))
              )}
              {validation.avisos.length > 0 && (
                <>
                  <p style={{ marginTop: "0.75rem", fontWeight: 600 }}>
                    Avisos (2 jogos/dia)
                  </p>
                  {validation.avisos.map((w, i) => (
                    <p key={i} className="warn">
                      {w}
                    </p>
                  ))}
                </>
              )}
            </div>
          )}
        </section>
      )}

      <div className="actions">
        <button
          type="button"
          className="secondary"
          disabled={step === 0}
          onClick={() => setStep((s) => s - 1)}
        >
          Voltar
        </button>
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            className="primary"
            disabled={!canNext()}
            onClick={() => setStep((s) => s + 1)}
          >
            Próximo
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            disabled={!parsed?.jogos?.length}
            onClick={exportCsv}
          >
            Exportar CSV
          </button>
        )}
      </div>
    </div>
  );
}